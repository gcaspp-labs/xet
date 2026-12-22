-- name: NextProtocolNumber :one
insert into protocol_counters (year, last_value)
values (@year, 1)
on conflict (year) do update set last_value = protocol_counters.last_value + 1
returning last_value;

-- name: GetOpenTicketForUpdate :one
select id, protocol, sector_id, contact_id, organization_id, assignee_id, status, previous_ticket_id, created_by_id, arrived_at, assigned_at, started_at, ended_at, closed_at, closed_by_id, closure_type, subject, resolution, created_at, updated_at, transfer_reason, channel, client_request_id, pending_reason, pending_by_id, pending_at, merged_into_ticket_id, assignee_read_at, classification_id from tickets
where sector_id = @sector_id and contact_id = @contact_id and status in ('queued', 'in_progress')
for update;

-- name: CreateQueuedTicket :one
insert into tickets (protocol, sector_id, contact_id, organization_id, status, arrived_at, started_at)
values (@protocol, @sector_id, @contact_id, @organization_id, 'queued', @arrived_at, @arrived_at)
on conflict (sector_id, contact_id) where status in ('queued', 'in_progress') do nothing
returning id, protocol, sector_id, contact_id, organization_id, assignee_id, status, previous_ticket_id, created_by_id, arrived_at, assigned_at, started_at, ended_at, closed_at, closed_by_id, closure_type, subject, resolution, created_at, updated_at, transfer_reason, channel, client_request_id, pending_reason, pending_by_id, pending_at, merged_into_ticket_id, assignee_read_at, classification_id;

-- name: GetTicket :one
select id, protocol, sector_id, contact_id, organization_id, assignee_id, status, previous_ticket_id, created_by_id, arrived_at, assigned_at, started_at, ended_at, closed_at, closed_by_id, closure_type, subject, resolution, created_at, updated_at, transfer_reason, channel, client_request_id, pending_reason, pending_by_id, pending_at, merged_into_ticket_id, assignee_read_at, classification_id from tickets
where id = @id;

-- name: AssignTicket :one
update tickets
set assignee_id = @assignee_id, status = 'in_progress', assigned_at = coalesce(assigned_at, now()), assignee_read_at = clock_timestamp()
where id = @id and status = 'queued'
returning id, protocol, sector_id, contact_id, organization_id, assignee_id, status, previous_ticket_id, created_by_id, arrived_at, assigned_at, started_at, ended_at, closed_at, closed_by_id, closure_type, subject, resolution, created_at, updated_at, transfer_reason, channel, client_request_id, pending_reason, pending_by_id, pending_at, merged_into_ticket_id, assignee_read_at, classification_id;

-- name: ListOpenTickets :many
select
    t.id, t.protocol, t.status, t.arrived_at, t.assigned_at,
    t.sector_id, s.name as sector_name,
    t.contact_id, c.name as contact_name, c.phone as contact_phone, c.registered as contact_registered,
    c.photo_external_id as contact_photo_external_id,
    o.name as organization_name, m.name as municipality_name,
    t.assignee_id, u.name as assignee_name, t.assignee_read_at,
    (select count(*)::integer from messages m
     where m.ticket_id = t.id and m.direction = 'inbound' and m.origin = 'customer'
       and t.status = 'in_progress' and t.assignee_read_at is not null
       and m.created_at > t.assignee_read_at) as unread_count
from tickets t
join contacts c on c.id = t.contact_id
join sectors s on s.id = t.sector_id
left join organizations o on o.id = t.organization_id
left join municipalities m on m.id = o.municipality_id
left join users u on u.id = t.assignee_id
where (sqlc.narg(sector_id)::bigint is null or t.sector_id = sqlc.narg(sector_id))
  and t.status in ('queued', 'in_progress')
order by lower(s.name), t.arrived_at, t.id;

-- name: ListDashboardTickets :many
select t.id, t.protocol, t.status, t.arrived_at,
    coalesce((select a.created_at from audit_logs a
              where a.ticket_id = t.id and a.action in ('ticket_assigned', 'ticket_started')
              order by a.id desc limit 1), t.assigned_at) as assigned_at,
    t.contact_id, c.name as contact_name, c.phone as contact_phone, c.registered as contact_registered,
    c.photo_external_id as contact_photo_external_id,
    o.name as organization_name, m.name as municipality_name,
    t.assignee_id, u.name as assignee_name, s.id as sector_id, s.name as sector_name
