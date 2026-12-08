-- name: CreateModule :one
insert into modules (sector_id, name)
values (@sector_id, @name)
returning *;

-- name: ListModules :many
select * from modules
where sector_id = @sector_id
order by active desc, lower(name);

-- name: GetModuleForUpdate :one
select * from modules
where id = @id and sector_id = @sector_id
for update;

-- name: UpdateModule :one
update modules
set name = @name, active = @active
where id = @id
returning *;

-- name: ListActiveModules :many
select * from modules
where sector_id = @sector_id and active
order by lower(name), id;

-- name: ListContactActiveModuleIDs :many
select m.id
from contact_modules cm
join modules m on m.id = cm.module_id
where cm.contact_id = @contact_id and m.sector_id = @sector_id and m.active
order by m.id;

-- name: GetModulesForShare :many
select * from modules
where id = any(@ids::bigint[])
for share;

-- name: ListModuleNames :many
select id, name from modules
where id = any(@ids::bigint[]);

-- name: SetModuleLegacySystem :one
update modules
set legacy_system = @legacy_system
where id = @id and sector_id = @sector_id
returning *;

-- name: SetModuleLegacySector :one
update modules
set legacy_sector = @legacy_sector
where id = @id and sector_id = @sector_id
returning *;

-- name: ListTicketModulesForLegacy :many
select m.id, m.name, m.legacy_system, m.legacy_sector
from ticket_modules tm
join modules m on m.id = tm.module_id
where tm.ticket_id = @ticket_id
order by lower(m.name), m.id;
