-- +goose Up
create index messages_body_trgm_idx on messages using gin (immutable_unaccent(body) gin_trgm_ops);
create index message_transcriptions_text_trgm_idx on message_transcriptions using gin (immutable_unaccent(text) gin_trgm_ops);

-- +goose Down
drop index message_transcriptions_text_trgm_idx;
drop index messages_body_trgm_idx;