from tickets t
join contacts c on c.id = t.contact_id
join sectors s on s.id = t.sector_id
left join organizations o on o.id = t.organization_id
left join municipalities m on m.id = o.municipality_id
left join users u on u.id = t.assignee_id
where t.status in ('queued', 'in_progress')
  and (coalesce(cardinality(sqlc.narg(sector_ids)::bigint[]), 0) = 0 or t.sector_id = any(sqlc.narg(sector_ids)::bigint[]))
  and (coalesce(cardinality(sqlc.narg(organization_ids)::bigint[]), 0) = 0 or t.organization_id = any(sqlc.narg(organization_ids)::bigint[]))
  and (t.status = 'queued' or coalesce(cardinality(sqlc.narg(assignee_ids)::bigint[]), 0) = 0 or t.assignee_id = any(sqlc.narg(assignee_ids)::bigint[]))
order by t.arrived_at, t.id;

-- name: ListSectorWorkload :many
select u.id, u.name, u.role, u.active, count(t.id)::integer as active_tickets
from users u
left join tickets t on t.assignee_id = u.id and t.sector_id = @sector_id and t.status = 'in_progress'
where (u.sector_id = @sector_id and u.active) or t.id is not null
group by u.id
order by lower(u.name), u.id;

-- name: CountInProgressTicketsOfAssignee :one
select count(*)::integer from tickets
where assignee_id = @assignee_id and status = 'in_progress';

-- name: GetTicketForUpdate :one
select id, protocol, sector_id, contact_id, organization_id, assignee_id, status, previous_ticket_id, created_by_id, arrived_at, assigned_at, started_at, ended_at, closed_at, closed_by_id, closure_type, subject, resolution, created_at, updated_at, transfer_reason, channel, client_request_id, pending_reason, pending_by_id, pending_at, merged_into_ticket_id, assignee_read_at, classification_id from tickets
where id = @id
for update;

-- name: GetTicketDetail :one
select
    t.id, t.protocol, t.status, t.sector_id, s.name as sector_name,
    t.arrived_at, t.assigned_at, t.started_at, t.ended_at, t.closed_at, t.subject, t.resolution,
    t.contact_id, c.name as contact_name, c.phone as contact_phone, c.registered as contact_registered,
    c.photo_external_id as contact_photo_external_id,
    t.organization_id, o.name as organization_name, o.municipality_id, m.name as municipality_name,
    t.assignee_id, u.name as assignee_name,
    t.closed_by_id, cb.name as closed_by_name, t.closure_type, t.channel,
    p.id as previous_id, p.protocol as previous_protocol, ps.name as previous_sector_name,
    p.subject as previous_subject, p.resolution as previous_resolution, pb.name as previous_closed_by_name,
    p.transfer_reason as previous_transfer_reason,
    n.id as next_id, n.protocol as next_protocol, ns.name as next_sector_name,
    t.transfer_reason as next_transfer_reason,
    t.pending_reason, t.pending_at, t.pending_by_id, pu.name as pending_by_name,
    t.merged_into_ticket_id as merged_into_id, mt.protocol as merged_into_protocol, mt.status as merged_into_status,
    l.status as legacy_launch_status, l.legacy_number, l.launched_at, l.error_reason,
    l.marked_by_id as legacy_marked_by_id, l.marked_at as legacy_marked_at, mb.name as legacy_marked_by_name,
    t.classification_id, cl.name as classification_name, cl.active as classification_active
from tickets t
join sectors s on s.id = t.sector_id
join contacts c on c.id = t.contact_id
left join organizations o on o.id = t.organization_id
left join municipalities m on m.id = o.municipality_id
left join users u on u.id = t.assignee_id
left join users cb on cb.id = t.closed_by_id
left join tickets p on p.id = t.previous_ticket_id
left join sectors ps on ps.id = p.sector_id
left join users pb on pb.id = p.closed_by_id
left join tickets n on n.previous_ticket_id = t.id
left join sectors ns on ns.id = n.sector_id
left join users pu on pu.id = t.pending_by_id
left join tickets mt on mt.id = t.merged_into_ticket_id
left join legacy_launches l on l.ticket_id = t.id
left join users mb on mb.id = l.marked_by_id
left join classifications cl on cl.id = t.classification_id
where t.id = @id;

