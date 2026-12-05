-- name: EnqueueLegacyLaunch :execrows
-- Põe o chamado na fila do legado só quando ele é lançável: encerrado
-- normalmente (inclusive o registro por telefone), nunca cancelado,
-- transferido ou mesclado. Se o chamado já tem lançamento, nada muda e a
-- consulta devolve 0. O next_attempt_at nasce agora, para o robô poder pegar.
insert into legacy_launches (ticket_id, next_attempt_at)
select t.id, now()
from tickets t
where t.id = @ticket_id
  and t.status = 'closed'
  and t.closure_type = 'resolved'
on conflict (ticket_id) do nothing;

-- name: GetLegacyLaunchTicket :one
-- O que o lançamento tira do chamado, do contato, do órgão, do setor e do
-- atendente que encerrou, numa leitura só. Os módulos vêm de
-- ListTicketModulesForLegacy e a primeira mensagem recebida, de
-- GetFirstInboundMessageBody.
select t.id, t.protocol, t.ended_at, t.subject, t.resolution,
       c.name as contact_name,
       o.name as organization_name, o.legacy_code,
       s.name as sector_name, s.legacy_sector,
       u.name as closed_by_name, u.legacy_user
from tickets t
join contacts c on c.id = t.contact_id
join organizations o on o.id = t.organization_id
join sectors s on s.id = t.sector_id
join users u on u.id = t.closed_by_id
where t.id = @ticket_id;

-- name: ClaimLegacyLaunch :one
-- Reserva um lançamento por vez: a lançar na hora da próxima tentativa, com
-- erro passageiro (legado indisponível, resultado desconhecido) cuja próxima
-- tentativa chegou, ou com reserva vencida (sem resposta do robô por
-- stale_after, o prazo único que o Go passa), mesmo que a reserva tenha zerado
-- next_attempt_at. O for update skip locked faz dois robôs pegarem lançamentos
-- diferentes. A reserva conta a tentativa e zera next_attempt_at; stale_claim
-- avisa quem chamou que o robô anterior não respondeu. Erro passageiro só
-- volta enquanto houver tentativa: na 5ª, o lançamento espera o Tentar de novo
-- e nunca é entregue de novo sozinho.
with candidate as (
    select l.ticket_id,
           l.claimed_at is not null and l.claimed_at < now() - sqlc.arg('stale_after')::interval as stale_claim
    from legacy_launches l
    where (l.status = 'pending'
           or (l.status = 'failed' and l.error_kind in ('unavailable', 'unknown_result')
               and l.attempts < 5))
      and (
          (l.next_attempt_at is not null and l.next_attempt_at <= now())
          or (l.claimed_at is not null and l.claimed_at < now() - sqlc.arg('stale_after')::interval)
      )
    order by coalesce(l.next_attempt_at, l.claimed_at + sqlc.arg('stale_after')::interval), l.ticket_id
    limit 1
    for update skip locked
)
update legacy_launches l
set claimed_at = now(),
    claim_id = gen_random_uuid(),
    attempts = l.attempts + 1,
    next_attempt_at = null
from candidate c
where l.ticket_id = c.ticket_id
returning l.*, c.stale_claim;

-- name: ReleaseStaleLegacyLaunchClaim :execrows
-- Solta a reserva vencida (sem resposta do robô por stale_after, o mesmo prazo
-- da reserva) como resultado desconhecido: a próxima tentativa procura antes de
-- lançar. Na 5ª tentativa não há próxima: o lançamento fica sem next_attempt_at
-- e espera o Tentar de novo.
update legacy_launches
set status = 'failed',
    error_kind = 'unknown_result',
    error_reason = 'O robô não respondeu; a próxima tentativa procura o lançamento antes de lançar.',
    claimed_at = null,
    claim_id = null,
    next_attempt_at = case when attempts >= 5 then null else now() end
where claimed_at is not null
  and claimed_at < now() - sqlc.arg('stale_after')::interval;

-- name: RecordLegacyLaunchLaunched :one
-- O legado confirmou: guarda o número e a data e limpa erro e reserva. Só vale
-- com o claim_id da reserva.
update legacy_launches
set status = 'launched',
    legacy_number = @legacy_number,
    launched_at = @launched_at,
    error_kind = null,
    error_reason = null,
    claimed_at = null,
    claim_id = null,
    next_attempt_at = null
where ticket_id = @ticket_id
  and claim_id = @claim_id
returning *;

-- name: RecordLegacyLaunchFailed :one
-- O legado recusou ou não deu para saber: guarda o tipo e o motivo e solta a
-- reserva. next_attempt_at marca a próxima tentativa automática; vazio quando
-- não há mais tentativa possível. Só vale com o claim_id da reserva.
update legacy_launches
set status = 'failed',
    error_kind = @error_kind,
    error_reason = @error_reason,
    claimed_at = null,
    claim_id = null,
    next_attempt_at = sqlc.narg('next_attempt_at')
