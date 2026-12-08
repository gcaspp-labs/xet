import type { User } from '@/lib/auth'
import type { Message, MessageStatus } from '@/lib/conversation'
import type { OutboxItem } from '@/lib/message-outbox'
import type { MessageType } from '@/lib/tickets'

// A mensagem que a tela mostra para um balão da caixa de saída: as mesmas peças de uma mensagem do
// servidor, com id negativo estável (a ordem do envio) e o endereço blob do arquivo ou áudio que
// ainda não foi gravado. Fica fora da tela do chamado, junto do resto da caixa de saída.
export function outboxMessage(
  item: OutboxItem,
  ticketId: number,
  user: Pick<User, 'id' | 'name'>,
  quotedMessages: Map<number, Message>,
): Message {
  const type: MessageType =
    item.kind === 'voice'
      ? 'audio'
      : item.kind === 'file'
        ? item.mimeType?.startsWith('image/')
          ? 'image'
          : item.mimeType?.startsWith('video/')
            ? 'video'
            : 'document'
        : 'text'
  const status: MessageStatus =
    item.status === 'sending'
      ? 'pending'
      : item.status === 'confirmed'
        ? (item.serverStatus ?? 'pending')
        : 'failed'
  const quoted =
    item.quotedMessageId !== undefined ? quotedMessages.get(item.quotedMessageId) : undefined
  return {
    // Confirmado, o balão já pode ser excluído pelo id real do servidor até a conversa carregar.
    id: item.serverId ?? -item.sequence,
    ticketId,
    direction: 'outbound',
    origin: 'agent',
    type,
    body: type === 'audio' ? null : item.body,
    status,
    failureReason: item.failureReason,
    sentAt: item.createdAt,
    author: { id: user.id, name: user.name },
    media:
      type === 'text'
        ? null
        : {
            id: -item.sequence,
            mimeType: item.mimeType ?? '',
            fileName: item.kind === 'file' ? (item.fileName ?? 'Arquivo') : null,
            sizeBytes: item.sizeBytes ?? 0,
            durationSeconds: item.durationSeconds ?? null,
          },
    reactions: { customer: null, sector: null },
    quote: quoted
      ? { messageId: quoted.id, type: quoted.type, text: null }
      : item.quotedMessageId !== undefined
        ? { messageId: item.quotedMessageId, type: null, text: null }
        : null,
    editedAt: null,
    deletion: null,
    contactCards: null,
    preview: null,
    transcription: null,
  }
}
