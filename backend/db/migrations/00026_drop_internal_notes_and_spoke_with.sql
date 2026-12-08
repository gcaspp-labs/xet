-- +goose Up

delete from audit_logs
where action = 'ticket_corrected'
  and jsonb_exists(changes, 'spoke_with')
  and changes - 'spoke_with' = '{}'::jsonb;

update audit_logs
set changes = changes - 'spoke_with'
where action = 'ticket_corrected'
  and jsonb_exists(changes, 'spoke_with');

drop table internal_notes;
alter table tickets drop column spoke_with;

-- +goose Down
alter table tickets add column spoke_with text;

create table internal_notes (
    id bigint generated always as identity primary key,
    ticket_id bigint not null references tickets (id),
    author_id bigint not null references users (id),
    body text not null check (btrim(body) <> ''),
    created_at timestamptz not null default now()
);

create index internal_notes_ticket_id_idx on internal_notes (ticket_id, created_at);