-- name: CountContactTickets :one
select count(*) from tickets t
cross join lateral (select lower(unaccent(sqlc.narg(search)::text)) as term) q
where t.contact_id = @contact_id
  and (sqlc.narg(sector_id)::bigint is null or t.sector_id = sqlc.narg(sector_id))
  and (not sqlc.arg(resolved_only)::boolean
      or (t.status = 'closed' and t.closure_type = 'resolved'
          and (sqlc.narg(exclude_ticket_id)::bigint is null or t.id <> sqlc.narg(exclude_ticket_id)::bigint)))
  and (q.term is null
      or strpos(lower(unaccent(coalesce(t.subject, ''))), q.term) > 0
      or strpos(lower(unaccent(coalesce(t.resolution, ''))), q.term) > 0
      or exists (select 1 from messages m
          where m.ticket_id = t.id and m.deleted_at is null
            and strpos(lower(unaccent(coalesce(m.body, ''))), q.term) > 0)
      or exists (select 1 from messages m
          join message_transcriptions mt on mt.message_id = m.id
          where m.ticket_id = t.id and m.deleted_at is null and mt.status = 'done'
            and strpos(lower(unaccent(coalesce(mt.text, ''))), q.term) > 0));

-- name: ListContactTickets :many
select
    t.id, t.protocol, t.status, t.closure_type, t.channel, s.name as sector_name, t.arrived_at, t.closed_at, t.subject, t.resolution,
    c.name as contact_name, o.name as organization_name, m.name as municipality_name, u.name as assignee_name,
    case
        when q.term is null then ''
        when hit.body is not null then 'message'
        when transcribed.text is not null then 'transcription'
        when strpos(lower(unaccent(coalesce(t.subject, ''))), q.term) > 0 then 'subject'
        when strpos(lower(unaccent(coalesce(t.resolution, ''))), q.term) > 0 then 'resolution'
    end::text as match_field,
    case
        when q.term is null then ''
        when hit.body is not null then hit.body
        when transcribed.text is not null then transcribed.text
        when strpos(lower(unaccent(coalesce(t.subject, ''))), q.term) > 0 then t.subject
        when strpos(lower(unaccent(coalesce(t.resolution, ''))), q.term) > 0 then t.resolution
    end::text as match_text
from tickets t
cross join lateral (select lower(unaccent(sqlc.narg(search)::text)) as term) q
join sectors s on s.id = t.sector_id
join contacts c on c.id = t.contact_id
left join organizations o on o.id = t.organization_id
left join municipalities m on m.id = o.municipality_id
left join users u on u.id = t.assignee_id
left join lateral (
    select msg.body
    from messages msg
    where q.term is not null
      and msg.ticket_id = t.id and msg.deleted_at is null and msg.body is not null
      and strpos(lower(unaccent(msg.body)), q.term) > 0
    order by msg.sent_at desc, msg.id desc
    limit 1
) hit on true
left join lateral (
    select mt.text
    from messages msg
    join message_transcriptions mt on mt.message_id = msg.id
    where q.term is not null
      and msg.ticket_id = t.id and msg.deleted_at is null and mt.status = 'done'
      and strpos(lower(unaccent(coalesce(mt.text, ''))), q.term) > 0
    order by msg.sent_at desc, msg.id desc
    limit 1
) transcribed on true
where t.contact_id = @contact_id
  and (sqlc.narg(sector_id)::bigint is null or t.sector_id = sqlc.narg(sector_id))
  and (not sqlc.arg(resolved_only)::boolean
      or (t.status = 'closed' and t.closure_type = 'resolved'
          and (sqlc.narg(exclude_ticket_id)::bigint is null or t.id <> sqlc.narg(exclude_ticket_id)::bigint)))
  and (q.term is null
      or strpos(lower(unaccent(coalesce(t.subject, ''))), q.term) > 0
      or strpos(lower(unaccent(coalesce(t.resolution, ''))), q.term) > 0
      or exists (select 1 from messages m
          where m.ticket_id = t.id and m.deleted_at is null
            and strpos(lower(unaccent(coalesce(m.body, ''))), q.term) > 0)
      or exists (select 1 from messages m
          join message_transcriptions mt on mt.message_id = m.id
          where m.ticket_id = t.id and m.deleted_at is null and mt.status = 'done'
            and strpos(lower(unaccent(coalesce(mt.text, ''))), q.term) > 0))
