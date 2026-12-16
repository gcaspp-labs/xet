-- +goose Up
-- +goose StatementBegin
create function ticket_in_resolved_history(
    p_ticket_id bigint,
    p_status ticket_status,
    p_closure_type closure_type,
    p_resolved_only boolean,
    p_exclude_ticket_id bigint
)
returns boolean
language sql immutable parallel safe
as $$
    select not p_resolved_only
        or (p_status = 'closed' and p_closure_type = 'resolved'
            and (p_exclude_ticket_id is null or p_ticket_id <> p_exclude_ticket_id))
$$;
-- +goose StatementEnd

-- +goose Down
drop function ticket_in_resolved_history(bigint, ticket_status, closure_type, boolean, bigint);
