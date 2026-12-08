-- +goose Up
alter table messages
    add column contact_cards jsonb,
    add constraint messages_contact_cards check (
        (type = 'contact') = (contact_cards is not null)
        and (contact_cards is null
            or (jsonb_typeof(contact_cards) = 'array' and jsonb_array_length(contact_cards) > 0))
    );

-- +goose Down
-- +goose StatementBegin
do $$
begin
    if exists (select 1 from messages where type = 'contact') then
        raise exception 'há mensagens de contato; os cartões não podem ser removidos';
    end if;
end $$;
-- +goose StatementEnd

alter table messages
    drop constraint messages_contact_cards,
    drop column contact_cards;