where ticket_id = @ticket_id
  and claim_id = @claim_id
returning *;

-- name: RetryLegacyLaunch :execrows
-- O Tentar de novo da tela devolve um lançamento com erro para a fila, zerando
-- as tentativas e o erro. Não mexe num lançamento que está sendo tentado agora.
update legacy_launches
set status = 'pending',
    error_kind = null,
    error_reason = null,
    attempts = 0,
    claimed_at = null,
    claim_id = null,
    next_attempt_at = now()
where ticket_id = @ticket_id
  and status = 'failed'
  and claimed_at is null;

-- name: GetLegacyLaunch :one
select * from legacy_launches
where ticket_id = @ticket_id;

-- name: GetLegacyLaunchForUpdate :one
-- O lançamento do chamado, travado até o fim da transação. A mesclagem usa
-- para conferir, sem janela, se o robô já o reservou (claimed_at) antes de
-- apagá-lo: a reserva em curso recusa a mesclagem.
select * from legacy_launches
where ticket_id = @ticket_id
for update;

-- name: DeleteUnlaunchedLegacyLaunch :execrows
-- O chamado que é mesclado num pendente deixa de ser lançável: o lançamento
-- que ainda não chegou ao legado sai da fila. O já lançado fica registrado,
-- porque o legado já o recebeu, e uma reserva em curso não é apagada.
delete from legacy_launches
where ticket_id = @ticket_id
  and status <> 'launched'
  and claimed_at is null;

-- name: GetLegacyLaunchByClaimID :one
-- A reserva pelo identificador que o robô devolveu. Sem linha, a reserva não
-- existe mais: já foi respondida, venceu ou é de outro pedido.
select * from legacy_launches
where claim_id = @claim_id;

-- name: CountLegacyLaunchesByStatus :many
select status, count(*)::bigint as total
from legacy_launches
group by status
order by status;

-- name: ListFailedLegacyLaunches :many
-- A lista de erros da tela de Configurações, por chamado.
select l.*, t.protocol, c.name as contact_name, o.name as organization_name
from legacy_launches l
join tickets t on t.id = l.ticket_id
join contacts c on c.id = t.contact_id
left join organizations o on o.id = t.organization_id
where l.status = 'failed'
order by l.ticket_id desc;

-- name: ListLaunchableTicketsSince :many
-- Os chamados que o lote pode pegar: encerrados normalmente (inclusive o
-- registro por telefone), a partir da data escolhida, ainda sem lançamento.
-- Cancelados, transferidos e mesclados ficam de fora.
select t.id, t.protocol, t.closed_at
from tickets t
left join legacy_launches l on l.ticket_id = t.id
where t.status = 'closed'
  and t.closure_type = 'resolved'
  and t.closed_at >= @since
  and l.ticket_id is null
order by t.closed_at, t.id;

-- name: CountLaunchableTicketsSince :one
-- Quantos chamados o lote pegaria: os mesmos de ListLaunchableTicketsSince,
-- contados antes de o administrador confirmar.
select count(*)::bigint
from tickets t
left join legacy_launches l on l.ticket_id = t.id
where t.status = 'closed'
  and t.closure_type = 'resolved'
  and t.closed_at >= @since
  and l.ticket_id is null;

-- name: EnqueueLegacyLaunchBatch :execrows
-- O lote: cria uma linha a lançar para cada chamado lançável desde a data, sem
-- esperar o legado. Roda na transação de quem chamar. A chave do chamado no
-- legacy_launches faz repetir a mesma data não duplicar nada.
insert into legacy_launches (ticket_id, next_attempt_at)
select t.id, now()
from tickets t
left join legacy_launches l on l.ticket_id = t.id
where t.status = 'closed'
  and t.closure_type = 'resolved'
  and t.closed_at >= @since
  and l.ticket_id is null
on conflict (ticket_id) do nothing;

-- name: CountLegacyLaunchesOverview :one
-- O andamento da tela em quatro grupos que somam todos os lançamentos:
-- lançados, com erro que espera alguém, a lançar e os erros passageiros que
-- ainda voltam sozinhos (abaixo do limite de tentativas do robô).
select
    count(*) filter (where status = 'launched')::bigint as launched,
    count(*) filter (where status = 'failed'
        and not (error_kind in ('unavailable', 'unknown_result')
                 and attempts < sqlc.arg('max_attempts')::int))::bigint as failed,
    count(*) filter (where status = 'pending')::bigint as pending,
    count(*) filter (where status = 'failed'
        and error_kind in ('unavailable', 'unknown_result')
        and attempts < sqlc.arg('max_attempts')::int)::bigint as waiting_retry
from legacy_launches;
