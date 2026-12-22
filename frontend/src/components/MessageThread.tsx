import {
  ArrowRightLeft,
  AudioLines,
  Ban,
  Check,
  CheckCheck,
  CircleAlert,
  CircleCheck,
  CirclePause,
  CirclePlay,
  Clock,
  Download,
  Eye,
  FileText,
  Forward,
  History,
  Loader2,
  Merge,
  PencilLine,
  Quote,
  RotateCcw,
  RotateCw,
  TimerOff,
  TriangleAlert,
  Undo2,
  UserRoundCog,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useRef } from 'react'
import { AudioPlayer } from '@/components/AudioPlayer'
import { ContactCards, type ContactCardActions } from '@/components/ContactCards'
import { LinkPreviewCard } from '@/components/LinkPreviewCard'
import { MessageMenu } from '@/components/MessageActions'
import { MessageText } from '@/components/MessageText'
import { QuoteBlock, ReplyButton, quoteDisplay } from '@/components/MessageQuote'
import { ReactButton, ReactionChips, sectorReactionWho } from '@/components/MessageReactions'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTouchTooltip } from '@/hooks/use-touch-tooltip'
import {
  type AssignmentLog,
  type Message,
  type MessageStatus,
  type MessageTranscription,
  canQuoteMessage,
  canReactTo,
  changesLabel,
  isHiddenByXet,
  messageChangesId,
  senderPrefix,
} from '@/lib/conversation'
import { formatFileSize, formatMessageTime } from '@/lib/format'
import { forwardedLabel, groupForwardedLabel } from '@/lib/forwarded'
import type { OutboxItem } from '@/lib/message-outbox'
import { cn } from '@/lib/utils'
import { type GalleryPhoto, ImageViewer, usePhotoGallery } from '@/pages/ticket/ImageViewer'
import { isPhotoMessage } from '@/pages/ticket/photo-groups'

const messageStatusLabels: Record<
  MessageStatus,
  { label: string; tone: 'success' | 'warning' | 'danger' | 'neutral' }
> = {
  pending: { label: 'Enviando', tone: 'neutral' },
  sent: { label: 'Enviada', tone: 'neutral' },
  delivered: { label: 'Entregue', tone: 'success' },
  read: { label: 'Lida', tone: 'success' },
  failed: { label: 'Falhou', tone: 'danger' },
}

const messageStatusIcons: Record<MessageStatus, LucideIcon> = {
  pending: Clock,
  sent: Check,
  delivered: CheckCheck,
  read: CheckCheck,
  failed: CircleAlert,
}

const messageStatusTones: Record<MessageStatus, string> = {
  pending: 'text-primary-foreground/70',
  sent: 'text-primary-foreground/70',
  delivered: 'text-primary-foreground/70',
  read: 'text-success-soft',
  failed: 'text-danger',
}

const fileLabels: Record<string, string> = {
  image: 'Imagem',
  video: 'Vídeo',
  audio: 'Áudio',
  document: 'Documento',
}

const imageExtensions: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
}

function imageDownloadName(media: { mimeType: string; fileName: string | null }) {
  if (media.fileName) {
    return media.fileName
  }
  const mimeType = media.mimeType.split(';')[0].trim()
  const extension = imageExtensions[mimeType] ?? mimeType.split('/')[1]
  return `imagem.${extension}`
}

function mediaDownload(
  media: { id: number; mimeType: string; fileName: string | null },
  localSrc?: string,
) {
  const serverSrc = `/api/media/${media.id}`
  const href = media.id > 0 ? `${serverSrc}?download=1` : (localSrc ?? `${serverSrc}?download=1`)
  return { href, name: imageDownloadName(media) }
}

function opensInBrowser(mimeType: string) {
  if (mimeType.startsWith('image/svg')) {
    return false
  }
  return (
    mimeType.startsWith('image/') ||
    mimeType.startsWith('video/') ||
    mimeType.startsWith('audio/') ||
    mimeType === 'application/pdf'
  )
}

function ForwardedLabel({
  label,
  onPrimary,
  className,
}: {
  label: string
  onPrimary: boolean
  className?: string
}) {
  return (
    <p
      data-slot="forwarded-label"
      className={cn(
        'caption flex items-center gap-1 italic',
        onPrimary ? 'text-primary-foreground/85' : 'text-ink-soft',
        className,
      )}
    >
      <Forward strokeWidth={1.7} className="size-[13px] shrink-0" aria-hidden />
      {label}
    </p>
  )
}

