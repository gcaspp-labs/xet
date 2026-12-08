-- +goose Up
alter type message_type add value if not exists 'media_unavailable';

-- +goose Down
select 1;
