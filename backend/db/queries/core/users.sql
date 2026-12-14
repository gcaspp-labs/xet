-- name: CreateUser :one
insert into users (name, nickname, email, password_hash, role, sector_id, legacy_user)
values (@name, @nickname, @email, @password_hash, @role, @sector_id, @legacy_user)
returning *;

-- name: GetUserByEmail :one
select * from users
where lower(email) = lower(@email);

-- name: GetUserForUpdate :one
select * from users
where id = @id
for update;

-- name: UpdateUserPassword :exec
update users
set password_hash = @password_hash
where id = @id;

-- name: CountUsers :one
select count(*)
from users u
where (@search_pattern::text = ''
       or immutable_unaccent(u.name) ilike immutable_unaccent(@search_pattern)
       or immutable_unaccent(u.nickname) ilike immutable_unaccent(@search_pattern)
       or immutable_unaccent(u.email) ilike immutable_unaccent(@search_pattern))
  and (@name_pattern::text = ''
       or immutable_unaccent(u.name) ilike immutable_unaccent(@name_pattern)
       or immutable_unaccent(u.nickname) ilike immutable_unaccent(@name_pattern)
       or immutable_unaccent(u.email) ilike immutable_unaccent(@name_pattern))
  and (coalesce(cardinality(@roles::text[]), 0) = 0
       or u.role::text = any(@roles::text[]))
  and ((coalesce(cardinality(@sector_ids::bigint[]), 0) = 0 and (not @no_sector::bool))
       or coalesce(u.sector_id = any(@sector_ids::bigint[]), false)
       or (@no_sector::bool and u.sector_id is null))
  and (coalesce(cardinality(@active_flags::boolean[]), 0) = 0
       or u.active = any(@active_flags::boolean[]));

-- name: SearchUsers :many
select sqlc.embed(u)
from users u
left join sectors s on s.id = u.sector_id
where (@search_pattern::text = ''
       or immutable_unaccent(u.name) ilike immutable_unaccent(@search_pattern)
       or immutable_unaccent(u.nickname) ilike immutable_unaccent(@search_pattern)
       or immutable_unaccent(u.email) ilike immutable_unaccent(@search_pattern))
  and (@name_pattern::text = ''
       or immutable_unaccent(u.name) ilike immutable_unaccent(@name_pattern)
       or immutable_unaccent(u.nickname) ilike immutable_unaccent(@name_pattern)
       or immutable_unaccent(u.email) ilike immutable_unaccent(@name_pattern))
  and (coalesce(cardinality(@roles::text[]), 0) = 0
       or u.role::text = any(@roles::text[]))
  and ((coalesce(cardinality(@sector_ids::bigint[]), 0) = 0 and (not @no_sector::bool))
       or coalesce(u.sector_id = any(@sector_ids::bigint[]), false)
       or (@no_sector::bool and u.sector_id is null))
  and (coalesce(cardinality(@active_flags::boolean[]), 0) = 0
       or u.active = any(@active_flags::boolean[]))
order by
  case when @sort_column::text = 'role' and not @descending::bool
       then case u.role when 'admin' then 0 when 'agent' then 1 else 2 end end asc,
  case when @sort_column::text = 'role' and @descending::bool
       then case u.role when 'admin' then 0 when 'agent' then 1 else 2 end end desc,
  case when @sort_column::text = 'sector' and not @descending::bool
       then lower(immutable_unaccent(s.name)) end asc nulls last,
  case when @sort_column::text = 'sector' and @descending::bool
       then lower(immutable_unaccent(s.name)) end desc nulls last,
  case when @sort_column::text = 'status' and not @descending::bool then not u.active end asc,
  case when @sort_column::text = 'status' and @descending::bool then not u.active end desc,
  case when @sort_column::text <> 'status' and not @descending::bool
       then lower(immutable_unaccent(u.name)) end asc,
  case when @sort_column::text <> 'status' and @descending::bool
       then lower(immutable_unaccent(u.name)) end desc,
  case when not @descending::bool then u.id end asc,
  case when @descending::bool then u.id end desc
limit @page_size offset @page_offset;

-- name: UpdateUser :one
update users
set name = @name, nickname = @nickname, email = @email, role = @role, sector_id = @sector_id, active = @active,
    legacy_user = @legacy_user
where id = @id
returning *;

-- name: GetUserNickname :one
select nickname from users
where id = @id;

-- name: GetUserForShare :one
select * from users
where id = @id
for share;