function MessageMedia({
  message,
  localSrc,
  photoKey,
}: {
  message: Message
  localSrc?: string
  photoKey: string
}) {
  if (!message.media) {
    return null
  }
  const serverSrc = `/api/media/${message.media.id}`
  const src = localSrc ?? serverSrc
  const actionSrc = message.media.id > 0 ? serverSrc : src
  const download = mediaDownload(message.media, localSrc)
  switch (message.type) {
    case 'image':
      return <ImageViewer photoKey={photoKey} src={src} download={download} />
    case 'sticker':
      return <img src={src} alt="Figurinha" className="size-40 max-w-full object-contain" />
    case 'video':
      return (
        <video
          src={src}
          controls
          preload="metadata"
          aria-label="Vídeo"
          className="max-h-72 max-w-full rounded-(--radius-8) border border-line-soft bg-muted"
        />
      )
    case 'audio':
      return (
        <AudioPlayer
          src={src}
          label="Áudio"
          durationSeconds={message.media.durationSeconds}
          className={message.direction === 'inbound' ? 'w-full' : 'w-72 max-w-full'}
        />
      )
  }
  const fileName = message.media.fileName ?? fileLabels[message.type] ?? 'Arquivo'
  const dot = fileName.lastIndexOf('.')
  const baseName = dot > 0 ? fileName.slice(0, dot) : fileName
  const extension = dot > 0 ? fileName.slice(dot) : ''
  const playable = opensInBrowser(message.media.mimeType)
  const action = cn(
    buttonVariants({ variant: 'ghost', size: 'sm' }),
    'flex-1 rounded-none py-2 text-muted-foreground hover:text-foreground focus-visible:outline-offset-[-3px]',
  )
  return (
    <div
      data-slot="document-card"
      className="flex flex-col overflow-hidden rounded-(--radius-7) border border-line-soft bg-card text-foreground"
    >
      <div className="flex items-center gap-2 px-2.5 py-2">
        <FileText strokeWidth={1.7} className="size-[15px] shrink-0" aria-hidden />
        <span className="flex min-w-0 flex-1" title={fileName}>
          <span className="min-w-0 truncate">{baseName}</span>
          <span className="shrink-0">{extension}</span>
        </span>
        <span className="mono-num caption shrink-0 text-ink-faint">
          {formatFileSize(message.media.sizeBytes)}
        </span>
      </div>

      <div className="flex items-stretch border-t border-line-soft">
        {playable && (
          <a
            href={actionSrc}
            target="_blank"
            rel="noopener"
            aria-label={`Visualizar ${fileName}`}
            title={fileName}
            className={action}
          >
            <Eye strokeWidth={1.7} aria-hidden />
            Visualizar
          </a>
        )}
        <a
          href={download.href}
          download={fileName}
          aria-label={`Baixar ${fileName}`}
          title={fileName}
          className={cn(action, playable && 'border-l border-line-soft')}
        >
          <Download strokeWidth={1.7} aria-hidden />
          Baixar
        </a>
      </div>
    </div>
  )
}

function TranscriptionBlock({
  transcription,
  pending,
  onTranscribe,
}: {
  transcription: MessageTranscription
  pending: boolean
  onTranscribe: () => void
}) {
  const block = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (pending) {
      block.current?.focus({ preventScroll: true })
    }
  }, [pending])
  return (
    <div
      ref={block}
      tabIndex={-1}
      data-slot="audio-transcription"
      className="mt-0.5 flex flex-col gap-1.5 border-t border-line-soft pt-2 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      {transcription.status === 'none' && (
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2.5 self-start text-ink-soft hover:text-foreground"
          disabled={pending}
          onClick={onTranscribe}
        >
          <AudioLines strokeWidth={1.7} aria-hidden />
          Transcrever
        </Button>
      )}
      {(transcription.status === 'pending' || transcription.status === 'processing') && (
        <p
          role="status"
          aria-live="polite"
          className="caption flex items-center gap-2 text-ink-soft"
        >
          {transcription.status === 'pending' ? (
            <>
              <Clock strokeWidth={1.7} className="size-[15px] shrink-0" aria-hidden />
              Na fila
            </>
          ) : (
            <>
              <Loader2
                strokeWidth={1.7}
                className="size-[15px] shrink-0 animate-spin"
                aria-hidden
              />
              Transcrevendo…
            </>
          )}
        </p>
      )}
      {transcription.status === 'done' && (
        <>
          <p className="caption text-ink-faint">Transcrição</p>
          <p className="cursor-text whitespace-pre-wrap break-words select-text">
            {transcription.text}
          </p>
        </>
      )}
      {transcription.status === 'failed' && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <p className="caption flex items-center gap-1.5 text-ink-soft">
            <TriangleAlert
              strokeWidth={1.7}
              className="size-[15px] shrink-0 text-destructive"
              aria-hidden
            />
            Não foi possível transcrever.
          </p>
          <Button variant="outline" size="sm" disabled={pending} onClick={onTranscribe}>
            <RotateCcw strokeWidth={1.7} aria-hidden />
            Tentar de novo
          </Button>
        </div>
      )}
      {transcription.status === 'too_long' && (
        <p className="caption flex items-center gap-1.5 text-ink-soft">
          <TimerOff strokeWidth={1.7} className="size-[15px] shrink-0" aria-hidden />
          Áudio longo demais para transcrever
        </p>
      )}
    </div>
  )
}

