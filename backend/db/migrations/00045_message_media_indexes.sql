-- +goose Up
create index messages_media_id_idx on messages (media_id)
    where media_id is not null;
create index messages_preview_media_id_idx on messages (preview_media_id)
    where preview_media_id is not null;

-- +goose Down
drop index messages_preview_media_id_idx;
drop index messages_media_id_idx;
