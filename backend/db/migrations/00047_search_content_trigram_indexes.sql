-- +goose Up
-- Índices da busca de Atendimentos pelo texto do conteúdo (spec #606, ticket
-- #607). Só o esquema: nenhuma consulta nem comportamento muda aqui.
--
-- A consulta da busca (#608) compara o conteúdo no formato que o índice usa,
-- `immutable_unaccent(coluna) ilike immutable_unaccent(termo)`, por isso os
-- índices são sobre `immutable_unaccent` e não sobre `lower(unaccent(...))`.
-- `pg_trgm` e `immutable_unaccent` já existem desde as migrações 00004 e 00005.
--
-- Em `messages`, o índice cobre o texto e a legenda das mensagens. Em
-- `message_transcriptions`, cobre a transcrição dos áudios e só vale para a
-- transcrição pronta: a consulta filtra `status = 'done'` e o texto, por
-- restrição da tabela, só existe nesse estado.
create index messages_body_trgm_idx on messages using gin (immutable_unaccent(body) gin_trgm_ops);
create index message_transcriptions_text_trgm_idx on message_transcriptions using gin (immutable_unaccent(text) gin_trgm_ops);

-- +goose Down
drop index message_transcriptions_text_trgm_idx;
drop index messages_body_trgm_idx;
