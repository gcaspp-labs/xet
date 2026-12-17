-- +goose Up
create index audit_logs_ticket_corrected_classification_from_idx
    on audit_logs (((changes -> 'classification_id' ->> 'from')::bigint))
    where action = 'ticket_corrected';
create index audit_logs_ticket_corrected_classification_to_idx
    on audit_logs (((changes -> 'classification_id' ->> 'to')::bigint))
    where action = 'ticket_corrected';

-- +goose Down
drop index audit_logs_ticket_corrected_classification_to_idx;
drop index audit_logs_ticket_corrected_classification_from_idx;
