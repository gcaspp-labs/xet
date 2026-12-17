-- name: CountClosedTicketsPage :one
select count(*)
from tickets t
cross join lateral (select immutable_unaccent(sqlc.narg(content_pattern)::text) as term) q
join sectors s on s.id = t.sector_id
join contacts c on c.id = t.contact_id
left join organizations o on o.id = t.organization_id
left join municipalities m on m.id = o.municipality_id
left join users u on u.id = t.assignee_id
left join tickets n on n.previous_ticket_id = t.id
left join sectors ns on ns.id = n.sector_id
cross join lateral ticket_legacy_state(
    t.id, sqlc.arg(legacy_sees_all)::boolean, sqlc.narg(legacy_sector_id)::bigint, sqlc.arg(legacy_actor_id)::bigint
) ls
where t.status = 'closed'
  and (coalesce(cardinality(sqlc.narg(sector_ids)::bigint[]), 0) = 0 or t.sector_id = any(sqlc.narg(sector_ids)::bigint[]))
  and (coalesce(cardinality(sqlc.narg(assignee_ids)::bigint[]), 0) = 0 or t.assignee_id = any(sqlc.narg(assignee_ids)::bigint[]))
  and (coalesce(cardinality(sqlc.narg(organization_ids)::bigint[]), 0) = 0 or t.organization_id = any(sqlc.narg(organization_ids)::bigint[]))
  and (coalesce(cardinality(sqlc.narg(module_names)::text[]), 0) = 0
      or exists (select 1 from ticket_modules tm join modules md on md.id = tm.module_id
          where tm.ticket_id = t.id and md.name = any(sqlc.narg(module_names)::text[])))
  and (coalesce(cardinality(sqlc.narg(subjects)::text[]), 0) = 0 or t.subject = any(sqlc.narg(subjects)::text[]))
  and (coalesce(cardinality(sqlc.narg(situations)::text[]), 0) = 0 or t.closure_type::text = any(sqlc.narg(situations)::text[]))
  and ((coalesce(cardinality(sqlc.narg(classification_ids)::bigint[]), 0) = 0
        and not sqlc.arg(unclassified)::boolean)
      or t.classification_id = any(sqlc.narg(classification_ids)::bigint[])
      or (sqlc.arg(unclassified)::boolean and t.classification_id is null))
  and (sqlc.narg(protocol)::text is null
      or strpos(lower(unaccent(t.protocol)), lower(unaccent(sqlc.narg(protocol)::text))) > 0)
  and (sqlc.narg(contact)::text is null
      or strpos(lower(unaccent(c.name)), lower(unaccent(sqlc.narg(contact)::text))) > 0)
  and (sqlc.narg(closed_from)::timestamptz is null or t.closed_at >= sqlc.narg(closed_from)::timestamptz)
  and (sqlc.narg(closed_until)::timestamptz is null or t.closed_at < sqlc.narg(closed_until)::timestamptz)
  and (sqlc.narg(legacy_status)::text[] is null
      or (ls.visible and ls.state = any(sqlc.narg(legacy_status)::text[])))
  and (sqlc.narg(search)::text is null
      or strpos(lower(unaccent(t.protocol)), lower(unaccent(sqlc.narg(search)::text))) > 0
      or strpos(lower(unaccent(c.name)), lower(unaccent(sqlc.narg(search)::text))) > 0
      or strpos(lower(unaccent(coalesce(o.name, ''))), lower(unaccent(sqlc.narg(search)::text))) > 0
      or (sqlc.narg(search_digits)::text is not null and strpos(coalesce(c.phone, ''), sqlc.narg(search_digits)::text) > 0)
      or (q.term is not null
          and (immutable_unaccent(t.subject) ilike q.term
            or immutable_unaccent(t.resolution) ilike q.term
            or exists (select 1 from messages m
                where m.ticket_id = t.id and m.deleted_at is null
                  and immutable_unaccent(m.body) ilike q.term)
            or exists (select 1 from messages m
                join message_transcriptions mt on mt.message_id = m.id
                where m.ticket_id = t.id and m.deleted_at is null and mt.status = 'done'
                  and immutable_unaccent(mt.text) ilike q.term))));

