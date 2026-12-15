-- name: CreateContact :one
insert into contacts (name, phone, organization_id, registered)
values (@name, @phone, @organization_id, true)
returning *;

-- name: UpdateContact :one
update contacts
set name = @name, phone = @phone, organization_id = @organization_id, registered = true
where id = @id
returning *;

-- name: SetUnregisteredContactName :one
update contacts
set name = @name
where id = @id and not registered
returning *;

-- name: GetContactWithOrganization :one
select sqlc.embed(c), o.name as organization_name, o.cnpj as organization_cnpj,
    o.municipality_id, m.name as municipality_name
from contacts c
left join organizations o on o.id = c.organization_id
left join municipalities m on m.id = o.municipality_id
where c.id = @id;

-- name: SearchContacts :many
select sqlc.embed(c), o.name as organization_name, o.cnpj as organization_cnpj,
    o.municipality_id, m.name as municipality_name
from contacts c
left join organizations o on o.id = c.organization_id
left join municipalities m on m.id = o.municipality_id
where (@name_pattern::text = ''
       or immutable_unaccent(c.name) ilike immutable_unaccent(@name_pattern)
       or immutable_unaccent(o.name) ilike immutable_unaccent(@name_pattern)
       or immutable_unaccent(m.name) ilike immutable_unaccent(@name_pattern)
       or (@phone_pattern::text <> '' and c.phone like @phone_pattern)
       or (@cnpj_pattern::text <> '' and o.cnpj like @cnpj_pattern))
  and (cardinality(@sector_ids::bigint[]) = 0 or exists (
       select 1 from contact_sectors cs where cs.contact_id = c.id and cs.sector_id = any(@sector_ids::bigint[])))
  and (cardinality(@module_ids::bigint[]) = 0 or exists (
       select 1 from contact_modules cm where cm.contact_id = c.id and cm.module_id = any(@module_ids::bigint[])))
  and (cardinality(@municipality_ids::bigint[]) = 0 or o.municipality_id = any(@municipality_ids::bigint[]))
  and (cardinality(@organization_ids::bigint[]) = 0 or c.organization_id = any(@organization_ids::bigint[]))
  and (not @reachable_only::bool or (c.registered and c.phone is not null))
order by
  case when @sort_column::text = 'organization' and not @descending::bool
       then lower(immutable_unaccent(o.name)) end asc nulls last,
  case when @sort_column::text = 'organization' and @descending::bool
       then lower(immutable_unaccent(o.name)) end desc nulls last,
  case when not @descending::bool then lower(immutable_unaccent(c.name)) end asc,
  case when @descending::bool then lower(immutable_unaccent(c.name)) end desc,
  case when not @descending::bool then c.id end asc,
  case when @descending::bool then c.id end desc
limit @page_size offset @page_offset;

-- name: CountContacts :one
select count(*)
from contacts c
left join organizations o on o.id = c.organization_id
left join municipalities m on m.id = o.municipality_id
where (@name_pattern::text = ''
       or immutable_unaccent(c.name) ilike immutable_unaccent(@name_pattern)
       or immutable_unaccent(o.name) ilike immutable_unaccent(@name_pattern)
       or immutable_unaccent(m.name) ilike immutable_unaccent(@name_pattern)
       or (@phone_pattern::text <> '' and c.phone like @phone_pattern)
       or (@cnpj_pattern::text <> '' and o.cnpj like @cnpj_pattern))
  and (cardinality(@sector_ids::bigint[]) = 0 or exists (
       select 1 from contact_sectors cs where cs.contact_id = c.id and cs.sector_id = any(@sector_ids::bigint[])))
  and (cardinality(@module_ids::bigint[]) = 0 or exists (
       select 1 from contact_modules cm where cm.contact_id = c.id and cm.module_id = any(@module_ids::bigint[])))
  and (cardinality(@municipality_ids::bigint[]) = 0 or o.municipality_id = any(@municipality_ids::bigint[]))
  and (cardinality(@organization_ids::bigint[]) = 0 or c.organization_id = any(@organization_ids::bigint[]))
  and (not @reachable_only::bool or (c.registered and c.phone is not null));

-- name: ListSectorsOfContacts :many
select cs.contact_id, s.id, s.name
from contact_sectors cs
join sectors s on s.id = cs.sector_id
where cs.contact_id = any(@contact_ids::bigint[])
order by lower(s.name), s.id;

-- name: ListModulesOfContacts :many
select cm.contact_id, m.id, m.sector_id, m.name
from contact_modules cm
join modules m on m.id = cm.module_id
where cm.contact_id = any(@contact_ids::bigint[])
order by lower(m.name), m.id;

-- name: LinkContactSector :execrows
insert into contact_sectors (contact_id, sector_id)
values (@contact_id, @sector_id)
on conflict do nothing;

-- name: AddContactSectors :exec
insert into contact_sectors (contact_id, sector_id)
select @contact_id, unnest(@sector_ids::bigint[])
on conflict do nothing;

-- name: RemoveContactSectors :exec
delete from contact_sectors
where contact_id = @contact_id and sector_id = any(@sector_ids::bigint[]);

-- name: AddContactModules :exec
insert into contact_modules (contact_id, module_id, sector_id)
select @contact_id, id, sector_id from modules
where id = any(@module_ids::bigint[]);

-- name: RemoveContactModules :exec
delete from contact_modules
where contact_id = @contact_id and module_id = any(@module_ids::bigint[]);

-- name: GetContactByExternalID :one
select * from contacts where external_contact_id = @external_contact_id;

-- name: GetContactByPhone :one
select * from contacts
where phone = any(@phones::text[])
order by phone <> (@phones::text[])[1], id
limit 1;

-- name: SetContactExternalID :exec
update contacts set external_contact_id = @external_contact_id where id = @id;

-- name: CreateUnregisteredContact :one
insert into contacts (name, phone, external_contact_id, registered)
values (@name, @phone, @external_contact_id, false)
on conflict do nothing
returning *;

-- name: CreateImportedContact :one
insert into contacts (name, phone, organization_id, registered)
values (@name, @phone, @organization_id, @registered)
on conflict do nothing
returning *;

-- name: LockContactPhone :exec
select pg_advisory_xact_lock(hashtextextended(@phone_key::text, 0));

-- name: ListExistingPhones :many
select phone::text from contacts where phone = any(@phones::text[]);

-- name: GetContactForShare :one
select * from contacts where id = @id for share;
