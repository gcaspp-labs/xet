-- name: LockLoginEmail :exec
select pg_advisory_xact_lock(hashtextextended('login:' || @email::text, 0));

-- name: RegisterLoginAttempt :one
insert into login_attempts (scope, subject, failures, last_failure_at)
values (@scope, @subject, 1, now())
on conflict (scope, subject) do update
set failures = case
        when login_attempts.last_failure_at <= now() - interval '15 minutes' then 1
        else login_attempts.failures + 1
    end,
    last_failure_at = now(),
    locked_until = case
        when login_attempts.last_failure_at > now() - interval '15 minutes'
            and login_attempts.failures + 1 >= @max_failures::integer
        then now() + interval '15 minutes'
    end
where login_attempts.locked_until is null or login_attempts.locked_until <= now()
returning failures;

-- name: LoginLocked :one
select exists (
    select 1 from login_attempts
    where scope = @scope and subject = @subject and locked_until > now()
) as locked;

-- name: DeleteLoginAttempts :exec
delete from login_attempts
where scope = @scope and subject = @subject;

-- name: RefundLoginAttempt :exec
update login_attempts
set failures = failures - 1,
    locked_until = case when failures - 1 < @max_failures::integer then null else locked_until end
where scope = @scope and subject = @subject and failures > 0;

-- name: DeleteEmptyLoginAttempt :exec
delete from login_attempts
where scope = @scope and subject = @subject and failures <= 0;

-- name: DeleteStaleLoginAttempts :exec
delete from login_attempts
where last_failure_at <= now() - interval '15 minutes'
    and (locked_until is null or locked_until <= now());
