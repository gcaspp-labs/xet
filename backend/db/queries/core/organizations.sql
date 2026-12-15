-- name: CreateOrganization :one
insert into organizations (name, cnpj, municipality_id, legacy_code)
values (@name, @cnpj, @municipality_id, @legacy_code)
returning *;

-- name: GetOrganizationForUpdate :one
select * from organizations
where id = @id
for update;

-- name: UpdateOrganization :one
update organizations
set name = @name, cnpj = @cnpj, municipality_id = @municipality_id,
    legacy_code = @legacy_code
where id = @id
returning *;

-- name: SearchOrganizations :many
select sqlc.embed(o), m.name as municipality_name
from organizations o
join municipalities m on m.id = o.municipality_id
where not exists (
        select 1
        from unnest(@name_patterns::text[]) with ordinality as w(name_pattern, position)
        where not (immutable_unaccent(o.name) ilike immutable_unaccent(w.name_pattern)
                   or immutable_unaccent(m.name) ilike immutable_unaccent(w.name_pattern)
                   or coalesce(o.cnpj like (@cnpj_patterns::text[])[w.position], false))
      )
  and (sqlc.narg(name_filter)::text is null
       or strpos(lower(immutable_unaccent(o.name)), lower(unaccent(sqlc.narg(name_filter)::text))) > 0)
  and (sqlc.narg(cnpj_filter)::text is null
       or (o.cnpj is not null and strpos(lower(o.cnpj), lower(unaccent(sqlc.narg(cnpj_filter)::text))) > 0))
  and (coalesce(cardinality(sqlc.narg(municipality_ids)::bigint[]), 0) = 0
       or o.municipality_id = any(sqlc.narg(municipality_ids)::bigint[]))
order by
  case when @sort_column::text = 'municipality' and not @descending::bool
       then lower(immutable_unaccent(m.name)) end asc,
  case when @sort_column::text = 'municipality' and @descending::bool
       then lower(immutable_unaccent(m.name)) end desc,
  case when @sort_column::text = 'cnpj' and not @descending::bool
       then o.cnpj end asc nulls last,
  case when @sort_column::text = 'cnpj' and @descending::bool
       then o.cnpj end desc nulls last,
  case when not @descending::bool then lower(immutable_unaccent(o.name)) end asc,
  case when @descending::bool then lower(immutable_unaccent(o.name)) end desc,
  case when not @descending::bool then lower(immutable_unaccent(m.name)) end asc,
  case when @descending::bool then lower(immutable_unaccent(m.name)) end desc,
  case when not @descending::bool then o.id end asc,
  case when @descending::bool then o.id end desc
limit @page_size offset @page_offset;

-- name: CountOrganizations :one
select count(*)
from organizations o
join municipalities m on m.id = o.municipality_id
where not exists (
        select 1
        from unnest(@name_patterns::text[]) with ordinality as w(name_pattern, position)
        where not (immutable_unaccent(o.name) ilike immutable_unaccent(w.name_pattern)
                   or immutable_unaccent(m.name) ilike immutable_unaccent(w.name_pattern)
                   or coalesce(o.cnpj like (@cnpj_patterns::text[])[w.position], false))
      )
  and (sqlc.narg(name_filter)::text is null
       or strpos(lower(immutable_unaccent(o.name)), lower(unaccent(sqlc.narg(name_filter)::text))) > 0)
  and (sqlc.narg(cnpj_filter)::text is null
       or (o.cnpj is not null and strpos(lower(o.cnpj), lower(unaccent(sqlc.narg(cnpj_filter)::text))) > 0))
  and (coalesce(cardinality(sqlc.narg(municipality_ids)::bigint[]), 0) = 0
       or o.municipality_id = any(sqlc.narg(municipality_ids)::bigint[]));

-- name: GetOrganization :one
select sqlc.embed(o), m.name as municipality_name
from organizations o
join municipalities m on m.id = o.municipality_id
where o.id = @id;

-- name: ListOrganizationNames :many
select o.id, o.name, m.name as municipality_name
from organizations o
join municipalities m on m.id = o.municipality_id
where o.id = any(@ids::bigint[]);
