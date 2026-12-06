-- +goose Up
-- Lançamentos de atendimento do chamado (spec #667, ticket #668,
-- docs/data-model.md). Cada item tem identidade própria, módulo, assunto,
-- resolução e uma referência única e estável; a existência não depende da
-- chave do lançamento automático. Só a tabela e o preenchimento dos registros
-- existentes: nenhuma consulta, rota ou enfileiramento muda aqui, e a ligação
-- da linha de legacy_launches ao item entra no ticket seguinte.
create table ticket_launch_items (
    id bigint generated always as identity primary key,
    ticket_id bigint not null references tickets (id),
    position integer not null,
    module_id bigint references modules (id),
    -- Assunto e resolução nascem vazios só em item histórico de chamado
    -- mesclado, que perdeu os textos; item novo exige os dois na aplicação.
    subject text,
    resolution text,
    -- Única e estável entre tentativas, correções e mesclagens: o código nunca
    -- a atualiza. O item antigo usa o protocolo do chamado, sem sufixo.
    reference text not null,
    created_at timestamptz not null default now(),
    constraint ticket_launch_items_position_positive check (position >= 1),
    constraint ticket_launch_items_reference_not_blank check (btrim(reference) <> ''),
    constraint ticket_launch_items_position_key unique (ticket_id, position),
    constraint ticket_launch_items_reference_key unique (reference),
    -- Alvo da chave estrangeira composta que a linha de legacy_launches ganha
    -- no ticket seguinte; `id` sozinho já é único, mas o par precisa existir.
    constraint ticket_launch_items_id_ticket_key unique (id, ticket_id)
);

create index ticket_launch_items_module_id_idx on ticket_launch_items (module_id);

-- A busca das telas compara `immutable_unaccent(coluna) ilike
-- immutable_unaccent(termo)`, como em 00047, por isso o índice é sobre
-- `immutable_unaccent` e não sobre `lower(unaccent(...))`.
create index ticket_launch_items_subject_trgm_idx on ticket_launch_items
    using gin (immutable_unaccent(subject) gin_trgm_ops);
create index ticket_launch_items_resolution_trgm_idx on ticket_launch_items
    using gin (immutable_unaccent(resolution) gin_trgm_ops);

-- Preenchimento sem divisão retroativa: cada chamado encerrado normalmente
-- ganha o item da posição 1, e todo chamado com linha em legacy_launches ganha
-- o item correspondente, inclusive o lançamento já concluído de um chamado que
-- depois foi mesclado. O mesmo chamado nos dois conjuntos continua com um item
-- só. Cancelado, transferido e mesclado sem lançamento não ganham item.
--
-- O item antigo guarda assunto e resolução do chamado, o primeiro módulo pela
-- regra atual (nome em ordem alfabética, sem diferenciar maiúsculas, desempate
-- pelo id, ativo ou não) e o protocolo do chamado como referência, sem sufixo.
-- Nada em legacy_launches muda: a contagem, os estados, os números, as datas,
-- as tentativas, as reservas, os erros e o next_attempt_at ficam como estão.
insert into ticket_launch_items (ticket_id, position, module_id, subject, resolution, reference)
select t.id,
       1,
       (select m.id
        from ticket_modules tm
        join modules m on m.id = tm.module_id
        where tm.ticket_id = t.id
        order by lower(m.name), m.id
        limit 1),
       t.subject,
       t.resolution,
       t.protocol
from tickets t
where (t.status = 'closed' and t.closure_type = 'resolved')
   or exists (select 1 from legacy_launches l where l.ticket_id = t.id);

-- +goose Down
-- Remove só a tabela nova; as linhas de legacy_launches ficam intactas.
drop table ticket_launch_items;
