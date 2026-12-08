-- +goose Up
alter table audit_logs drop constraint audit_logs_correction_reason;
alter table audit_logs add constraint audit_logs_correction_reason
    check (action not in ('ticket_corrected', 'ticket_pending') or (reason is not null and btrim(reason) <> ''));

-- +goose Down
-- +goose StatementBegin
do $$
begin
    if exists (
        select 1 from audit_logs
        where action = 'ticket_cancelled' and (reason is null or btrim(reason) = '')
    ) then
        raise exception 'há cancelamentos sem motivo; a regra antiga não pode voltar sem preenchê-los';
    end if;
end $$;
-- +goose StatementEnd

alter table audit_logs drop constraint audit_logs_correction_reason;
alter table audit_logs add constraint audit_logs_correction_reason
    check (action not in ('ticket_corrected', 'ticket_cancelled', 'ticket_pending') or (reason is not null and btrim(reason) <> ''));