-- name: ListClosedTicketsPage :many
select
    t.id, t.protocol, t.closure_type, t.channel, t.closed_at, t.subject,
    t.classification_id, cl.name as classification_name,
    t.contact_id, c.name as contact_name, c.phone as contact_phone, c.registered as contact_registered,
    c.photo_external_id as contact_photo_external_id,
    o.name as organization_name, m.name as municipality_name,
    t.sector_id, s.name as sector_name,
    t.assignee_id, u.name as assignee_name, t.closed_by_id,
    ns.id as transferred_sector_id, ns.name as transferred_sector_name,
    mt.id as merged_into_id, mt.protocol as merged_into_protocol, mt.status as merged_into_status,
    l.status as legacy_status, l.claimed_at as legacy_claimed_at,
    l.legacy_number as legacy_number, l.launched_at as legacy_launched_at, l.error_reason as legacy_error_reason,
    l.marked_by_id as legacy_marked_by_id, l.marked_at as legacy_marked_at, mb.name as legacy_marked_by_name,
    listed.legacy_state,
    listed.legacy_visible,
    coalesce((select array_agg(md.name order by lower(md.name), md.id)
        from ticket_modules tm join modules md on md.id = tm.module_id where tm.ticket_id = t.id), '{}')::text[] as module_names,
    case
        when q.term is null then ''
        when hit.body is not null then 'message'
        when transcribed.text is not null then 'transcription'
        when immutable_unaccent(t.subject) ilike q.term then 'subject'
        when immutable_unaccent(t.resolution) ilike q.term then 'resolution'
        else ''
    end::text as match_field,
    case
        when q.term is null then ''
        when hit.body is not null then hit.body
        when transcribed.text is not null then transcribed.text
        when immutable_unaccent(t.subject) ilike q.term then t.subject
        when immutable_unaccent(t.resolution) ilike q.term then t.resolution
        else ''
    end::text as match_text
