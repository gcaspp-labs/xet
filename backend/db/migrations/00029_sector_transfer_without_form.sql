-- +goose Up
alter table tickets
    add column transfer_reason text,
    add constraint tickets_transfer_reason_not_blank
        check (transfer_reason is null or btrim(transfer_reason) <> '');

alter table tickets drop constraint tickets_closed_fields;
alter table tickets add constraint tickets_closed_fields check (
    status <> 'closed' or (
        ended_at is not null and closed_at is not null
        and closed_by_id is not null and closure_type is not null
        and (
            closure_type in ('cancelled', 'transferred')
            or (organization_id is not null and subject is not null and resolution is not null)
        )
    )
);

-- +goose Down
alter table tickets drop constraint tickets_closed_fields;
alter table tickets add constraint tickets_closed_fields check (
    status <> 'closed' or (
        ended_at is not null and closed_at is not null
        and closed_by_id is not null and closure_type is not null
        and (
            closure_type = 'cancelled'
            or (organization_id is not null and subject is not null and resolution is not null)
        )
    )
);

alter table tickets
    drop constraint tickets_transfer_reason_not_blank,
    drop column transfer_reason;
