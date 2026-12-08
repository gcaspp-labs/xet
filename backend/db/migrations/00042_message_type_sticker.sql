-- +goose Up
alter type message_type add value if not exists 'sticker';

-- +goose Down
select 1;
