import { CornerUpLeft, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatDuration } from '@/lib/format'
import { isHiddenByXet, type Message, type MessageQuote as Quote } from '@/lib/conversation'
import type { MessageType } from '@/lib/tickets'
import { cn } from '@/lib/utils'

const senderPrefix = /^\*([^*\n]+:)\*(?:\n|$)/

function describe(type: MessageType | null, text: string | null, seconds?: number | null) {
  switch (type) {
    case 'audio':
      return `🎤 Áudio${seconds ? ` (${formatDuration(seconds)})` : ''}`
    case 'document':
      return `📎 ${text ?? 'Arquivo'}`
    case 'image':
      return text ? `🖼️ Imagem · ${text}` : '🖼️ Imagem'
    case 'sticker':
      return '🖼️ Figurinha'
    case 'video':
      return text ? `🎬 Vídeo · ${text}` : '🎬 Vídeo'
    case 'media_unavailable':
      return `📎 ${text ?? 'Arquivo não pôde ser baixado'}`
    case 'contact':
      return text ? `👤 ${text}` : '👤 Contato'
    case 'unsupported':
      return 'Tipo de mensagem não suportado'
    default:
      return text ?? ''
  }
}

function quotedPreview(message: Message) {
  if (message.type === 'contact') {
    return describe('contact', message.contactCards?.[0]?.name ?? null)
  }
  const body =
    message.direction === 'outbound' && message.origin === 'agent'
      ? (message.body?.replace(senderPrefix, '') ?? null)
      : message.body
  const text = message.type === 'document' ? (message.media?.fileName ?? body) : body
  return describe(message.type, text || null, message.media?.durationSeconds)
}

function quotedAuthor(message: Message) {
  return message.direction === 'inbound' ? 'Cliente' : (message.author?.name ?? 'Setor')
}

function showOriginal(messageId: number) {
  const element = document.getElementById(`message-${messageId}`)
  if (!element) return
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  element.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' })
  if (!calm) element.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 700 })
}

export function quoteDisplay(
  quote: Quote,
  quoted: Message | undefined,
  hideDeleted: boolean,
): { author: string | null; preview: string; label: string; title: string } {
  if (quoted) {
    const author = quotedAuthor(quoted)
    const preview =
      hideDeleted && isHiddenByXet(quoted) ? 'Mensagem excluída no XET' : quotedPreview(quoted)
    const label = `Citação de ${author}: ${preview}`
    return { author, preview, label, title: label }
  }
  if (quote.type !== null || quote.text !== null) {
    const preview = describe(quote.type, quote.text)
    const label = `Citação do WhatsApp: ${preview}`
    return { author: null, preview, label, title: label }
  }
  return {
    author: null,
    preview: 'Mensagem indisponível',
    label: 'Citação: mensagem indisponível',
    title: 'Mensagem indisponível',
  }
}

export function QuoteBlock({
  quote,
  quoted,
  onPrimary,
  hideDeleted = false,
}: {
  quote: Quote
  quoted: Message | undefined
  onPrimary: boolean
  hideDeleted?: boolean
}) {
  const style = cn(
    'caption flex flex-col gap-0.5 rounded-(--radius-6) border-l-4 px-2 py-1.5 text-left',
    onPrimary
      ? 'border-primary-foreground bg-primary-foreground/10 text-primary-foreground'
      : 'border-primary bg-muted text-ink-soft',
  )

  if (quoted) {
    const author = quotedAuthor(quoted)
    const preview =
      hideDeleted && isHiddenByXet(quoted) ? 'Mensagem excluída no XET' : quotedPreview(quoted)
    return (
      <button
        type="button"
        aria-label={`Citação de ${author}: ${preview}`}
        onClick={() => showOriginal(quoted.id)}
        className={cn(style, 'cursor-pointer focus-visible:outline-2 focus-visible:outline-ring')}
      >
        <span className="font-medium">{author}</span>
        <span className="line-clamp-2 break-words">{preview}</span>
      </button>
    )
  }

  if (quote.type !== null || quote.text !== null) {
    const preview = describe(quote.type, quote.text)
    return (
      <div role="group" aria-label={`Citação do WhatsApp: ${preview}`} className={style}>
        <span className="line-clamp-2 break-words">{preview}</span>
        <span>Trecho do WhatsApp</span>
      </div>
    )
  }

  return (
    <div role="group" aria-label="Citação: mensagem indisponível" className={style}>
      <span className="italic">Mensagem indisponível</span>
    </div>
  )
}

export function ReplyButton({ onReply }: { onReply: () => void }) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Responder"
      className="rounded-full opacity-0 group-hover/msg:opacity-100 focus-visible:opacity-100"
      onClick={onReply}
    >
      <CornerUpLeft strokeWidth={1.7} aria-hidden />
    </Button>
  )
}

export function DraftQuote({ message, onCancel }: { message: Message; onCancel: () => void }) {
  const author = quotedAuthor(message)
  return (
    <div
      role="group"
      aria-label={`Respondendo a ${author}`}
      className="flex items-center gap-2 rounded-(--radius-7) border-l-4 border-primary bg-muted px-3 py-1.5"
    >
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="caption font-medium text-primary">Respondendo a {author}</span>
        <span className="truncate text-ink-soft">{quotedPreview(message)}</span>
      </span>
      <Button variant="ghost" size="icon" aria-label="Cancelar citação" onClick={onCancel}>
        <X strokeWidth={1.7} aria-hidden />
      </Button>
    </div>
  )
}