order by
    case when @sort::text = 'protocol' and @direction::text = 'asc' then lower(unaccent(t.protocol)) end asc nulls last,
    case when @sort::text = 'protocol' and @direction::text = 'desc' then lower(unaccent(t.protocol)) end desc nulls last,
    case when @sort::text = 'arrived' and @direction::text = 'asc' then t.arrived_at end asc nulls last,
    case when @sort::text = 'arrived' and @direction::text = 'desc' then t.arrived_at end desc nulls last,
    case when @sort::text = 'contact' and @direction::text = 'asc' then lower(unaccent(c.name)) end asc nulls last,
    case when @sort::text = 'contact' and @direction::text = 'desc' then lower(unaccent(c.name)) end desc nulls last,
    case when @sort::text = 'sector' and @direction::text = 'asc' then lower(unaccent(s.name)) end asc nulls last,
    case when @sort::text = 'sector' and @direction::text = 'desc' then lower(unaccent(s.name)) end desc nulls last,
    case when @sort::text = 'assignee' and @direction::text = 'asc' then lower(unaccent(u.name)) end asc nulls last,
    case when @sort::text = 'assignee' and @direction::text = 'desc' then lower(unaccent(u.name)) end desc nulls last,
    case when @sort::text = 'status' and @direction::text = 'asc' then case when t.closure_type = 'cancelled' then 'cancelado' when t.status = 'queued' then 'na fila' when t.status = 'in_progress' then 'em atendimento' else 'encerrado' end end asc nulls last,
    case when @sort::text = 'status' and @direction::text = 'desc' then case when t.closure_type = 'cancelled' then 'cancelado' when t.status = 'queued' then 'na fila' when t.status = 'in_progress' then 'em atendimento' else 'encerrado' end end desc nulls last,
    case when @direction::text = 'asc' then t.id end asc,
    case when @direction::text = 'desc' then t.id end desc
limit 20 offset @page_offset;

-- name: CountOrganizationTickets :one
select count(*) from tickets t
where t.organization_id = @organization_id
  and (sqlc.narg(sector_id)::bigint is null or t.sector_id = sqlc.narg(sector_id))
  and (not sqlc.arg(resolved_only)::boolean
      or (t.status = 'closed' and t.closure_type = 'resolved'
          and (sqlc.narg(exclude_ticket_id)::bigint is null or t.id <> sqlc.narg(exclude_ticket_id)::bigint)));

-- name: ListOrganizationTickets :many
select
    t.id, t.protocol, t.status, t.closure_type, t.channel, s.name as sector_name, t.arrived_at, t.closed_at, t.subject, t.resolution,
    c.name as contact_name, o.name as organization_name, m.name as municipality_name, u.name as assignee_name,
    '' as match_field, '' as match_text
from tickets t
join sectors s on s.id = t.sector_id
join contacts c on c.id = t.contact_id
left join organizations o on o.id = t.organization_id
left join municipalities m on m.id = o.municipality_id
left join users u on u.id = t.assignee_id
where t.organization_id = @organization_id
  and (sqlc.narg(sector_id)::bigint is null or t.sector_id = sqlc.narg(sector_id))
  and (not sqlc.arg(resolved_only)::boolean
      or (t.status = 'closed' and t.closure_type = 'resolved'
          and (sqlc.narg(exclude_ticket_id)::bigint is null or t.id <> sqlc.narg(exclude_ticket_id)::bigint)))
order by
    case when @sort::text = 'protocol' and @direction::text = 'asc' then lower(unaccent(t.protocol)) end asc nulls last,
    case when @sort::text = 'protocol' and @direction::text = 'desc' then lower(unaccent(t.protocol)) end desc nulls last,
    case when @sort::text = 'arrived' and @direction::text = 'asc' then t.arrived_at end asc nulls last,
    case when @sort::text = 'arrived' and @direction::text = 'desc' then t.arrived_at end desc nulls last,
    case when @sort::text = 'contact' and @direction::text = 'asc' then lower(unaccent(c.name)) end asc nulls last,
    case when @sort::text = 'contact' and @direction::text = 'desc' then lower(unaccent(c.name)) end desc nulls last,
    case when @sort::text = 'sector' and @direction::text = 'asc' then lower(unaccent(s.name)) end asc nulls last,
    case when @sort::text = 'sector' and @direction::text = 'desc' then lower(unaccent(s.name)) end desc nulls last,
    case when @sort::text = 'assignee' and @direction::text = 'asc' then lower(unaccent(u.name)) end asc nulls last,
    case when @sort::text = 'assignee' and @direction::text = 'desc' then lower(unaccent(u.name)) end desc nulls last,
    case when @sort::text = 'status' and @direction::text = 'asc' then case when t.closure_type = 'cancelled' then 'cancelado' when t.status = 'queued' then 'na fila' when t.status = 'in_progress' then 'em atendimento' else 'encerrado' end end asc nulls last,
    case when @sort::text = 'status' and @direction::text = 'desc' then case when t.closure_type = 'cancelled' then 'cancelado' when t.status = 'queued' then 'na fila' when t.status = 'in_progress' then 'em atendimento' else 'encerrado' end end desc nulls last,
    case when @direction::text = 'asc' then t.id end asc,
    case when @direction::text = 'desc' then t.id end desc
limit 20 offset @page_offset;

-- name: GetOpenTicketID :one
select id from tickets
where sector_id = @sector_id and contact_id = @contact_id and status in ('queued', 'in_progress');