const assignmentActions: Record<
  AssignmentLog['action'],
  { icon: LucideIcon; text: (log: AssignmentLog) => string }
> = {
  ticket_started: {
    icon: UserRoundCog,
    text: (log) => `${log.toName} abriu e assumiu o chamado`,
  },
  ticket_assigned: {
    icon: UserRoundCog,
    text: (log) => `${log.toName} assumiu o chamado`,
  },
  ticket_returned: {
    icon: Undo2,
    text: (log) =>
      log.actor?.name === log.fromName
        ? `${log.fromName} devolveu o chamado à fila`
        : `${log.actor?.name ?? 'Sistema'} devolveu à fila o chamado de ${log.fromName}`,
  },
  ticket_pending: {
    icon: CirclePause,
    text: (log) => `${log.actor?.name ?? 'Sistema'} colocou o chamado como pendente`,
  },
  ticket_resumed: {
    icon: CirclePlay,
    text: (log) => `${log.actor?.name ?? 'Sistema'} retomou o chamado`,
  },
  ticket_resumed_by_merge: {
    icon: CirclePlay,
    text: (log) =>
      `${log.actor?.name ?? 'Sistema'} retomou este chamado a partir do ${log.mergedProtocol ?? 'chamado mesclado'}`,
  },
  ticket_merged: {
    icon: Merge,
    text: (log) => `${log.actor?.name ?? 'Sistema'} mesclou este chamado num pendente`,
  },
  ticket_closed: {
    icon: CircleCheck,
    text: (log) => `${log.actor?.name ?? 'Sistema'} encerrou o chamado`,
  },
  ticket_transferred_sector: {
    icon: ArrowRightLeft,
    text: (log) => {
      const who = log.actor?.name ?? 'Sistema'
      return log.fromSectorName
        ? `${who} transferiu o chamado do setor ${log.fromSectorName} para o setor ${log.toSectorName}`
        : `${who} transferiu o chamado para o setor ${log.toSectorName}`
    },
  },
  ticket_cancelled: {
    icon: Ban,
    text: (log) => `${log.actor?.name ?? 'Sistema'} cancelou o chamado`,
  },
  ticket_closed_by_merge: {
    icon: Merge,
    text: (log) => {
      const merged = log.mergedProtocol ? `o atendimento ${log.mergedProtocol}` : 'um atendimento'
      return `${log.actor?.name ?? 'Sistema'} mesclou ${merged} neste chamado`
    },
  },
  ticket_received_closed_merge: {
    icon: Merge,
    text: (log) =>
      `${log.actor?.name ?? 'Sistema'} mesclou o chamado ${log.mergedProtocol ?? 'mesclado'} neste atendimento`,
  },
  ticket_received_pending_merge: {
    icon: Merge,
    text: (log) =>
      `${log.actor?.name ?? 'Sistema'} mesclou o chamado ${log.mergedProtocol ?? 'mesclado'} neste chamado`,
  },
  ticket_corrected: {
    icon: PencilLine,
    text: (log) => `${log.actor?.name ?? 'Sistema'} corrigiu o atendimento`,
  },
  ticket_transferred_user: {
    icon: UserRoundCog,
    text: (log) =>
      log.actor?.name === log.fromName
        ? `${log.fromName} transferiu o chamado para ${log.toName}`
        : `${log.actor?.name ?? 'Sistema'} transferiu o chamado de ${log.fromName} para ${log.toName}`,
  },
}

