-- +goose Up
alter type closure_type add value if not exists 'cancelled';

-- +goose Down
select 1;