-- name: CreateStartedTicket :one
insert into tickets (protocol, sector_id, contact_id, organization_id, status, assignee_id, created_by_id, arrived_at, assigned_at, started_at, assignee_read_at)
values (@protocol, @sector_id, @contact_id, @organization_id, 'in_progress', @assignee_id, @assignee_id, now(), now(), now(), clock_timestamp())
on conflict (sector_id, contact_id) where status in ('queued', 'in_progress') do nothing
returning id, protocol, sector_id, contact_id, organization_id, assignee_id, status, previous_ticket_id, created_by_id, arrived_at, assigned_at, started_at, ended_at, closed_at, closed_by_id, closure_type, subject, resolution, created_at, updated_at, transfer_reason, channel, client_request_id, pending_reason, pending_by_id, pending_at, merged_into_ticket_id, assignee_read_at, classification_id;

-- name: TransferTicket :one
update tickets
set assignee_id = @assignee_id, assignee_read_at = clock_timestamp()
where id = @id
returning id, protocol, sector_id, contact_id, organization_id, assignee_id, status, previous_ticket_id, created_by_id, arrived_at, assigned_at, started_at, ended_at, closed_at, closed_by_id, closure_type, subject, resolution, created_at, updated_at, transfer_reason, channel, client_request_id, pending_reason, pending_by_id, pending_at, merged_into_ticket_id, assignee_read_at, classification_id;

-- name: ReturnTicketToQueue :one
update tickets
set status = 'queued', assignee_id = null, assignee_read_at = null
where id = @id
returning id, protocol, sector_id, contact_id, organization_id, assignee_id, status, previous_ticket_id, created_by_id, arrived_at, assigned_at, started_at, ended_at, closed_at, closed_by_id, closure_type, subject, resolution, created_at, updated_at, transfer_reason, channel, client_request_id, pending_reason, pending_by_id, pending_at, merged_into_ticket_id, assignee_read_at, classification_id;

-- name: MarkTicketPending :one
update tickets
set status = 'pending', assignee_id = null, assignee_read_at = null,
    pending_reason = @pending_reason, pending_by_id = @pending_by_id, pending_at = now()
where id = @id
returning id, protocol, sector_id, contact_id, organization_id, assignee_id, status, previous_ticket_id, created_by_id, arrived_at, assigned_at, started_at, ended_at, closed_at, closed_by_id, closure_type, subject, resolution, created_at, updated_at, transfer_reason, channel, client_request_id, pending_reason, pending_by_id, pending_at, merged_into_ticket_id, assignee_read_at, classification_id;

-- name: ListPendingTickets :many
select
    t.id, t.protocol, t.pending_reason, t.pending_at,
    t.contact_id, c.name as contact_name, c.phone as contact_phone, c.registered as contact_registered,
    c.photo_external_id as contact_photo_external_id,
    o.name as organization_name, m.name as municipality_name,
    co.name as contact_organization_name, cm.name as contact_municipality_name,
    t.pending_by_id, pu.name as pending_by_name,
    t.sector_id, s.name as sector_name
from tickets t
join contacts c on c.id = t.contact_id
join sectors s on s.id = t.sector_id
left join organizations o on o.id = t.organization_id
left join municipalities m on m.id = o.municipality_id
left join organizations co on co.id = c.organization_id
left join municipalities cm on cm.id = co.municipality_id
left join users pu on pu.id = t.pending_by_id
where (sqlc.narg(sector_id)::bigint is null or t.sector_id = sqlc.narg(sector_id))
  and t.status = 'pending'
order by t.pending_at, t.id;

-- name: GetOpenTicketOfContactInSector :one
select t.id, t.protocol, t.status, t.assignee_id, u.name as assignee_name
from tickets t
left join users u on u.id = t.assignee_id
where t.sector_id = @sector_id and t.contact_id = @contact_id and t.status in ('queued', 'in_progress')
order by t.id
limit 1;

-- name: ResumeTicket :one
update tickets
set status = 'in_progress', assignee_id = @assignee_id, assignee_read_at = clock_timestamp()
where id = @id
returning id, protocol, sector_id, contact_id, organization_id, assignee_id, status, previous_ticket_id, created_by_id, arrived_at, assigned_at, started_at, ended_at, closed_at, closed_by_id, closure_type, subject, resolution, created_at, updated_at, transfer_reason, channel, client_request_id, pending_reason, pending_by_id, pending_at, merged_into_ticket_id, assignee_read_at, classification_id;

-- name: ListPendingTicketsOfContactInSector :many
select t.id, t.protocol, t.pending_reason, t.pending_at, t.pending_by_id, pu.name as pending_by_name
from tickets t
join users pu on pu.id = t.pending_by_id
where t.contact_id = @contact_id and t.sector_id = @sector_id and t.status = 'pending'
  and (sqlc.narg(started_until)::timestamptz is null or t.started_at <= sqlc.narg(started_until)::timestamptz)
