-- name: DashboardCurrent :one
select
    count(*) filter (where t.status = 'queued') as queued,
    count(*) filter (where t.status = 'in_progress'
        and (sqlc.narg(assignee_id)::bigint is null or t.assignee_id = sqlc.narg(assignee_id))) as in_progress
from tickets t
where t.status in ('queued', 'in_progress')
  and (sqlc.narg(sector_id)::bigint is null or t.sector_id = sqlc.narg(sector_id))
  and (sqlc.narg(organization_id)::bigint is null or t.organization_id = sqlc.narg(organization_id));

-- name: DashboardArrivals :one
select
    count(*) filter (where a.came_in) as received,
    count(*) filter (where not a.came_in
        and (sqlc.narg(assignee_id)::bigint is null or a.started_by = sqlc.narg(assignee_id))) as started
from (
    select
        t.created_by_id,
        coalesce(t.created_by_id, ticket_first_assignment(t.id)) as started_by,
        t.previous_ticket_id is not null or (t.created_by_id is null
            and coalesce(
                (select m.origin from messages m where m.ticket_id = t.id order by m.id limit 1),
                (select m.origin
                 from audit_logs a
                 cross join lateral jsonb_array_elements_text(a.changes -> 'message_ids' -> 'to') as mid(id)
                 join messages m on m.id = mid.id::bigint
                 where a.ticket_id = t.id and a.action = 'ticket_merged'
                 order by m.id
                 limit 1)
            ) is distinct from 'phone') as came_in
    from tickets t
    where t.arrived_at >= @period_start::timestamptz and t.arrived_at < @period_end::timestamptz
      and t.channel <> 'phone'
      and (sqlc.narg(sector_id)::bigint is null or t.sector_id = sqlc.narg(sector_id))
      and (sqlc.narg(organization_id)::bigint is null or t.organization_id = sqlc.narg(organization_id))
) a;

-- name: DashboardWait :one
select
    count(*) as waited,
    coalesce(sum(greatest(extract(epoch from t.assigned_at - t.arrived_at), 0)), 0)::float8 as wait_seconds
from tickets t
where t.assigned_at >= @period_start::timestamptz and t.assigned_at < @period_end::timestamptz
  and t.channel <> 'phone'
  and (t.previous_ticket_id is not null or (t.created_by_id is null
      and coalesce(
          (select m.origin from messages m where m.ticket_id = t.id order by m.id limit 1),
          (select m.origin
           from audit_logs a
           cross join lateral jsonb_array_elements_text(a.changes -> 'message_ids' -> 'to') as mid(id)
           join messages m on m.id = mid.id::bigint
           where a.ticket_id = t.id and a.action = 'ticket_merged'
           order by m.id
           limit 1)
      ) is distinct from 'phone'))
  and (sqlc.narg(sector_id)::bigint is null or t.sector_id = sqlc.narg(sector_id))
  and (sqlc.narg(organization_id)::bigint is null or t.organization_id = sqlc.narg(organization_id));

-- name: DashboardClosures :one
select
    count(*) filter (where c.closure_type = 'resolved') as resolved,
    count(*) filter (where c.closure_type = 'transferred') as transferred,
    count(*) filter (where c.closure_type = 'cancelled') as cancelled,
    count(*) filter (where c.closure_type not in ('cancelled', 'merged')
        and c.ended_at >= c.handling_start) as handled,
    coalesce(sum(greatest(extract(epoch from c.ended_at - c.handling_start) - c.pending_seconds, 0))
        filter (where c.closure_type not in ('cancelled', 'merged')
            and c.ended_at >= c.handling_start), 0)::float8 as handling_seconds
from (
    select t.closure_type, t.ended_at,
        ticket_handling_start(t.channel, t.started_at, t.assigned_at) as handling_start,
        ticket_pending_seconds(t.id) as pending_seconds
    from tickets t
    where t.status = 'closed' and t.closed_at >= @period_start::timestamptz and t.closed_at < @period_end::timestamptz
      and (sqlc.narg(sector_id)::bigint is null or t.sector_id = sqlc.narg(sector_id))
      and (sqlc.narg(assignee_id)::bigint is null or t.assignee_id = sqlc.narg(assignee_id))
      and (sqlc.narg(organization_id)::bigint is null or t.organization_id = sqlc.narg(organization_id))
      and (sqlc.narg(channel)::ticket_channel is null or t.channel = sqlc.narg(channel))
      and (sqlc.narg(module_id)::bigint is null
          or exists (select 1 from ticket_modules tm where tm.ticket_id = t.id and tm.module_id = sqlc.narg(module_id)))
) c;

