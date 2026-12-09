-- +goose Up
alter table sectors add column email text;

create unique index sectors_email_key on sectors (lower(email));

-- +goose Down
drop index sectors_email_key;

alter table sectors drop column email;
