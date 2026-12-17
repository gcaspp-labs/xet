-- name: EnqueueLegacyLaunch :execrows
insert into legacy_launches (ticket_id, next_attempt_at)
select t.id, now()
from tickets t
where t.id = @ticket_id
  and t.status = 'closed'
  and t.closure_type = 'resolved'
on conflict (ticket_id) do nothing;

-- name: GetLegacyLaunchTicket :one
select t.id, t.protocol, t.ended_at, t.subject, t.resolution,
       c.name as contact_name,
       o.name as organization_name, o.legacy_code,
       s.name as sector_name, s.legacy_sector,
       u.name as closed_by_name, u.legacy_user,
       cl.name as classification_name, cl.legacy_classification
from tickets t
join contacts c on c.id = t.contact_id
join organizations o on o.id = t.organization_id
join sectors s on s.id = t.sector_id
join users u on u.id = t.closed_by_id
left join classifications cl on cl.id = t.classification_id
where t.id = @ticket_id;

-- name: ClaimLegacyLaunch :one
with candidate as (
    select l.ticket_id,
           l.claimed_at is not null and l.claimed_at < now() - sqlc.arg('stale_after')::interval as stale_claim
    from legacy_launches l
    where (l.status = 'pending'
           or (l.status = 'failed' and l.error_kind in ('unavailable', 'unknown_result')
               and l.attempts < 5))
      and (
          (l.next_attempt_at is not null and l.next_attempt_at <= now())
          or (l.claimed_at is not null and l.claimed_at < now() - sqlc.arg('stale_after')::interval)
      )
    order by coalesce(l.next_attempt_at, l.claimed_at + sqlc.arg('stale_after')::interval), l.ticket_id
    limit 1
    for update skip locked
)
update legacy_launches l
set claimed_at = now(),
    claim_id = gen_random_uuid(),
    attempts = l.attempts + 1,
    next_attempt_at = null
from candidate c
where l.ticket_id = c.ticket_id
returning l.*, c.stale_claim;

-- name: ReleaseStaleLegacyLaunchClaim :execrows
update legacy_launches
set status = 'failed',
    error_kind = 'unknown_result',
    error_reason = 'O robô não respondeu; a próxima tentativa procura o lançamento antes de lançar.',
    claimed_at = null,
    claim_id = null,
    next_attempt_at = case when attempts >= 5 then null else now() end
where claimed_at is not null
  and claimed_at < now() - sqlc.arg('stale_after')::interval;

-- name: RecordLegacyLaunchLaunched :one
update legacy_launches
set status = 'launched',
    legacy_number = @legacy_number,
    launched_at = @launched_at,
    error_kind = null,
    error_reason = null,
    claimed_at = null,
    claim_id = null,
    next_attempt_at = null
where ticket_id = @ticket_id
  and claim_id = @claim_id
returning *;

-- name: RecordLegacyLaunchFailed :one
update legacy_launches
set status = 'failed',
    error_kind = @error_kind,
    error_reason = @error_reason,
    claimed_at = null,
    claim_id = null,
    next_attempt_at = sqlc.narg('next_attempt_at')
where ticket_id = @ticket_id
  and claim_id = @claim_id
returning *;

-- name: RetryLegacyLaunch :execrows
update legacy_launches
set status = 'pending',
    error_kind = null,
    error_reason = null,
    attempts = 0,
    claimed_at = null,
    claim_id = null,
    next_attempt_at = now()
where ticket_id = @ticket_id
  and status = 'failed'
  and claimed_at is null;

-- name: InsertLegacyLaunchManual :execrows
insert into legacy_launches (ticket_id, status, legacy_number, marked_by_id, marked_at)
values (@ticket_id, 'manual', sqlc.narg('legacy_number'), @marked_by_id, now())
on conflict (ticket_id) do nothing;

-- name: MarkLegacyLaunchManual :one
update legacy_launches
set status = 'manual',
    legacy_number = sqlc.narg('legacy_number'),
    marked_by_id = @marked_by_id,
    marked_at = now(),
    error_kind = null,
    error_reason = null,
    attempts = 0,
    next_attempt_at = null
where ticket_id = @ticket_id
  and status = 'failed'
  and claimed_at is null
returning *;

-- name: DeleteLegacyLaunchManual :execrows
delete from legacy_launches
where ticket_id = @ticket_id
  and status = 'manual';

-- name: GetLegacyLaunch :one
select * from legacy_launches
where ticket_id = @ticket_id;

