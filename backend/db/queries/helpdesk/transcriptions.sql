-- name: GetMessageTranscription :one
select * from message_transcriptions
where message_id = @message_id;

-- name: StartMessageTranscription :one
insert into message_transcriptions (message_id, status, requested_by_id, requested_at)
values (@message_id, 'pending', @requested_by_id, now())
on conflict (message_id) do update
set status = 'pending', text = null, failure_reason = null,
    requested_by_id = excluded.requested_by_id, requested_at = now(), finished_at = null
where message_transcriptions.status = 'failed'
returning *;

-- name: ClaimPendingTranscription :one
update message_transcriptions t
set status = 'processing'
where t.message_id = (
    select message_id from message_transcriptions
    where status = 'pending'
    order by requested_at, message_id
    limit 1
)
and t.status = 'pending'
returning t.*;

-- name: FinishMessageTranscription :one
update message_transcriptions
set status = @status, text = @text, failure_reason = @failure_reason, finished_at = now()
where message_id = @message_id and status = 'processing'
returning *;

-- name: RequeueMessageTranscription :one
update message_transcriptions
set status = 'pending'
where message_id = @message_id and status = 'processing'
returning *;

-- name: ResumeProcessingTranscriptions :execrows
update message_transcriptions
set status = 'pending'
where status = 'processing';
