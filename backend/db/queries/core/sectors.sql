-- name: CreateSector :one
insert into sectors (name, email, provider, legacy_sector)
values (@name, @email, @provider, @legacy_sector)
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
    email = @email,
    legacy_sector = @legacy_sector
where id = @id
returning *;

-- name: ListActiveSectorIDs :many
select id from sectors
where id = any(@ids::bigint[]) and active;

-- name: SetSectorLegacySector :one
update sectors
set legacy_sector = @legacy_sector
where id = @id
returning *;

-- name: ListSectorIDs :many
select id from sectors
where id = any(@ids::bigint[]);