-- name: DashboardByAssignee :many
select
    r.sector_id, s.name as sector_name, r.user_id::bigint as user_id, u.name as user_name,
    sum(r.in_progress)::bigint as in_progress,
    sum(r.started)::bigint as started,
    sum(r.resolved)::bigint as resolved,
    sum(r.transferred)::bigint as transferred,
    sum(r.cancelled)::bigint as cancelled,
    sum(r.handled)::bigint as handled,
    sum(r.handling_seconds)::float8 as handling_seconds
from (
    select t.sector_id, t.assignee_id as user_id,
        1 as in_progress, 0 as started, 0 as resolved, 0 as transferred, 0 as cancelled, 0 as handled, 0::float8 as handling_seconds
    from tickets t
    where t.status = 'in_progress' and sqlc.narg(module_id)::bigint is null
      and sqlc.narg(channel)::ticket_channel is null
      and (sqlc.narg(sector_id)::bigint is null or t.sector_id = sqlc.narg(sector_id))
      and (sqlc.narg(assignee_id)::bigint is null or t.assignee_id = sqlc.narg(assignee_id))
      and (sqlc.narg(organization_id)::bigint is null or t.organization_id = sqlc.narg(organization_id))
    union all
    select t.sector_id, coalesce(t.created_by_id, first_assignment.user_id),
        0, 1, 0, 0, 0, 0, 0::float8
    from tickets t
    cross join lateral (
        select ticket_first_assignment(t.id) as user_id
    ) first_assignment
    where t.channel <> 'phone'
      and coalesce(t.created_by_id, first_assignment.user_id) is not null
      and (t.created_by_id is not null or (t.previous_ticket_id is null and coalesce(
          (select m.origin from messages m where m.ticket_id = t.id order by m.id limit 1),
          (select m.origin
           from audit_logs a
           cross join lateral jsonb_array_elements_text(a.changes -> 'message_ids' -> 'to') as mid(id)
           join messages m on m.id = mid.id::bigint
           where a.ticket_id = t.id and a.action = 'ticket_merged'
           order by m.id
           limit 1)) = 'phone'))
      and sqlc.narg(module_id)::bigint is null and sqlc.narg(channel)::ticket_channel is null
      and t.arrived_at >= @period_start::timestamptz and t.arrived_at < @period_end::timestamptz
      and (sqlc.narg(sector_id)::bigint is null or t.sector_id = sqlc.narg(sector_id))
      and (sqlc.narg(assignee_id)::bigint is null
          or coalesce(t.created_by_id, first_assignment.user_id) = sqlc.narg(assignee_id))
      and (sqlc.narg(organization_id)::bigint is null or t.organization_id = sqlc.narg(organization_id))
    union all
    select c.sector_id, c.assignee_id,
        0, 0,
        (c.closure_type = 'resolved')::int,
        (c.closure_type = 'transferred')::int,
        (c.closure_type = 'cancelled')::int,
        case when c.closure_type <> 'cancelled' and c.ended_at >= c.handling_start then 1 else 0 end,
        case when c.closure_type <> 'cancelled' and c.ended_at >= c.handling_start
            then greatest(extract(epoch from c.ended_at - c.handling_start) - c.pending_seconds, 0)::float8
            else 0::float8 end
    from (
        select t.sector_id, t.assignee_id, t.closure_type, t.ended_at,
            ticket_handling_start(t.channel, t.started_at, t.assigned_at) as handling_start,
            ticket_pending_seconds(t.id) as pending_seconds
        from tickets t
        where t.status = 'closed' and t.closed_at >= @period_start::timestamptz and t.closed_at < @period_end::timestamptz
          and t.closure_type <> 'merged'
          and (sqlc.narg(sector_id)::bigint is null or t.sector_id = sqlc.narg(sector_id))
          and (sqlc.narg(assignee_id)::bigint is null or t.assignee_id = sqlc.narg(assignee_id))
          and (sqlc.narg(organization_id)::bigint is null or t.organization_id = sqlc.narg(organization_id))
          and (sqlc.narg(channel)::ticket_channel is null or t.channel = sqlc.narg(channel))
          and (sqlc.narg(module_id)::bigint is null or (t.closure_type <> 'cancelled'
              and exists (select 1 from ticket_modules tm where tm.ticket_id = t.id and tm.module_id = sqlc.narg(module_id))))
    ) c
) r
join sectors s on s.id = r.sector_id
join users u on u.id = r.user_id
group by r.sector_id, s.name, r.user_id, u.name
order by lower(u.name), r.user_id, lower(s.name), r.sector_id;

