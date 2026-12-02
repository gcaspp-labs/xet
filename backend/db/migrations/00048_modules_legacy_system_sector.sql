-- +goose Up
-- Lançamento no legado (spec #410, ticket #501, docs/data-model.md): o de-para
-- do módulo com o sistema e o setor da tela "Cadastro de Atendimentos". Só o
-- banco: a tela e a API do cadastro ficam no #414, e o uso nos dados do
-- lançamento no #416.
--
-- O sistema preenche o campo Sistema; o setor, quando preenchido, tem
-- prioridade sobre o setor do chamado. Sem unicidade: dois módulos podem
-- apontar para o mesmo sistema e para o mesmo setor do legado. Vazio é gravado
-- como nulo, nunca em branco, a mesma regra do de-para do #412.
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
