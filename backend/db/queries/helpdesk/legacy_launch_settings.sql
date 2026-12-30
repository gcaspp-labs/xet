-- name: GetLegacyLaunchSettings :one
select * from legacy_launch_settings
where id = 1;

-- name: UpdateLegacyLaunchSettings :one
update legacy_launch_settings
set automatic_enabled = coalesce(sqlc.narg('automatic_enabled')::boolean, automatic_enabled),
    consecutive_failures = case when sqlc.arg('resume')::boolean then 0 else consecutive_failures end,
    auto_resume_count = case when sqlc.arg('resume')::boolean then 0 else auto_resume_count end,
    paused_at = case when sqlc.arg('resume')::boolean then null else paused_at end,
    paused_reason = case when sqlc.arg('resume')::boolean then null else paused_reason end,
    resume_at = case when sqlc.arg('resume')::boolean then null else resume_at end,
    updated_at = now()
where id = 1
returning *;

-- name: ResetLegacyLaunchConsecutiveFailures :exec
update legacy_launch_settings
set consecutive_failures = 0,
    auto_resume_count = 0,
    updated_at = now()
where id = 1;

-- name: LockLegacyLaunchSettings :one
select * from legacy_launch_settings
where id = 1
for update;

-- name: ResumeDueLegacyLaunchPause :execrows
update legacy_launch_settings
set paused_at = null,
    paused_reason = null,
    resume_at = null,
    consecutive_failures = 0,
    updated_at = now()
where id = 1
  and paused_at is not null
  and resume_at is not null
  and resume_at <= now();

-- name: RecordLegacyLaunchFailure :one
update legacy_launch_settings
set consecutive_failures = consecutive_failures + 1,
    paused_at = case when sqlc.arg('pause')::boolean then now() else paused_at end,
    paused_reason = case when sqlc.arg('pause')::boolean then sqlc.narg('paused_reason') else paused_reason end,
    resume_at = case
        when not sqlc.arg('pause')::boolean then resume_at
        when sqlc.arg('schedule_resume')::boolean then now() + sqlc.arg('resume_after')::interval
        else null
    end,
    auto_resume_count = case when sqlc.arg('pause')::boolean then sqlc.arg('auto_resume_count')::integer else auto_resume_count end,
    updated_at = now()
where id = 1
returning *;