-- name: ListDashboardAssignees :many
select u.id, u.name, u.active
from users u
where u.sector_id = @sector_id::bigint
   or u.id in (select t.assignee_id from tickets t where t.sector_id = @sector_id and t.assignee_id is not null)
   or u.id in (select t.created_by_id from tickets t where t.sector_id = @sector_id and t.created_by_id is not null)
   or u.id in (
       select (a.changes -> 'assignee_id' ->> 'to')::bigint
       from audit_logs a
       join tickets t on t.id = a.ticket_id
       where t.sector_id = @sector_id and a.changes -> 'assignee_id' ->> 'to' is not null)
order by lower(u.name), u.id;

-- name: DashboardModuleInSector :one
select exists (select 1 from modules m where m.id = @id and m.sector_id = @sector_id);

-- name: CountDashboardPendingTickets :one
select count(*)
from tickets t
where t.status = 'pending'
  and (sqlc.narg(sector_id)::bigint is null or t.sector_id = sqlc.narg(sector_id));

-- name: ListDashboardPendingTickets :many
select
    t.id, t.protocol, t.pending_reason, t.pending_at,
    t.contact_id, c.name as contact_name,
    t.sector_id, s.name as sector_name
from tickets t
join contacts c on c.id = t.contact_id
join sectors s on s.id = t.sector_id
where t.status = 'pending'
  and (sqlc.narg(sector_id)::bigint is null or t.sector_id = sqlc.narg(sector_id))
order by t.pending_at, t.id
limit 10;

-- name: DashboardVolumeArrivals :many
select
    (date_trunc(sqlc.arg(unit)::text, a.arrived_at at time zone sqlc.arg(zone)::text)
        at time zone sqlc.arg(zone)::text)::timestamptz as bucket,
    count(*) filter (where a.came_in)::bigint as arrived,
    count(*) filter (where not a.came_in)::bigint as started
from (
    select
        t.arrived_at,
        t.previous_ticket_id is not null or (t.created_by_id is null
            and coalesce(
                (select m.origin from messages m where m.ticket_id = t.id order by m.id limit 1),
                (select m.origin
                 from audit_logs a
                 cross join lateral jsonb_array_elements_text(a.changes -> 'message_ids' -> 'to') as mid(id)
                 join messages m on m.id = mid.id::bigint
                 where a.ticket_id = t.id and a.action = 'ticket_merged'
                 order by m.id
                 limit 1)
            ) is distinct from 'phone') as came_in
    from tickets t
    where t.arrived_at >= @period_start::timestamptz and t.arrived_at < @period_end::timestamptz
      and t.channel <> 'phone'
      and (sqlc.narg(sector_id)::bigint is null or t.sector_id = sqlc.narg(sector_id))
      and (sqlc.narg(organization_id)::bigint is null or t.organization_id = sqlc.narg(organization_id))
) a
group by bucket
order by bucket;

-- name: DashboardVolumeClosures :many
select
    (date_trunc(sqlc.arg(unit)::text, t.closed_at at time zone sqlc.arg(zone)::text)
        at time zone sqlc.arg(zone)::text)::timestamptz as bucket,
    count(*) filter (where t.closure_type = 'resolved')::bigint as resolved,
    count(*) filter (where t.closure_type = 'transferred')::bigint as transferred,
    count(*) filter (where t.closure_type = 'cancelled')::bigint as cancelled
from tickets t
where t.status = 'closed' and t.closed_at >= @period_start::timestamptz and t.closed_at < @period_end::timestamptz
  and (sqlc.narg(sector_id)::bigint is null or t.sector_id = sqlc.narg(sector_id))
  and (sqlc.narg(organization_id)::bigint is null or t.organization_id = sqlc.narg(organization_id))
group by bucket
order by bucket;

-- name: DashboardUnfinished :one
select count(*)::bigint as unfinished
from tickets t
where t.arrived_at >= @period_start::timestamptz and t.arrived_at < @period_end::timestamptz
  and t.status in ('queued', 'in_progress', 'pending')
  and (sqlc.narg(sector_id)::bigint is null or t.sector_id = sqlc.narg(sector_id))
  and (sqlc.narg(organization_id)::bigint is null or t.organization_id = sqlc.narg(organization_id));
