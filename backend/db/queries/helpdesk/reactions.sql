-- name: GetMessageRefByExternalID :one
select id, ticket_id from messages
where sector_id = @sector_id and external_message_id = @external_message_id;

-- name: GetMessageReactionEmoji :one
select emoji from message_reactions
where message_id = @message_id and side = @side;

-- name: UpsertMessageReaction :execrows
insert into message_reactions (message_id, side, emoji, author_id, via_phone, reacted_at)
values (@message_id, @side, @emoji, @author_id, @via_phone, @reacted_at)
on conflict (message_id, side) do update
set emoji = excluded.emoji, author_id = excluded.author_id, via_phone = excluded.via_phone, reacted_at = excluded.reacted_at
where message_reactions.reacted_at < excluded.reacted_at
   or (message_reactions.reacted_at = excluded.reacted_at
       and message_reactions.emoji is not null
       and (message_reactions.emoji, message_reactions.author_id, message_reactions.via_phone)
           is distinct from (excluded.emoji, excluded.author_id, excluded.via_phone));

-- name: RemoveMessageReaction :execrows
insert into message_reactions (message_id, side, emoji, author_id, via_phone, reacted_at)
values (@message_id, @side, null, null, false, @reacted_at)
on conflict (message_id, side) do update
set emoji = null, author_id = null, via_phone = false, reacted_at = excluded.reacted_at
where message_reactions.reacted_at < excluded.reacted_at
   or (message_reactions.reacted_at = excluded.reacted_at and message_reactions.emoji is not null);

-- name: GetMessageReaction :one
select emoji, reacted_at from message_reactions
where message_id = @message_id and side = @side;