export function AssignmentEntry({ log, modern = false }: { log: AssignmentLog; modern?: boolean }) {
  const { icon: Icon, text } = assignmentActions[log.action]
  return (
    <li
      aria-label="Registro do chamado"
      className={cn(
        'caption flex items-start gap-1.5 self-center rounded-(--radius-7) border px-2.5 py-1 text-ink-soft',
        modern ? 'border-dashed border-line bg-transparent' : 'border-line-soft bg-muted',
      )}
    >
      <Icon strokeWidth={1.7} className="size-[15px] shrink-0" aria-hidden />
      <span className="min-w-0">
        {text(log)} · <span className="mono-num">{formatMessageTime(log.createdAt)}</span>
        {log.reason &&
          (log.action === 'ticket_cancelled' ||
            log.action === 'ticket_pending' ||
            log.action === 'ticket_closed_by_merge' ||
            log.action === 'ticket_transferred_sector') && (
            <span className="block whitespace-pre-wrap break-words">Motivo: {log.reason}</span>
          )}
      </span>
    </li>
  )
}

type TimelineItem =
  | { kind: 'message'; at: number; message: Message }
  | { kind: 'assignment'; at: number; log: AssignmentLog }
  | { kind: 'outbox'; at: number; item: OutboxItem }

export function timeline(
  messages: Message[],
  logs: AssignmentLog[],
  outbox: OutboxItem[],
): TimelineItem[] {
  const items: TimelineItem[] = [
    ...messages.map((message) => ({
      kind: 'message' as const,
      at: Date.parse(message.sentAt),
      message,
    })),
    ...logs.map((log) => ({ kind: 'assignment' as const, at: Date.parse(log.createdAt), log })),
    ...outbox.map((item) => ({ kind: 'outbox' as const, at: Date.parse(item.createdAt), item })),
  ]
  const rank = (item: TimelineItem) =>
    item.kind === 'assignment' ? 0 : item.kind === 'message' ? 1 : 2
  return items.sort((a, b) => a.at - b.at || rank(a) - rank(b))
}

export function quotedOf(message: Message, byId: Map<number, Message>) {
  return message.quote?.messageId != null ? byId.get(message.quote.messageId) : undefined
}

type OutboxState = 'sending' | 'sent' | 'failed'

const outboxStates: Record<MessageStatus, OutboxState> = {
  pending: 'sending',
  sent: 'sent',
  delivered: 'sent',
  read: 'sent',
  failed: 'failed',
}

function RetryIconSlot() {
  return <span aria-hidden className="-my-2 size-8 shrink-0" />
}

function StatusMark({
  status,
  label,
  tooltipText,
  onOverlay = false,
}: {
  status: MessageStatus
  label: string
  tooltipText: string
  onOverlay?: boolean
}) {
  const tooltip = useTouchTooltip()
  const Icon = messageStatusIcons[status]
  return (
    <Tooltip open={tooltip.open} onOpenChange={tooltip.setOpen}>
      <TooltipTrigger
        delay={0}
        closeOnClick={false}
        render={
          <span
            role="img"
            tabIndex={0}
            aria-label={label}
            data-slot="message-status"
            data-status={status}
            onPointerDown={tooltip.onPointerDown}
            className={cn(
              'inline-grid size-[15px] shrink-0 place-items-center leading-none focus-visible:outline-2 focus-visible:outline-offset-2',
              status === 'failed'
                ? 'outline-focus'
                : onOverlay
                  ? 'outline-on-overlay'
                  : 'outline-primary-foreground',
              onOverlay
                ? status === 'read'
                  ? 'text-success-soft'
                  : status === 'failed'
                    ? 'text-danger'
                    : 'text-on-overlay'
                : messageStatusTones[status],
            )}
          />
        }
      >
        <Icon strokeWidth={1.7} className="size-[15px]" aria-hidden />
      </TooltipTrigger>
      <TooltipContent>{tooltipText}</TooltipContent>
    </Tooltip>
  )
}

function RetryButton({
  reason,
  onRetry,
  retrying,
  tooltip,
}: {
  reason: string | null
  onRetry: () => void
  retrying: boolean
  tooltip: ReturnType<typeof useTouchTooltip>
}) {
  return (
    <Tooltip open={tooltip.open} onOpenChange={tooltip.setOpen}>
      <TooltipTrigger
        delay={0}
        closeOnClick={false}
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={reason ? `Reenviar. ${reason}` : 'Reenviar'}
            disabled={retrying}
            onClick={onRetry}
            onPointerDown={tooltip.onPointerDown}
            className="-my-2 size-8 shrink-0 rounded-(--radius-7) text-danger hover:bg-danger/10"
          >
            <RotateCw strokeWidth={1.7} className="size-[15px]" aria-hidden />
          </Button>
        }
      />
      <TooltipContent>
        {reason ? `${reason} Toque para reenviar.` : 'Toque para reenviar.'}
      </TooltipContent>
    </Tooltip>
  )
}

