-- +goose Up
create type message_transcription_status as enum ('pending', 'processing', 'done', 'failed');

create table message_transcriptions (
    message_id bigint primary key references messages (id),
    status message_transcription_status not null default 'pending',
    text text,
    failure_reason text,
    requested_by_id bigint not null references users (id),
    requested_at timestamptz not null default now(),
    finished_at timestamptz,
    constraint message_transcriptions_text check ((status = 'done') = (text is not null)),
    constraint message_transcriptions_failure check ((status = 'failed') = (failure_reason is not null)),
    constraint message_transcriptions_finished check ((status in ('done', 'failed')) = (finished_at is not null))
);

create unique index message_transcriptions_one_processing
    on message_transcriptions ((true)) where status = 'processing';

create index message_transcriptions_pending_idx
    on message_transcriptions (requested_at, message_id) where status = 'pending';

-- +goose Down
drop table message_transcriptions;
drop type message_transcription_status;
