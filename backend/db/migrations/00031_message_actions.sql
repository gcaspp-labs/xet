-- +goose Up
create type message_action_kind as enum ('edit', 'delete_everyone', 'delete_local');
create type message_action_status as enum ('pending', 'accepted', 'refused', 'uncertain');

create table message_actions (
    id bigint generated always as identity primary key,
    client_request_id uuid not null unique,
    message_id bigint not null references messages (id),
    ticket_id bigint not null references tickets (id),
    sector_id bigint not null references sectors (id),
    author_id bigint not null references users (id),
    kind message_action_kind not null,
    body text,
    status message_action_status not null default 'pending',
    failure_reason text,
    external_event_id text,
    created_at timestamptz not null default now(),
    finished_at timestamptz,
    constraint message_actions_edit_body check ((kind = 'edit') = (body is not null)),
    constraint message_actions_finished check ((status = 'pending') = (finished_at is null)),
    constraint message_actions_local check (kind <> 'delete_local' or (status = 'accepted' and external_event_id is null))
);

create unique index message_actions_in_flight_key on message_actions (message_id) where status = 'pending';
create index message_actions_message_idx on message_actions (message_id, created_at);

-- +goose Down
drop table message_actions;
drop type message_action_status;
drop type message_action_kind;
