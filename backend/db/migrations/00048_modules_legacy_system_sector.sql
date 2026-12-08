-- +goose Up
alter table modules
    add column legacy_system text,
    add column legacy_sector text,
    add constraint modules_legacy_system_not_blank check (legacy_system is null or btrim(legacy_system) <> ''),
    add constraint modules_legacy_sector_not_blank check (legacy_sector is null or btrim(legacy_sector) <> '');

-- +goose Down
alter table modules
    drop constraint modules_legacy_sector_not_blank,
    drop constraint modules_legacy_system_not_blank,
    drop column legacy_sector,
    drop column legacy_system;
