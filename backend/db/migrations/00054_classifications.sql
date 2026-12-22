-- +goose Up
create table classifications (
    id bigint generated always as identity primary key,
    sector_id bigint not null references sectors (id),
    name text not null check (btrim(name) <> ''),
    legacy_classification text,
    active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint classifications_legacy_classification_not_blank
        check (legacy_classification is null or btrim(legacy_classification) <> ''),
    constraint classifications_id_sector_id_key unique (id, sector_id)
);

create unique index classifications_sector_name_key on classifications (sector_id, lower(btrim(name)));

create trigger classifications_set_updated_at before update on classifications
    for each row execute function set_updated_at();

alter table tickets
    add column classification_id bigint,
    add constraint tickets_classification_sector_fkey
        foreign key (classification_id, sector_id) references classifications (id, sector_id);

create index tickets_classification_id_idx on tickets (classification_id) where classification_id is not null;

-- +goose Down
alter table tickets
    drop constraint tickets_classification_sector_fkey,
    drop column classification_id;

drop table classifications;