-- name: GetLegacyLaunchForUpdate :one
select * from legacy_launches
where ticket_id = @ticket_id
for update;

-- name: DeleteUnlaunchedLegacyLaunch :execrows
delete from legacy_launches
where ticket_id = @ticket_id
  and status <> 'launched'
  and claimed_at is null;

-- name: GetLegacyLaunchByClaimID :one
select * from legacy_launches
where claim_id = @claim_id;

-- name: CountLegacyLaunchesByStatus :many
select status, count(*)::bigint as total
from legacy_launches
group by status
order by status;

-- name: ListFailedLegacyLaunches :many
select l.*, t.protocol, c.name as contact_name, cb.name as closed_by_name,
       o.name as organization_name
from legacy_launches l
join tickets t on t.id = l.ticket_id
join contacts c on c.id = t.contact_id
join users cb on cb.id = t.closed_by_id
left join organizations o on o.id = t.organization_id
where l.status = 'failed'
  and (sqlc.narg('closed_by_id')::bigint is null or t.closed_by_id = sqlc.narg('closed_by_id'))
  and (sqlc.narg('sector_id')::bigint is null or t.sector_id = sqlc.narg('sector_id'))
order by l.ticket_id desc;

-- name: ListLaunchableTicketsSince :many
select t.id, t.protocol, t.closed_at
from tickets t
left join legacy_launches l on l.ticket_id = t.id
where t.status = 'closed'
  and t.closure_type = 'resolved'
  and t.closed_at >= @since
  and l.ticket_id is null
order by t.closed_at, t.id;

-- name: CountLaunchableTicketsSince :one
select count(*)::bigint
from tickets t
left join legacy_launches l on l.ticket_id = t.id
where t.status = 'closed'
  and t.closure_type = 'resolved'
  and t.closed_at >= @since
  and l.ticket_id is null
  and (sqlc.narg('closed_by_id')::bigint is null or t.closed_by_id = sqlc.narg('closed_by_id'))
  and (sqlc.narg('sector_id')::bigint is null or t.sector_id = sqlc.narg('sector_id'));

-- name: EnqueueLegacyLaunchBatch :execrows
insert into legacy_launches (ticket_id, next_attempt_at)
select t.id, now()
from tickets t
left join legacy_launches l on l.ticket_id = t.id
where t.status = 'closed'
  and t.closure_type = 'resolved'
  and t.closed_at >= @since
  and l.ticket_id is null
  and (sqlc.narg('closed_by_id')::bigint is null or t.closed_by_id = sqlc.narg('closed_by_id'))
  and (sqlc.narg('sector_id')::bigint is null or t.sector_id = sqlc.narg('sector_id'))
on conflict (ticket_id) do nothing;

-- name: CountLegacyLaunchesOverview :one
select
    count(*) filter (where l.status in ('launched', 'manual'))::bigint as launched,
    count(*) filter (where l.status = 'failed'
        and not (l.error_kind in ('unavailable', 'unknown_result')
                 and l.attempts < sqlc.arg('max_attempts')::int))::bigint as failed,
    count(*) filter (where l.status = 'pending')::bigint as pending,
    count(*) filter (where l.status = 'failed'
        and l.error_kind in ('unavailable', 'unknown_result')
        and l.attempts < sqlc.arg('max_attempts')::int)::bigint as waiting_retry
from legacy_launches l
join tickets t on t.id = l.ticket_id
where (sqlc.narg('closed_by_id')::bigint is null or t.closed_by_id = sqlc.narg('closed_by_id'))
  and (sqlc.narg('sector_id')::bigint is null or t.sector_id = sqlc.narg('sector_id'));

-- name: CountFailedLegacyLaunchesForCloser :one
select count(*)::bigint
from legacy_launches l
join tickets t on t.id = l.ticket_id
where l.status = 'failed'
  and t.closed_by_id = @closed_by_id
  and not (l.error_kind in ('unavailable', 'unknown_result')
           and l.attempts < sqlc.arg('max_attempts')::int);

-- name: ListLegacyLaunchFilterUsers :many
select u.id, u.name, u.active
from users u
where (sqlc.narg('sector_id')::bigint is null or u.sector_id = sqlc.narg('sector_id'))
order by lower(immutable_unaccent(u.name)), u.id;

-- name: GetLegacyLaunchFilterUser :one
select u.id, u.sector_id
from users u
where u.id = @id;
