-- +goose Up
alter table messages
    add column preview_url text,
    add column preview_title text,
    add column preview_description text,
    add column preview_media_id bigint references media_files (id),
    add constraint messages_preview_fields check (
        (preview_url is null) = (preview_title is null)
        and (preview_url is null or direction = 'inbound')
        and (preview_description is null or preview_url is not null)
        and (preview_media_id is null or preview_url is not null)
    ),
    add constraint messages_preview_title_not_blank
        check (preview_title is null or btrim(preview_title) <> '');

-- +goose Down
alter table messages
    drop constraint messages_preview_title_not_blank,
    drop constraint messages_preview_fields,
    drop column preview_media_id,
    drop column preview_description,
    drop column preview_title,
    drop column preview_url;
