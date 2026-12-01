-- name: CreateAuditLog :exec
insert into audit_logs (ticket_id, entity_type, entity_id, action, actor_id, reason, changes)
values (@ticket_id, @entity_type, @entity_id, @action, @actor_id, @reason, @changes);

-- name: ListAuditLogsByEntity :many
select * from audit_logs
where entity_type = @entity_type and entity_id = @entity_id
-- created_at is the start of the transaction: a writer that waited for a lock
-- gets an earlier time than the one it waited for. The id follows the order
-- the rows were written.
order by id;
