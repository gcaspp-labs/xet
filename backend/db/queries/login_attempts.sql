-- Conta a tentativa errada na linha travada, depois de a senha ser conferida
-- (#535). Sem linha de volta, o bloqueio está ativo e a tentativa não conta; é
-- o que segura o limite quando várias tentativas erradas chegam juntas. Depois
-- de 15 minutos a contagem recomeça.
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

-- Diz se o e-mail ou o IP estão bloqueados por tentativas erradas. Lido antes
-- da senha, para um login bloqueado ser recusado mesmo com a senha certa.
-- name: LoginLocked :one
select exists (
    select 1 from login_attempts
    where locked_until > now()
        and ((scope = @email_scope and subject = @email) or (scope = @ip_scope and subject = @ip))
) as locked;

-- name: DeleteLoginAttempts :exec
delete from login_attempts
where scope = @scope and subject = @subject;

-- name: DeleteStaleLoginAttempts :exec
delete from login_attempts
where last_failure_at <= now() - interval '15 minutes'
    and (locked_until is null or locked_until <= now());
