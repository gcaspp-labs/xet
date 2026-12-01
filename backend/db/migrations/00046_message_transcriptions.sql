-- +goose Up
-- Transcrição de um áudio recebido (spec #569, ticket #570,
-- docs/data-model.md). Uma linha por mensagem, criada só quando o atendente
-- clica em Transcrever: não há transcrição automática nem em lote dos áudios
-- antigos. A fila do backend muda o estado e grava o texto ou o motivo curto da
-- falha.
create type message_transcription_status as enum ('pending', 'processing', 'done', 'failed');

create table message_transcriptions (
    message_id bigint primary key references messages (id),
    status message_transcription_status not null default 'pending',
    -- Texto transcrito, só em 'done'.
    text text,
    -- Motivo curto da falha, só para log e diagnóstico: nunca é mostrado ao
    -- usuário em detalhe.
    failure_reason text,
    requested_by_id bigint not null references users (id),
    requested_at timestamptz not null default now(),
    finished_at timestamptz,
    constraint message_transcriptions_text check ((status = 'done') = (text is not null)),
    constraint message_transcriptions_failure check ((status = 'failed') = (failure_reason is not null)),
    constraint message_transcriptions_finished check ((status in ('done', 'failed')) = (finished_at is not null))
);

-- A fila marca uma transcrição por vez: duas em 'processing' ao mesmo tempo
-- não podem existir, nem por um segundo.
create unique index message_transcriptions_one_processing
    on message_transcriptions ((true)) where status = 'processing';

-- O pedido mais antigo primeiro, sem varrer a tabela.
create index message_transcriptions_pending_idx
    on message_transcriptions (requested_at, message_id) where status = 'pending';

-- +goose Down
drop table message_transcriptions;
drop type message_transcription_status;
