-- +goose Up
alter type ticket_status add value if not exists 'pending' before 'closed';
alter type closure_type add value if not exists 'merged';

-- +goose Down
select 1;
