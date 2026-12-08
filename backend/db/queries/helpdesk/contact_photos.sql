-- name: ClaimContactPhotoCheck :one
update contacts
set photo_checked_at = now()
where id = @id
  and (photo_checked_at is null or photo_checked_at < now() - interval '24 hours')
returning phone, external_contact_id, photo_media_id, photo_thumbnail_media_id, photo_external_id;

-- name: SetContactPhoto :exec
update contacts
set photo_media_id = @photo_media_id,
    photo_thumbnail_media_id = @photo_thumbnail_media_id,
    photo_external_id = @photo_external_id
where id = @id;

-- name: ClearContactPhoto :exec
update contacts
set photo_media_id = null, photo_thumbnail_media_id = null, photo_external_id = null
where id = @id;

-- name: GetContactPhotoFile :one
select m.*
from media_files m
where m.id = (select case when @thumbnail::boolean
                          then c.photo_thumbnail_media_id
                          else c.photo_media_id end
              from contacts c
              where c.id = @id);

-- name: DeleteMediaFile :one
delete from media_files where id = @id returning storage_key;
