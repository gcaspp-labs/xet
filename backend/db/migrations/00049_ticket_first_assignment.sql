-- +goose Up
-- +goose StatementBegin
create function ticket_first_assignment(p_ticket_id bigint)
returns bigint
language sql stable parallel safe
as $$
    select coalesce(target.assignee_id, (a.changes -> 'assignee_id' ->> 'to')::bigint)
    from audit_logs a
    left join tickets target on target.id = (a.changes -> 'merged_into_ticket_id' ->> 'to')::bigint
    where a.ticket_id = p_ticket_id
      and a.changes -> 'assignee_id' ->> 'from' is null
      and a.changes -> 'assignee_id' ->> 'to' is not null
    order by a.id
    limit 1
$$;
-- +goose StatementEnd

-- +goose Down
drop function ticket_first_assignment(bigint);
