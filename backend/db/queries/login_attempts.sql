-- Serializa os logins de um mesmo e-mail até o fim da transação. Com a senha
-- conferida sob este bloqueio, uma rajada de tentativas não confere mais senhas
-- do que o limite permite (#551): cada conferência enxerga a anterior já
-- contada.
-- name: LockLoginEmail :exec
select pg_advisory_xact_lock(hashtextextended('login:' || @email::text, 0));

-- Conta a tentativa na linha travada. Sem linha de volta, o bloqueio está ativo
-- e a tentativa não conta. O e-mail conta a senha errada depois de conferi-la;
-- o IP conta a conferência antes e a devolve no login certo, para o limite de
-- 30 do IP valer mesmo com as tentativas chegando juntas (#551). Depois de 15
-- minutos a contagem recomeça.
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

-- Diz se o e-mail está bloqueado por tentativas erradas. Lido antes da senha,
-- com a linha do e-mail travada, para um login bloqueado ser recusado mesmo com
-- a senha certa. O bloqueio do IP é o RegisterLoginAttempt que recusa: ele não
-- devolve linha com o IP bloqueado (#551).
-- name: LoginLocked :one
select exists (
    select 1 from login_attempts
    where scope = @scope and subject = @subject and locked_until > now()
) as locked;

-- name: DeleteLoginAttempts :exec
delete from login_attempts
where scope = @scope and subject = @subject;

-- Devolve a conferência de um login certo. Só a própria, para quem tem uma
-- conta não zerar a contagem do IP entre uma tentativa errada e outra.
-- name: RefundLoginAttempt :exec
update login_attempts
set failures = failures - 1,
    locked_until = case when failures - 1 < @max_failures::integer then null else locked_until end
where scope = @scope and subject = @subject and failures > 0;

-- Tira a linha da contagem depois que a conferência devolvida a zerou.
-- name: DeleteEmptyLoginAttempt :exec
delete from login_attempts
where scope = @scope and subject = @subject and failures <= 0;

-- name: DeleteStaleLoginAttempts :exec
delete from login_attempts
where last_failure_at <= now() - interval '15 minutes'
    and (locked_until is null or locked_until <= now());
