-- +goose Up
-- +goose StatementBegin
create function ticket_came_in(p_ticket_id bigint)
returns boolean
language sql stable parallel safe
as $$
    select t.previous_ticket_id is not null
        or (t.created_by_id is null
            and coalesce(
                (select m.origin from messages m where m.ticket_id = t.id order by m.id limit 1),
                (select m.origin
                 from audit_logs a
                 cross join lateral jsonb_array_elements_text(a.changes -> 'message_ids' -> 'to') as mid(id)
                 join messages m on m.id = mid.id::bigint
                 where a.ticket_id = t.id and a.action = 'ticket_merged'
                 order by m.id
                 limit 1)
            ) is distinct from 'phone')
    from tickets t
    where t.id = p_ticket_id
$$;
-- +goose StatementEnd

-- +goose Down
drop function ticket_came_in(bigint);