from (
    select
        t.id,
        coalesce(ls.state, '') as legacy_state,
        coalesce(ls.visible, false) as legacy_visible,
        row_number() over (
            order by
                case when @sort::text = 'protocol' and @direction::text = 'asc' then lower(unaccent(t.protocol)) end asc nulls last,
                case when @sort::text = 'protocol' and @direction::text = 'desc' then lower(unaccent(t.protocol)) end desc nulls last,
                case when @sort::text = 'date' and @direction::text = 'asc' then t.closed_at end asc nulls last,
                case when @sort::text = 'date' and @direction::text = 'desc' then t.closed_at end desc nulls last,
                case when @sort::text = 'contact' and @direction::text = 'asc' then lower(unaccent(c.name)) end asc nulls last,
                case when @sort::text = 'contact' and @direction::text = 'desc' then lower(unaccent(c.name)) end desc nulls last,
                case when @sort::text = 'organization' and @direction::text = 'asc' then lower(unaccent(o.name)) end asc nulls last,
                case when @sort::text = 'organization' and @direction::text = 'desc' then lower(unaccent(o.name)) end desc nulls last,
                case when @sort::text = 'sector' and @direction::text = 'asc' then lower(unaccent(s.name)) end asc nulls last,
                case when @sort::text = 'sector' and @direction::text = 'desc' then lower(unaccent(s.name)) end desc nulls last,
                case when @sort::text = 'assignee' and @direction::text = 'asc' then lower(unaccent(u.name)) end asc nulls last,
                case when @sort::text = 'assignee' and @direction::text = 'desc' then lower(unaccent(u.name)) end desc nulls last,
                case when @sort::text = 'subject' and @direction::text = 'asc' then lower(unaccent(t.subject)) end asc nulls last,
                case when @sort::text = 'subject' and @direction::text = 'desc' then lower(unaccent(t.subject)) end desc nulls last,
                case when @sort::text = 'classification' and @direction::text = 'asc' then lower(unaccent(cl.name)) end asc nulls last,
                case when @sort::text = 'classification' and @direction::text = 'desc' then lower(unaccent(cl.name)) end desc nulls last,
                case when @sort::text = 'situation' and @direction::text = 'asc' then case t.closure_type when 'cancelled' then 'cancelado' when 'transferred' then 'transferido' when 'merged' then 'mesclado' else 'encerrado' end end asc nulls last,
                case when @sort::text = 'situation' and @direction::text = 'desc' then case t.closure_type when 'cancelled' then 'cancelado' when 'transferred' then 'transferido' when 'merged' then 'mesclado' else 'encerrado' end end desc nulls last,
                case when @direction::text = 'asc' then t.id end asc,
                case when @direction::text = 'desc' then t.id end desc
        ) as page_order
    from tickets t
    cross join lateral (select immutable_unaccent(sqlc.narg(content_pattern)::text) as term) q
    join sectors s on s.id = t.sector_id
    join contacts c on c.id = t.contact_id
    left join organizations o on o.id = t.organization_id
    left join users u on u.id = t.assignee_id
    left join classifications cl on cl.id = t.classification_id
    cross join lateral ticket_legacy_state(
        t.id, sqlc.arg(legacy_sees_all)::boolean, sqlc.narg(legacy_sector_id)::bigint, sqlc.arg(legacy_actor_id)::bigint
    ) ls
    where t.status = 'closed'
      and (coalesce(cardinality(sqlc.narg(sector_ids)::bigint[]), 0) = 0 or t.sector_id = any(sqlc.narg(sector_ids)::bigint[]))
      and (coalesce(cardinality(sqlc.narg(assignee_ids)::bigint[]), 0) = 0 or t.assignee_id = any(sqlc.narg(assignee_ids)::bigint[]))
      and (coalesce(cardinality(sqlc.narg(organization_ids)::bigint[]), 0) = 0 or t.organization_id = any(sqlc.narg(organization_ids)::bigint[]))
      and (coalesce(cardinality(sqlc.narg(module_names)::text[]), 0) = 0
          or exists (select 1 from ticket_modules tm join modules md on md.id = tm.module_id
              where tm.ticket_id = t.id and md.name = any(sqlc.narg(module_names)::text[])))
      and (coalesce(cardinality(sqlc.narg(subjects)::text[]), 0) = 0 or t.subject = any(sqlc.narg(subjects)::text[]))
      and (coalesce(cardinality(sqlc.narg(situations)::text[]), 0) = 0 or t.closure_type::text = any(sqlc.narg(situations)::text[]))
      and ((coalesce(cardinality(sqlc.narg(classification_ids)::bigint[]), 0) = 0
            and not sqlc.arg(unclassified)::boolean)
          or t.classification_id = any(sqlc.narg(classification_ids)::bigint[])
          or (sqlc.arg(unclassified)::boolean and t.classification_id is null))
      and (sqlc.narg(protocol)::text is null
          or strpos(lower(unaccent(t.protocol)), lower(unaccent(sqlc.narg(protocol)::text))) > 0)
      and (sqlc.narg(contact)::text is null
          or strpos(lower(unaccent(c.name)), lower(unaccent(sqlc.narg(contact)::text))) > 0)
      and (sqlc.narg(closed_from)::timestamptz is null or t.closed_at >= sqlc.narg(closed_from)::timestamptz)
      and (sqlc.narg(closed_until)::timestamptz is null or t.closed_at < sqlc.narg(closed_until)::timestamptz)
      and (sqlc.narg(legacy_status)::text[] is null
          or (ls.visible and ls.state = any(sqlc.narg(legacy_status)::text[])))
      and (sqlc.narg(search)::text is null
          or strpos(lower(unaccent(t.protocol)), lower(unaccent(sqlc.narg(search)::text))) > 0
          or strpos(lower(unaccent(c.name)), lower(unaccent(sqlc.narg(search)::text))) > 0
          or strpos(lower(unaccent(coalesce(o.name, ''))), lower(unaccent(sqlc.narg(search)::text))) > 0
          or (sqlc.narg(search_digits)::text is not null and strpos(coalesce(c.phone, ''), sqlc.narg(search_digits)::text) > 0)
          or (q.term is not null
              and (immutable_unaccent(t.subject) ilike q.term
                or immutable_unaccent(t.resolution) ilike q.term
                or exists (select 1 from messages m
                    where m.ticket_id = t.id and m.deleted_at is null
                      and immutable_unaccent(m.body) ilike q.term)
                or exists (select 1 from messages m
                    join message_transcriptions mt on mt.message_id = m.id
                    where m.ticket_id = t.id and m.deleted_at is null and mt.status = 'done'
                      and immutable_unaccent(mt.text) ilike q.term))))
    order by page_order
    limit @page_size offset @page_offset
) listed
join tickets t on t.id = listed.id
cross join lateral (select immutable_unaccent(sqlc.narg(content_pattern)::text) as term) q
join sectors s on s.id = t.sector_id
join contacts c on c.id = t.contact_id
left join organizations o on o.id = t.organization_id
left join municipalities m on m.id = o.municipality_id
left join users u on u.id = t.assignee_id
left join classifications cl on cl.id = t.classification_id
left join tickets n on n.previous_ticket_id = t.id
left join sectors ns on ns.id = n.sector_id
left join tickets mt on mt.id = t.merged_into_ticket_id
left join legacy_launches l on l.ticket_id = t.id
left join users mb on mb.id = l.marked_by_id
left join lateral (
    select msg.body
    from messages msg
    where q.term is not null
      and msg.ticket_id = t.id and msg.deleted_at is null
      and immutable_unaccent(msg.body) ilike q.term
    order by msg.sent_at desc, msg.id desc
    limit 1
) hit on true
left join lateral (
    select mtt.text
    from messages msg
    join message_transcriptions mtt on mtt.message_id = msg.id
    where q.term is not null
      and msg.ticket_id = t.id and msg.deleted_at is null and mtt.status = 'done'
      and immutable_unaccent(mtt.text) ilike q.term
    order by msg.sent_at desc, msg.id desc
    limit 1
) transcribed on true
order by listed.page_order;

-- name: ListClosedTicketSubjects :many
select distinct t.subject::text as subject
from tickets t
where t.status = 'closed' and t.subject is not null and t.subject <> ''
  and (sqlc.narg(sector_id)::bigint is null or t.sector_id = sqlc.narg(sector_id))
  and (sqlc.narg(search)::text is null
      or strpos(lower(unaccent(t.subject)), lower(unaccent(sqlc.narg(search)::text))) > 0)
order by 1;