order by t.pending_at, t.id;

-- name: MergeTicketIntoPending :one
update tickets
set status = 'closed', closure_type = 'merged', merged_into_ticket_id = @merged_into_ticket_id,
    closed_at = now(), closed_by_id = @closed_by_id::bigint,
    ended_at = greatest(now(), started_at), subject = null, resolution = null
where id = @id
returning id, protocol, sector_id, contact_id, organization_id, assignee_id, status, previous_ticket_id, created_by_id, arrived_at, assigned_at, started_at, ended_at, closed_at, closed_by_id, closure_type, subject, resolution, created_at, updated_at, transfer_reason, channel, client_request_id, pending_reason, pending_by_id, pending_at, merged_into_ticket_id, assignee_read_at, classification_id;

-- name: MoveMessagesToTicket :many
update messages set ticket_id = @to_ticket_id
where ticket_id = @from_ticket_id
returning id;

-- name: MoveMessageActionsToTicket :exec
update message_actions set ticket_id = @to_ticket_id
where ticket_id = @from_ticket_id;

-- name: ClosePendingByMerge :one
update tickets
set status = 'closed', closure_type = @closure_type::closure_type,
    subject = @subject, resolution = @resolution, organization_id = @organization_id,
    ended_at = @ended_at::timestamptz, closed_at = @closed_at::timestamptz,
    closed_by_id = @closed_by_id::bigint, assignee_id = @assignee_id::bigint
where id = @id
returning id, protocol, sector_id, contact_id, organization_id, assignee_id, status, previous_ticket_id, created_by_id, arrived_at, assigned_at, started_at, ended_at, closed_at, closed_by_id, closure_type, subject, resolution, created_at, updated_at, transfer_reason, channel, client_request_id, pending_reason, pending_by_id, pending_at, merged_into_ticket_id, assignee_read_at, classification_id;

-- name: MergeClosedTicket :one
update tickets
set closure_type = 'merged', merged_into_ticket_id = @merged_into_ticket_id::bigint,
    subject = null, resolution = null
where id = @id
returning id, protocol, sector_id, contact_id, organization_id, assignee_id, status, previous_ticket_id, created_by_id, arrived_at, assigned_at, started_at, ended_at, closed_at, closed_by_id, closure_type, subject, resolution, created_at, updated_at, transfer_reason, channel, client_request_id, pending_reason, pending_by_id, pending_at, merged_into_ticket_id, assignee_read_at, classification_id;

-- name: ListMergeTargets :many
select
    t.id, t.protocol,
    case when t.status = 'pending' then 'pending' else 'closed' end::text as kind,
    case when t.status = 'pending' then t.pending_at else t.closed_at end::timestamptz as sort_at,
    t.closed_at,
    t.pending_at, t.pending_reason, pu.name as pending_by_name,
    t.subject, t.resolution,
    u.name as assignee_name,
    coalesce((select array_agg(md.name order by lower(md.name), md.id)
        from ticket_modules tm join modules md on md.id = tm.module_id
        where tm.ticket_id = t.id), '{}')::text[] as module_names,
    l.status as launch_status, l.legacy_number, l.launched_at, l.error_reason,
    (l.claimed_at is not null)::boolean as sending
from tickets t
left join users u on u.id = t.assignee_id
left join users pu on pu.id = t.pending_by_id
left join legacy_launches l on l.ticket_id = t.id
where t.contact_id = @contact_id
  and t.sector_id = @sector_id
  and t.channel = 'whatsapp'
  and ((t.status = 'closed' and t.closure_type = 'resolved') or t.status = 'pending')
order by sort_at desc, t.id desc;

-- name: MergeNewTicketIntoClosed :one
update tickets
set status = 'closed', closure_type = 'merged', merged_into_ticket_id = @merged_into_ticket_id::bigint,
    closed_at = now(), ended_at = greatest(now(), started_at),
    closed_by_id = @closed_by_id::bigint,
    assignee_id = coalesce(assignee_id, @closed_by_id::bigint),
    subject = null, resolution = null
where id = @id
returning id, protocol, sector_id, contact_id, organization_id, assignee_id, status, previous_ticket_id, created_by_id, arrived_at, assigned_at, started_at, ended_at, closed_at, closed_by_id, closure_type, subject, resolution, created_at, updated_at, transfer_reason, channel, client_request_id, pending_reason, pending_by_id, pending_at, merged_into_ticket_id, assignee_read_at, classification_id;

