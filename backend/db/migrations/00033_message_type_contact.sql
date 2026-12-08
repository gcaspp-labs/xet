-- +goose Up
alter type message_type add value if not exists 'contact';

-- +goose Down
select 1;
