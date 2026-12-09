-- +goose Up
alter table messages alter column created_at set default clock_timestamp();

-- +goose Down
alter table messages alter column created_at set default now();
