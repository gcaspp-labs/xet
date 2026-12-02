-- name: CreateSector :one
insert into sectors (name, email, provider)
values (@name, @email, @provider)
returning *;

-- name: GetSector :one
select * from sectors
where id = @id;

-- name: ListSectors :many
select * from sectors
order by lower(name);

-- name: GetSectorForUpdate :one
select * from sectors
where id = @id
for update;

-- name: UpdateSector :one
update sectors
set name = @name,
    email = @email
where id = @id
returning *;

-- name: ListActiveSectorIDs :many
select id from sectors
where id = any(@ids::bigint[]) and active;
