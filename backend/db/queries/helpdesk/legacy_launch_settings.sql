-- name: GetLegacyLaunchSettings :one
select * from legacy_launch_settings
where id = 1;

-- name: UpdateLegacyLaunchSettings :one
update legacy_launch_settings
set automatic_enabled = coalesce(sqlc.narg('automatic_enabled')::boolean, automatic_enabled),
    consecutive_failures = case when sqlc.arg('resume')::boolean then 0 else consecutive_failures end,
    paused_at = case when sqlc.arg('resume')::boolean then null else paused_at end,
    paused_reason = case when sqlc.arg('resume')::boolean then null else paused_reason end,
    updated_at = now()
where id = 1
returning *;

-- name: ResetLegacyLaunchConsecutiveFailures :exec
update legacy_launch_settings
set consecutive_failures = 0,
    updated_at = now()
where id = 1;

-- name: LockLegacyLaunchSettings :one
select * from legacy_launch_settings
where id = 1
for update;

-- name: RecordLegacyLaunchFailure :one
update legacy_launch_settings
set consecutive_failures = consecutive_failures + 1,
    paused_at = case when sqlc.arg('pause')::boolean then now() else paused_at end,
    paused_reason = case when sqlc.arg('pause')::boolean then sqlc.narg('paused_reason') else paused_reason end,
    updated_at = now()
where id = 1
returning *;
