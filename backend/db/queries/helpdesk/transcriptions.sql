-- name: GetMessageTranscription :one
select * from message_transcriptions
where message_id = @message_id;

-- name: StartMessageTranscription :one
-- Pedido de transcrição do atendente: cria em 'pending' ou reabre uma que
-- falhou. Pedido repetido em 'pending', 'processing' ou 'done' não muda nada e
-- não retorna linha; o chamador lê o estado atual.
insert into message_transcriptions (message_id, status, requested_by_id, requested_at)
values (@message_id, 'pending', @requested_by_id, now())
on conflict (message_id) do update
set status = 'pending', text = null, failure_reason = null,
    requested_by_id = excluded.requested_by_id, requested_at = now(), finished_at = null
where message_transcriptions.status = 'failed'
returning *;

-- name: ClaimPendingTranscription :one
-- A transcrição 'pending' mais antiga passa a 'processing': uma por vez, na
-- ordem dos pedidos. Sem pendente, não retorna linha.
update message_transcriptions t
set status = 'processing'
where t.message_id = (
    select message_id from message_transcriptions
    where status = 'pending'
    order by requested_at, message_id
    limit 1
)
and t.status = 'pending'
returning t.*;

-- name: FinishMessageTranscription :one
-- O resultado da transcrição em andamento: texto em 'done', motivo curto em
-- 'failed'. Uma linha que já não está 'processing' não é tocada.
update message_transcriptions
set status = @status, text = @text, failure_reason = @failure_reason, finished_at = now()
where message_id = @message_id and status = 'processing'
returning *;

-- name: RequeueMessageTranscription :one
-- O serviço está ocupado com outro áudio e respondeu 429: o pedido volta para
-- 'pending' para ser tentado de novo mais tarde, sem contar como falha.
update message_transcriptions
set status = 'pending'
where message_id = @message_id and status = 'processing'
returning *;

-- name: ResumeProcessingTranscriptions :execrows
-- Ao iniciar, o que ficou 'processing' por uma execução anterior volta para
-- 'pending' e é processado sem um clique novo.
update message_transcriptions
set status = 'pending'
where status = 'processing';
