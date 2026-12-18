-- +goose Up
alter table messages
    add column forwarded boolean not null default false,
    add column forwarded_frequently boolean not null default false,
    add constraint messages_forwarded_state
        check (not forwarded_frequently or forwarded);

-- +goose Down
alter table messages
    drop constraint messages_forwarded_state,
    drop column forwarded_frequently,
    drop column forwarded;
