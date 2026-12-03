-- name: GetLegacyLaunchSettings :one
select * from legacy_launch_settings
where id = 1;

-- name: UpdateLegacyLaunchSettings :one
-- Grava a configuração do automático: a chave, quando informada, e, com resume,
-- a pausa e a contagem. Sem resume, a pausa fica como está; sem a chave, ela
-- fica como está. É uma gravação só, para dois administradores não perderem a
-- mudança um do outro.
update legacy_launch_settings
set automatic_enabled = coalesce(sqlc.narg('automatic_enabled')::boolean, automatic_enabled),
    consecutive_failures = case when sqlc.arg('resume')::boolean then 0 else consecutive_failures end,
    paused_at = case when sqlc.arg('resume')::boolean then null else paused_at end,
    paused_reason = case when sqlc.arg('resume')::boolean then null else paused_reason end,
    updated_at = now()
where id = 1
returning *;

-- name: ResetLegacyLaunchPause :one
-- Zera a pausa e o contador de falhas seguidas, sem ligar nem desligar o
-- automático.
update legacy_launch_settings
set paused_at = null,
    paused_reason = null,
    consecutive_failures = 0,
    updated_at = now()
where id = 1
returning *;

-- name: ResetLegacyLaunchConsecutiveFailures :exec
-- O lançamento deu certo: zera as falhas seguidas, sem mexer na pausa nem na
-- chave do automático.
update legacy_launch_settings
set consecutive_failures = 0,
    updated_at = now()
where id = 1;