-- name: EndClosedTicketAtMerge :one
update tickets
set ended_at = greatest(now(), started_at)
where id = @id
returning id, protocol, sector_id, contact_id, organization_id, assignee_id, status, previous_ticket_id, created_by_id, arrived_at, assigned_at, started_at, ended_at, closed_at, closed_by_id, closure_type, subject, resolution, created_at, updated_at, transfer_reason, channel, client_request_id, pending_reason, pending_by_id, pending_at, merged_into_ticket_id, assignee_read_at, classification_id;

-- name: MoveTicketModulesToTicket :exec
insert into ticket_modules (ticket_id, module_id)
select @to_ticket_id::bigint, tm.module_id from ticket_modules tm where tm.ticket_id = @from_ticket_id
on conflict do nothing;

-- name: DeleteTicketModules :exec
delete from ticket_modules where ticket_id = @ticket_id;

-- name: AddTicketModules :many
insert into ticket_modules (ticket_id, module_id)
select @ticket_id, m.id
from modules m
where m.id = any(@module_ids::bigint[]) and m.sector_id = @sector_id and m.active
for share of m
returning module_id;

-- name: CloseTicket :one
update tickets
set status = 'closed', closure_type = @closure_type::closure_type, closed_at = now(), closed_by_id = assignee_id,
    subject = @subject, resolution = @resolution, organization_id = @organization_id,
    started_at = @started_at, ended_at = coalesce(sqlc.narg(ended_at), now()),
    classification_id = @classification_id
where id = @id
returning id, protocol, sector_id, contact_id, organization_id, assignee_id, status, previous_ticket_id, created_by_id, arrived_at, assigned_at, started_at, ended_at, closed_at, closed_by_id, closure_type, subject, resolution, created_at, updated_at, transfer_reason, channel, client_request_id, pending_reason, pending_by_id, pending_at, merged_into_ticket_id, assignee_read_at, classification_id;

-- name: CancelTicket :one
update tickets
set status = 'closed', closure_type = 'cancelled', closed_at = now(), closed_by_id = @actor_id::bigint,
    assignee_id = coalesce(assignee_id, @actor_id::bigint), ended_at = greatest(now(), started_at)
where id = @id
returning id, protocol, sector_id, contact_id, organization_id, assignee_id, status, previous_ticket_id, created_by_id, arrived_at, assigned_at, started_at, ended_at, closed_at, closed_by_id, closure_type, subject, resolution, created_at, updated_at, transfer_reason, channel, client_request_id, pending_reason, pending_by_id, pending_at, merged_into_ticket_id, assignee_read_at, classification_id;

-- name: CloseTransferredTicket :one
update tickets
set status = 'closed', closure_type = 'transferred', closed_at = now(), closed_by_id = assignee_id,
    started_at = least(started_at, now()), ended_at = now(), transfer_reason = sqlc.narg(transfer_reason)
where id = @id
returning id, protocol, sector_id, contact_id, organization_id, assignee_id, status, previous_ticket_id, created_by_id, arrived_at, assigned_at, started_at, ended_at, closed_at, closed_by_id, closure_type, subject, resolution, created_at, updated_at, transfer_reason, channel, client_request_id, pending_reason, pending_by_id, pending_at, merged_into_ticket_id, assignee_read_at, classification_id;

-- name: ListTicketModules :many
select m.id, m.name
from ticket_modules tm
join modules m on m.id = tm.module_id
where tm.ticket_id = @ticket_id
order by lower(m.name), m.id;

-- name: GetOpenTicketsOfContactForUpdate :many
select id, protocol, sector_id, contact_id, organization_id, assignee_id, status, previous_ticket_id, created_by_id, arrived_at, assigned_at, started_at, ended_at, closed_at, closed_by_id, closure_type, subject, resolution, created_at, updated_at, transfer_reason, channel, client_request_id, pending_reason, pending_by_id, pending_at, merged_into_ticket_id, assignee_read_at, classification_id from tickets
where contact_id = @contact_id and status in ('queued', 'in_progress')
order by id
for update;

-- name: GetPendingTicketsOfContactForUpdate :many
select id, protocol, sector_id, contact_id, organization_id, assignee_id, status, previous_ticket_id, created_by_id, arrived_at, assigned_at, started_at, ended_at, closed_at, closed_by_id, closure_type, subject, resolution, created_at, updated_at, transfer_reason, channel, client_request_id, pending_reason, pending_by_id, pending_at, merged_into_ticket_id, assignee_read_at, classification_id from tickets
where contact_id = @contact_id and status = 'pending'
order by id
for update;