export function MessageBubble({
  message,
  photoKey,
  canRetry,
  onRetry,
  retrying,
  onReact,
  onReply,
  onEdit,
  onDelete,
  onShowChanges,
  onTranscribe,
  transcribing,
  hideDeleted = false,
  quoted,
  modern = false,
  localSrc,
  local = false,
  contactCardActions,
}: {
  message: Message
  photoKey: string
  canRetry: boolean
  onRetry: () => void
  retrying: boolean
  onReact?: (emoji: string) => void
  onReply?: () => void
  onEdit?: () => void
  onDelete?: () => void
  onShowChanges?: () => void
  onTranscribe?: () => void
  transcribing?: boolean
  hideDeleted?: boolean
  quoted?: Message
  modern?: boolean
  localSrc?: string
  local?: boolean
  contactCardActions?: ContactCardActions
}) {
  const outbound = message.direction === 'outbound'
  const status = message.status && outbound ? messageStatusLabels[message.status] : null
  const state = outbound && message.status ? outboxStates[message.status] : null
  const modernOutbound = modern && outbound && state !== null
  const onPrimary = modernOutbound && state !== 'failed'
  const failed = modernOutbound && state === 'failed'
  const showRetry = failed && !message.deletion && message.origin === 'agent' && canRetry
  const failureReason = message.failureReason
  const failedReason = failed && !showRetry ? failureReason : null
  const statusLabel = failedReason ? `Falhou. ${failedReason}` : (status?.label ?? '')
  const statusTooltip = failedReason || status?.label || ''
  const failureTooltip = useTouchTooltip()
  const hidden = hideDeleted && isHiddenByXet(message)
  const forwardedText = hidden ? null : forwardedLabel(message)
  const author =
    message.origin === 'phone'
      ? 'Enviada fora do sistema'
      : outbound && (!modern || hidden || message.type === 'audio' || message.type === 'contact')
        ? message.author?.name
        : null
  const prefix = outbound && message.origin === 'agent' ? message.body?.match(senderPrefix) : null
  const hasMenu =
    !!onEdit && !!onDelete && !hidden && !message.deletion && message.origin === 'agent'
  const mutedTone = onPrimary ? 'text-primary-foreground' : 'text-ink-soft'
  const preview = !hidden && !outbound ? message.preview : null
  const documentCard = !hidden && message.type === 'document' && message.media !== null
  const wide =
    preview !== null ||
    documentCard ||
    (!hidden && message.type === 'audio' && message.media !== null && !outbound)

  return (
    <li
      id={`message-${message.id}`}
      data-outbox={local ? 'true' : undefined}
      aria-label={outbound ? 'Mensagem enviada' : 'Mensagem recebida'}
      className={cn(
        'group/msg flex max-w-[calc(var(--msg-max)*100%)] flex-col gap-1 [--msg-max:0.78]',
        documentCard && '[--msg-max:0.92] md:[--msg-max:0.78]',
        outbound ? 'items-end self-end' : 'items-start self-start',
      )}
    >
      <div
        className={cn(
          'flex max-w-[calc(100%/var(--msg-max))] items-center gap-1',
          outbound && 'flex-row-reverse',
        )}
      >
        <div
          data-slot="message-bubble"
          data-state={modernOutbound ? state : undefined}
          className={cn(
            'flex min-w-0 flex-col gap-1 rounded-(--radius-12) border',
            wide ? 'w-[21.5rem] max-w-full' : null,
            message.type === 'contact' && !hidden ? 'p-2' : 'px-3 py-2',
            modern
              ? outbound
                ? cn(
                    'rounded-br-(--radius-6)',
                    state === 'failed'
                      ? 'border-danger bg-danger-soft text-ink'
                      : 'border-primary bg-primary text-primary-foreground',
                  )
                : 'rounded-bl-(--radius-6) border-line bg-card'
              : outbound
                ? 'border-accent-soft bg-accent-soft'
                : 'border-line-soft bg-card',
          )}
        >
          {forwardedText && <ForwardedLabel label={forwardedText} onPrimary={onPrimary} />}
          {author && (
            <p
              className={cn(
                'caption font-medium',
                onPrimary ? 'text-primary-foreground' : 'text-ink-soft',
              )}
            >
              {author}
            </p>
          )}
          {hidden && <p className={cn('italic', mutedTone)}>Mensagem excluída no XET</p>}
          {!hidden && message.quote && (
            <QuoteBlock
              quote={message.quote}
              quoted={quoted}
              onPrimary={onPrimary}
              hideDeleted={hideDeleted}
            />
          )}
          {!hidden && <MessageMedia message={message} localSrc={localSrc} photoKey={photoKey} />}
          {!hidden && message.transcription && (
            <TranscriptionBlock
              transcription={message.transcription}
              pending={transcribing ?? false}
              onTranscribe={onTranscribe ?? (() => {})}
            />
          )}
          {!hidden && message.type === 'media_unavailable' && (
            <p className="italic text-ink-soft">Arquivo não pôde ser baixado</p>
          )}
          {preview && <LinkPreviewCard preview={preview} />}
          {hidden ? null : message.type === 'unsupported' ? (
            <p className="italic text-ink-soft">Tipo de mensagem não suportado</p>
          ) : message.type === 'contact' ? (
            message.contactCards && message.contactCards.length > 0 ? (
              <ContactCards cards={message.contactCards} actions={contactCardActions} />
            ) : (
              <p className="italic text-ink-soft">Tipo de mensagem não suportado</p>
            )
          ) : (
            message.body && (
              <p className="whitespace-pre-wrap break-words">
                {prefix ? (
                  <>
                    <strong>{prefix[1]}</strong>
                    {message.body.slice(prefix[0].length) && (
                      <>
                        {'\n'}
                        <MessageText text={message.body.slice(prefix[0].length)} />
                      </>
                    )}
                  </>
                ) : (
                  <MessageText text={message.body} />
                )}
              </p>
            )
          )}
          <div className="flex flex-wrap items-center justify-end gap-2">
            {onShowChanges && (
              <Button
                id={messageChangesId(message.id)}
                variant="ghost"
                size="sm"
                className="h-auto px-1 py-0 caption"
                onClick={onShowChanges}
              >
                <History strokeWidth={1.7} aria-hidden />
                {changesLabel(message)}
              </Button>
            )}
            {modernOutbound &&
              (showRetry ? (
                <RetryButton
                  reason={failureReason}
                  onRetry={onRetry}
                  retrying={retrying}
                  tooltip={failureTooltip}
                />
              ) : (
                <RetryIconSlot />
              ))}
            <span className="inline-flex items-center gap-1">
              <span
                className={cn(
                  'mono-num caption',
                  modern && outbound
                    ? onPrimary
                      ? 'text-primary-foreground'
                      : 'text-ink-soft'
                    : modern
                      ? 'text-ink-soft'
                      : 'text-ink-faint',
                )}
              >
                {formatMessageTime(message.sentAt)}
              </span>
              {modernOutbound && message.status ? (
                <StatusMark
                  status={message.status}
                  label={statusLabel}
                  tooltipText={statusTooltip}
                />
              ) : null}
            </span>
            {message.editedAt && !hidden && (
              <span className={cn('caption font-medium', mutedTone)}>· Editada</span>
            )}
            {message.deletion && !hidden && (
              <span className={cn('caption font-medium', mutedTone)}>· Excluída</span>
            )}
            {status && !modernOutbound ? (
              <Badge data-slot="message-status" tone={status.tone}>
                {status.label}
              </Badge>
            ) : null}
          </div>
          {!modernOutbound && message.status === 'failed' && !message.deletion && (
            <div className="flex flex-wrap items-center justify-end gap-2">
              {message.failureReason && (
                <span className={cn('caption', 'text-danger')}>{message.failureReason}</span>
              )}
              {canRetry && message.origin === 'agent' && (
                <Button size="sm" variant="outline" disabled={retrying} onClick={onRetry}>
                  <RotateCw strokeWidth={1.7} aria-hidden />
                  Reenviar
                </Button>
              )}
            </div>
          )}
        </div>
        {onReact && !hidden && canReactTo(message) && (
          <ReactButton current={message.reactions.sector?.emoji} onReact={onReact} />
        )}
        {hasMenu ? (
          <MessageMenu
            message={message}
            onReply={onReply && canQuoteMessage(message) ? onReply : undefined}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ) : (
          onReply && !hidden && canQuoteMessage(message) && <ReplyButton onReply={onReply} />
        )}
      </div>
      {!hidden && <ReactionChips reactions={message.reactions} outbound={outbound} />}
    </li>
  )
}

