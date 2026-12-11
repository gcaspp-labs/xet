-- +goose Up
-- +goose StatementBegin
create function ticket_legacy_state(
    p_ticket_id bigint,
    p_sees_all boolean,
    p_sector_id bigint,
    p_actor_id bigint,
    out state text,
    out visible boolean
)
language sql stable parallel safe
as $$
    select
        case
            when l.ticket_id is null then case when t.closure_type = 'resolved' then 'notSent' else 'notApplicable' end
            when l.status = 'launched' then 'launched'
            when l.status = 'manual' then 'manual'
            when l.status = 'failed' then 'failed'
            when l.claimed_at is not null then 'sending'
            else 'queued'
        end::text as state,
        (p_sees_all
            or (p_sector_id is not null and t.sector_id = p_sector_id)
            or t.closed_by_id = p_actor_id) as visible
    from tickets t
    left join legacy_launches l on l.ticket_id = t.id
    where t.id = p_ticket_id
$$;
-- +goose StatementEnd

-- +goose Down
drop function ticket_legacy_state(bigint, boolean, bigint, bigint);