-- name: SetTicketOrganization :one
update tickets
set organization_id = @organization_id
where id = @id
returning id, protocol, sector_id, contact_id, organization_id, assignee_id, status, previous_ticket_id, created_by_id, arrived_at, assigned_at, started_at, ended_at, closed_at, closed_by_id, closure_type, subject, resolution, created_at, updated_at, transfer_reason, channel, client_request_id, pending_reason, pending_by_id, pending_at, merged_into_ticket_id, assignee_read_at, classification_id;

-- name: ListTicketModuleIDs :many
select module_id from ticket_modules
where ticket_id = @ticket_id
order by module_id;

-- name: RemoveTicketModules :exec
delete from ticket_modules
where ticket_id = @ticket_id and module_id = any(@module_ids::bigint[]);

-- name: SetTicketResolution :one
update tickets
set resolution = @resolution::text
where id = @id
returning id, protocol, sector_id, contact_id, organization_id, assignee_id, status, previous_ticket_id, created_by_id, arrived_at, assigned_at, started_at, ended_at, closed_at, closed_by_id, closure_type, subject, resolution, created_at, updated_at, transfer_reason, channel, client_request_id, pending_reason, pending_by_id, pending_at, merged_into_ticket_id, assignee_read_at, classification_id;

-- name: CorrectTicket :one
update tickets
set subject = @subject, resolution = @resolution, organization_id = @organization_id,
    started_at = @started_at, ended_at = @ended_at, classification_id = @classification_id
where id = @id
returning id, protocol, sector_id, contact_id, organization_id, assignee_id, status, previous_ticket_id, created_by_id, arrived_at, assigned_at, started_at, ended_at, closed_at, closed_by_id, closure_type, subject, resolution, created_at, updated_at, transfer_reason, channel, client_request_id, pending_reason, pending_by_id, pending_at, merged_into_ticket_id, assignee_read_at, classification_id;

-- name: CreateTransferredTicket :one
insert into tickets (protocol, sector_id, contact_id, organization_id, status, previous_ticket_id, arrived_at, started_at)
values (@protocol, @sector_id, @contact_id, @organization_id, 'queued', @previous_ticket_id, now(), now())
on conflict (sector_id, contact_id) where status in ('queued', 'in_progress') do nothing
returning id, protocol, sector_id, contact_id, organization_id, assignee_id, status, previous_ticket_id, created_by_id, arrived_at, assigned_at, started_at, ended_at, closed_at, closed_by_id, closure_type, subject, resolution, created_at, updated_at, transfer_reason, channel, client_request_id, pending_reason, pending_by_id, pending_at, merged_into_ticket_id, assignee_read_at, classification_id;

-- name: ListLaterTicketSectors :many
with recursive later as (
    select f.id, f.sector_id from tickets f where f.previous_ticket_id = @id::bigint
    union all
    select t.id, t.sector_id from tickets t join later l on t.previous_ticket_id = l.id
)
select distinct sector_id from later;

-- name: CreatePhoneTicket :one
insert into tickets (
    protocol, sector_id, contact_id, organization_id, status, channel, client_request_id,
    assignee_id, closed_by_id, closure_type, subject, resolution, classification_id,
    arrived_at, assigned_at, started_at, ended_at, closed_at)
values (
    @protocol, @sector_id, @contact_id, @organization_id, 'closed', 'phone', @client_request_id,
    @actor_id, @actor_id, 'resolved', @subject, @resolution, @classification_id,
    @started_at, @started_at, @started_at, @ended_at, now())
on conflict (client_request_id) where client_request_id is not null do nothing
returning id, protocol, sector_id, contact_id, organization_id, assignee_id, status, previous_ticket_id, created_by_id, arrived_at, assigned_at, started_at, ended_at, closed_at, closed_by_id, closure_type, subject, resolution, created_at, updated_at, transfer_reason, channel, client_request_id, pending_reason, pending_by_id, pending_at, merged_into_ticket_id, assignee_read_at, classification_id;

-- name: GetTicketByClientRequestID :one
select id, protocol, sector_id, contact_id, organization_id, assignee_id, status, previous_ticket_id, created_by_id, arrived_at, assigned_at, started_at, ended_at, closed_at, closed_by_id, closure_type, subject, resolution, created_at, updated_at, transfer_reason, channel, client_request_id, pending_reason, pending_by_id, pending_at, merged_into_ticket_id, assignee_read_at, classification_id from tickets
where client_request_id = @client_request_id;

-- name: MarkTicketRead :execrows
update tickets
set assignee_read_at = clock_timestamp()
where id = @id and status = 'in_progress' and assignee_id = @assignee_id
  and (assignee_read_at is null or assignee_read_at < clock_timestamp());