export type MessageEntry = {
  kind: 'message'
  key: string
  message: Message
  localSrc?: string
  local?: boolean
  outbox?: OutboxItem
  server?: Message
}

export type ChatEntry = { kind: 'assignment'; log: AssignmentLog } | MessageEntry

export type BubbleActions = {
  canRetry: boolean
  retrying: boolean
  onRetry: () => void
  onReact?: (emoji: string) => void
  onReply?: () => void
  onEdit?: () => void
  onDelete?: () => void
  onShowChanges?: () => void
  onTranscribe?: () => void
  transcribing: boolean
  hideDeleted: boolean
  contactCardActions?: ContactCardActions
}

function photoSrc(entry: MessageEntry) {
  return entry.localSrc ?? `/api/media/${entry.message.media!.id}`
}

function ReactionPill({ emoji, count, label }: { emoji: string; count: number; label: string }) {
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className="inline-flex items-center gap-0.5 rounded-full border border-line-soft bg-card px-1.5 py-px text-[calc(11.5px*var(--text-scale))] font-medium text-foreground shadow-(--shadow)"
    >
      <span aria-hidden>{emoji}</span>
      <span className="mono-num" aria-hidden>
        {count}
      </span>
    </span>
  )
}

function PhotoTile({
  entry,
  actions,
  quoted,
  plus,
  className,
}: {
  entry: MessageEntry
  actions: BubbleActions
  quoted: Message | undefined
  plus?: number
  className?: string
}) {
  const gallery = usePhotoGallery()
  const message = entry.message
  const outbound = message.direction === 'outbound'
  const quote = message.quote ? quoteDisplay(message.quote, quoted, actions.hideDeleted) : null
  const canReplyTo = !!actions.onReply && canQuoteMessage(message)
  const canChange =
    message.origin === 'agent' && !!actions.onEdit && !!actions.onDelete && !message.deletion
  const hasMenu = canReplyTo || canChange
  const canReact = actions.onReact !== undefined && canReactTo(message)
  const reactions = message.reactions
  const reactionPills: { emoji: string; count: number; label: string }[] = []
  const addReaction = (emoji: string, label: string) => {
    const existing = reactionPills.find((pill) => pill.emoji === emoji)
    if (existing) {
      existing.count += 1
      existing.label = `${existing.label}; ${label}`
    } else {
      reactionPills.push({ emoji, count: 1, label })
    }
  }
  if (reactions.customer) {
    addReaction(reactions.customer.emoji, `Cliente reagiu com ${reactions.customer.emoji}`)
  }
  if (reactions.sector) {
    const who = sectorReactionWho(reactions.sector)
    addReaction(reactions.sector.emoji, `Setor reagiu com ${reactions.sector.emoji}, ${who}`)
  }
  const status = outbound && message.status ? messageStatusLabels[message.status] : null

  return (
    <div
      id={`message-${message.id}`}
      data-slot="photo-tile"
      className={cn(
        'group/tile relative min-h-0 min-w-0 overflow-hidden rounded-(--radius-6) bg-muted',
        className,
      )}
    >
      <button
        type="button"
        aria-label="Ampliar imagem"
        onClick={(event) => gallery?.openPhoto(entry.key, event.currentTarget)}
        className="absolute inset-0 block h-full w-full cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-on-overlay"
      >
        <img
          src={photoSrc(entry)}
          alt=""
          draggable={false}
          loading="lazy"
          className="h-full w-full object-cover"
        />
        {plus !== undefined && (
          <span
            aria-hidden
            className="absolute inset-0 flex items-center justify-center bg-(--overlay)/65 p-2 text-[calc(22px*var(--text-scale))] font-semibold text-on-overlay"
          >
            +{plus}
          </span>
        )}
      </button>
      {quote && (
        <span
          role="img"
          aria-label={quote.label}
          title={quote.title}
          className="pointer-events-none absolute top-1 left-1 z-10 inline-grid size-6 place-items-center rounded-full bg-(--overlay)/70 text-on-overlay backdrop-blur-sm"
        >
          <Quote strokeWidth={1.7} className="size-[13px]" aria-hidden />
        </span>
      )}
      {status && message.status && (
        <span className="pointer-events-none absolute right-1 bottom-1 z-10 inline-grid size-5 place-items-center rounded-full bg-(--overlay)/65 backdrop-blur-sm">
          <StatusMark
            status={message.status}
            label={status.label}
            tooltipText={status.label}
            onOverlay
          />
        </span>
      )}
      {reactionPills.length > 0 && (
        <span className="pointer-events-none absolute bottom-1 left-1 z-10 inline-flex flex-wrap items-center gap-1">
          {reactionPills.map((pill) => (
            <ReactionPill
              key={pill.emoji}
              emoji={pill.emoji}
              count={pill.count}
              label={pill.label}
            />
          ))}
        </span>
      )}
      {hasMenu && (
        <MessageMenu
          message={message}
          onReply={canReplyTo ? actions.onReply : undefined}
          onEdit={canChange ? actions.onEdit : undefined}
          onDelete={canChange ? actions.onDelete : undefined}
          horizontal
          visibilityClassName="group-hover/tile:opacity-100 group-focus-within/tile:opacity-100 max-md:opacity-100"
          triggerClassName="absolute top-1 right-1 z-10 size-7 border border-transparent bg-(--overlay)/70 text-on-overlay backdrop-blur-sm hover:bg-(--overlay) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-overlay max-md:size-9"
        />
      )}
      {canReact && actions.onReact && (
        <ReactButton
          current={reactions.sector?.emoji}
          onReact={actions.onReact}
          visibilityClassName="group-hover/tile:opacity-100 group-focus-within/tile:opacity-100 max-md:opacity-100"
          triggerClassName="absolute top-1 right-9 z-10 size-7 border border-transparent bg-(--overlay)/70 text-on-overlay backdrop-blur-sm hover:bg-(--overlay) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-overlay max-md:right-11 max-md:size-9"
        />
      )}
    </div>
  )
}

