-- +goose Up
alter type legacy_launch_status add value if not exists 'manual';

-- +goose Down
select 1;
