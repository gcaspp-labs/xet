-- +goose Up
alter table legacy_launch_settings
    add column resume_at timestamptz,
    add column auto_resume_count integer not null default 0,
    add constraint legacy_launch_settings_auto_resume_count_not_negative check (auto_resume_count >= 0),
    add constraint legacy_launch_settings_resume_paused check (resume_at is null or paused_at is not null);

-- +goose Down
alter table legacy_launch_settings
    drop constraint legacy_launch_settings_resume_paused,
    drop constraint legacy_launch_settings_auto_resume_count_not_negative,
    drop column auto_resume_count,
    drop column resume_at;
