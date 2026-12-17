-- name: ListActiveClassifications :many
select * from classifications
where sector_id = @sector_id and active
order by lower(immutable_unaccent(name)), id;

-- name: CountClassifications :one
select count(*)
from classifications c
where (coalesce(cardinality(@sector_ids::bigint[]), 0) = 0
       or c.sector_id = any(@sector_ids::bigint[]))
  and (coalesce(cardinality(@active_values::boolean[]), 0) = 0
       or c.active = any(@active_values::boolean[]))
  and (@name_pattern::text = ''
       or immutable_unaccent(c.name) ilike immutable_unaccent(@name_pattern))
  and (@legacy_pattern::text = ''
       or immutable_unaccent(coalesce(c.legacy_classification, '')) ilike immutable_unaccent(@legacy_pattern))
  and (@search_pattern::text = ''
       or immutable_unaccent(c.name) ilike immutable_unaccent(@search_pattern)
       or immutable_unaccent(coalesce(c.legacy_classification, '')) ilike immutable_unaccent(@search_pattern));

-- name: SearchClassifications :many
select sqlc.embed(c), s.name as sector_name
from classifications c
join sectors s on s.id = c.sector_id
where (coalesce(cardinality(@sector_ids::bigint[]), 0) = 0
       or c.sector_id = any(@sector_ids::bigint[]))
  and (coalesce(cardinality(@active_values::boolean[]), 0) = 0
       or c.active = any(@active_values::boolean[]))
  and (@name_pattern::text = ''
       or immutable_unaccent(c.name) ilike immutable_unaccent(@name_pattern))
  and (@legacy_pattern::text = ''
       or immutable_unaccent(coalesce(c.legacy_classification, '')) ilike immutable_unaccent(@legacy_pattern))
  and (@search_pattern::text = ''
       or immutable_unaccent(c.name) ilike immutable_unaccent(@search_pattern)
       or immutable_unaccent(coalesce(c.legacy_classification, '')) ilike immutable_unaccent(@search_pattern))
order by
  case when @sort_column::text = 'sector' and not @descending::bool then lower(immutable_unaccent(s.name)) end asc,
  case when @sort_column::text = 'sector' and @descending::bool then lower(immutable_unaccent(s.name)) end desc,
  case when @sort_column::text = 'name' and not @descending::bool then lower(immutable_unaccent(c.name)) end asc,
  case when @sort_column::text = 'name' and @descending::bool then lower(immutable_unaccent(c.name)) end desc,
  case when @sort_column::text = 'legacy' and not @descending::bool then lower(immutable_unaccent(c.legacy_classification)) end asc nulls last,
  case when @sort_column::text = 'legacy' and @descending::bool then lower(immutable_unaccent(c.legacy_classification)) end desc nulls last,
  case when @sort_column::text = 'active' and not @descending::bool then c.active end desc,
  case when @sort_column::text = 'active' and @descending::bool then c.active end asc,
  case when not @descending::bool then c.id end asc,
  case when @descending::bool then c.id end desc
limit @page_size offset @page_offset;

-- name: GetClassification :one
select * from classifications
where id = @id;

-- name: GetClassificationForUpdate :one
select * from classifications
where id = @id
for update;

-- name: GetClassificationForShare :one
select * from classifications
where id = @id
for share;

-- name: ListClassificationNames :many
select id, name from classifications
where id = any(@ids::bigint[]);

-- name: ListClosedTicketClassifications :many
select id, name, active
from classifications
where (sqlc.narg(sector_id)::bigint is null or sector_id = sqlc.narg(sector_id))
order by lower(immutable_unaccent(name)), id;

-- name: CreateClassification :one
insert into classifications (sector_id, name, legacy_classification)
values (@sector_id, @name, @legacy_classification)
returning *;

-- name: UpdateClassification :one
update classifications
set name = @name, legacy_classification = @legacy_classification
where id = @id
returning *;

-- name: SetClassificationActive :one
update classifications
set active = @active
where id = @id
returning *;

-- name: DeleteClassification :exec
delete from classifications
where id = @id;

-- name: CountTicketClassifications :one
select count(*)
from tickets
where classification_id = @classification_id;

-- name: CountClassificationCorrections :one
select count(*)
from audit_logs
where action = 'ticket_corrected'
  and (
    (changes -> 'classification_id' ->> 'from')::bigint = sqlc.arg(classification_id)::bigint
    or (changes -> 'classification_id' ->> 'to')::bigint = sqlc.arg(classification_id)::bigint
  );
