-- +goose Up
alter table contacts
    add column photo_media_id bigint references media_files (id),
    add column photo_thumbnail_media_id bigint references media_files (id),
    add column photo_external_id text,
    add column photo_checked_at timestamptz,
    add constraint contacts_photo_fields check (
        (photo_media_id is null) = (photo_thumbnail_media_id is null)
        and (photo_media_id is null) = (photo_external_id is null)
    ),
    add constraint contacts_photo_external_id_not_blank
        check (photo_external_id is null or btrim(photo_external_id) <> '');

-- +goose Down
alter table contacts
    drop constraint contacts_photo_external_id_not_blank,
    drop constraint contacts_photo_fields,
    drop column photo_checked_at,
    drop column photo_external_id,
    drop column photo_thumbnail_media_id,
    drop column photo_media_id;
