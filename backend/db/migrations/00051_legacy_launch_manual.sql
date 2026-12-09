-- +goose Up
alter table legacy_launches
    add column marked_by_id bigint references users (id),
    add column marked_at timestamptz,
    add constraint legacy_launches_manual_fields check (
        (status = 'manual') = (marked_by_id is not null and marked_at is not null)
    ),
    add constraint legacy_launches_manual_clear check (
        status <> 'manual'
        or (error_kind is null and error_reason is null and claimed_at is null and claim_id is null)
    );

-- +goose Down
alter table legacy_launches
    drop constraint legacy_launches_manual_clear,
    drop constraint legacy_launches_manual_fields,
    drop column marked_at,
    drop column marked_by_id;
