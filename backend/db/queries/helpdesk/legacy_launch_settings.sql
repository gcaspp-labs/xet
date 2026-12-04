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

-- name: ResetLegacyLaunchConsecutiveFailures :exec
-- O lançamento deu certo: zera as falhas seguidas, sem mexer na pausa nem na
-- chave do automático.
update legacy_launch_settings
set consecutive_failures = 0,
    updated_at = now()
where id = 1;

-- name: LockLegacyLaunchSettings :one
-- A configuração travada até o fim da transação, para contar a falha seguida e
-- decidir a pausa sem dois resultados do robô se atropelarem.
select * from legacy_launch_settings
where id = 1
for update;

-- name: RecordLegacyLaunchFailure :one
-- Soma uma falha seguida e, quando for o caso, liga a pausa com o motivo em
-- português. A pausa já ligada mantém o motivo e a data da primeira falha que a
-- causou: só o Retomar lançamentos a limpa (#422). O erro que não conta (campo
-- recusado e de-para) nem chama esta consulta.
update legacy_launch_settings
set consecutive_failures = consecutive_failures + 1,
    paused_at = case when sqlc.arg('pause')::boolean then now() else paused_at end,
    paused_reason = case when sqlc.arg('pause')::boolean then sqlc.narg('paused_reason') else paused_reason end,
    updated_at = now()
where id = 1
returning *;