export function PhotoGroupBubble({
  entries,
  side,
  actionsOf,
  quotedOf,
}: {
  entries: MessageEntry[]
  side: 'inbound' | 'outbound'
  actionsOf: (entry: MessageEntry) => BubbleActions
  quotedOf: (message: Message) => Message | undefined
}) {
  const outbound = side === 'outbound'
  const count = entries.length
  const visible = entries.slice(0, 4)
  const last = entries[count - 1].message
  const forwarded = groupForwardedLabel(entries.map((entry) => entry.message))
  const gridClass =
    count === 2
      ? 'grid-cols-2'
      : count === 3
        ? 'grid-cols-[1.6fr_1fr] grid-rows-2'
        : 'grid-cols-2 grid-rows-2'
  return (
    <li
      aria-label={outbound ? 'Mensagem enviada' : 'Mensagem recebida'}
      className={cn(
        'group/msg flex max-w-[calc(var(--msg-max)*100%)] flex-col gap-1 [--msg-max:0.78]',
        outbound ? 'items-end self-end' : 'items-start self-start',
      )}
    >
      <div
        data-slot="message-bubble"
        data-kind="group"
        className={cn(
          'flex min-w-0 w-[21.5rem] max-w-full flex-col rounded-(--radius-12) border p-1',
          outbound
            ? 'rounded-br-(--radius-6) border-primary bg-primary text-primary-foreground'
            : 'rounded-bl-(--radius-6) border-line bg-card text-foreground',
        )}
      >
        {forwarded && (
          <ForwardedLabel label={forwarded} onPrimary={outbound} className="px-2 pt-1" />
        )}
        <div
          data-slot="photo-group"
          data-count={count}
          role="group"
          aria-label={`Grupo de ${count} fotos`}
          className={cn(
            'grid aspect-[16/10] w-full gap-1 overflow-hidden rounded-(--radius-6)',
            gridClass,
          )}
        >
          {visible.map((entry, index) => (
            <PhotoTile
              key={entry.key}
              entry={entry}
              actions={actionsOf(entry)}
              quoted={quotedOf(entry.message)}
              plus={count > 4 && index === 3 ? count - 4 : undefined}
              className={count === 3 && index === 0 ? 'row-span-2' : undefined}
            />
          ))}
        </div>
        <div className="flex items-center justify-end px-2 pt-1 pb-0.5">
          <span
            className={cn(
              'mono-num caption',
              outbound ? 'text-primary-foreground/85' : 'text-ink-soft',
            )}
          >
            {formatMessageTime(last.sentAt)}
          </span>
        </div>
      </div>
    </li>
  )
}

export function displayedPhotos(entries: ChatEntry[], hideDeleted: boolean): GalleryPhoto[] {
  return entries.flatMap((entry) => {
    if (entry.kind !== 'message') return []
    const message = entry.message
    if (!isPhotoMessage(message)) return []
    if (hideDeleted && isHiddenByXet(message)) return []
    return [
      {
        key: entry.key,
        src: photoSrc(entry),
        download: mediaDownload(message.media!, entry.localSrc),
      },
    ]
  })
}
