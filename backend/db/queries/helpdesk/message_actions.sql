-- name: GetMessageActionByClientRequestID :one
select * from message_actions
where client_request_id = @client_request_id;

-- name: GetMessageActionForUpdate :one
select * from message_actions
where id = @id
for update;

-- name: CreateMessageAction :one
insert into message_actions (client_request_id, message_id, ticket_id, sector_id, author_id, kind, body, status, created_at, finished_at)
values (
    @client_request_id, @message_id, @ticket_id, @sector_id, @author_id, @kind, @body, @status, @created_at,
    case when @status::message_action_status = 'pending' then null else now() end
)
on conflict (client_request_id) do nothing
returning *;

-- name: MessageActionInFlight :one
select exists (
    select 1 from message_actions where message_id = @message_id and status = 'pending'
);

-- name: FinishMessageAction :one
update message_actions
set status = @status, failure_reason = @failure_reason, external_event_id = @external_event_id, finished_at = now()
where id = @id and status = 'pending'
returning *;

-- name: AcceptUncertainMessageAction :one
update message_actions
set status = 'accepted', failure_reason = null, external_event_id = @external_event_id, finished_at = now()
where id = @id and status in ('pending', 'uncertain')
returning *;

-- name: FindEchoedMessageAction :one
select * from message_actions
where message_id = @message_id and kind = @kind
  and body is not distinct from sqlc.narg(body)::text
  and status in ('pending', 'uncertain')
order by created_at desc, id desc
limit 1;

-- name: UncertainPendingMessageActions :execrows
update message_actions
set status = 'uncertain', failure_reason = @failure_reason, finished_at = now()
where status = 'pending';

-- name: GetOriginalMessageBody :one
select coalesce(
    (select c.body from message_changes c where c.message_id = m.id and c.kind = 'original'),
    m.body
)::text as body
from messages m
where m.id = @id;
