-- +goose Up
alter table tickets add column assignee_read_at timestamptz;

update tickets set assignee_read_at = clock_timestamp() where status = 'in_progress';

-- +goose Down
alter table tickets drop column assignee_read_at;
