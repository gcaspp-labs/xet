import {
  ArrowDown,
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
  Contact,
  Download,
  Eye,
  FileText,
  History,
  Loader2,
  Lock,
  Merge,
  MessagesSquare,
  Mic,
  Paperclip,
  PencilLine,
  Phone,
  Quote,
  RotateCcw,
  RotateCw,
  SendHorizontal,
  TimerOff,
  Trash2,
  TriangleAlert,
  Undo2,
  UserRoundCog,
  X,
  type LucideIcon,
} from 'lucide-react'
import {
  type ChangeEvent,
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
  type ReactNode,
  type TouchEvent,
  type WheelEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useLocation, useParams } from 'react-router'
import { AudioPlayer } from '@/components/AudioPlayer'
import { ContactCards, type ContactCardActions } from '@/components/ContactCards'
import { LinkPreviewCard } from '@/components/LinkPreviewCard'
import { EmojiPicker } from '@/components/EmojiPicker'
import { DeleteMessageDialog, MessageMenu } from '@/components/MessageActions'
import { MessageChangesDialog } from '@/components/MessageChanges'
import { MessageEditor } from '@/components/MessageEditor'
import { MessageText } from '@/components/MessageText'
import { MergeIntoPendingSheet } from '@/components/MergeIntoPendingSheet'
import { MergedIntoLink } from '@/components/MergedIntoLink'
import { DraftQuote, QuoteBlock, ReplyButton, quoteDisplay } from '@/components/MessageQuote'
import { ReactButton, ReactionChips, sectorReactionWho } from '@/components/MessageReactions'
import { CorrectionSheet } from '@/components/CorrectionSheet'
import { SendContactDialog } from '@/components/SendContactDialog'
import { HistorySheet, TicketHistoryList, useHistoryTarget } from '@/components/TicketHistory'
import { PhoneTag } from '@/components/TicketChannel'
import { ContactPhotoButton } from '@/components/ContactPhoto'
import { useTouchTooltip } from '@/hooks/use-touch-tooltip'
import type { HistoryReturnState } from '@/lib/history-return'
import { PhoneCopy } from '@/components/PhoneCopy'
import { Topbar } from '@/components/Topbar'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Empty, EmptyDescription, EmptyMedia } from '@/components/ui/empty'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { type User, useCurrentUser } from '@/lib/auth'
import {
  type AssignmentLog,
  type Correction,
  type CorrectionChange,
  type LegacyLaunch,
  type Message,
  type MessageStatus,
  type MessageTranscription,
  type TicketDetail,
  canQuoteMessage,
  canReactTo,
  changesLabel,
  insertEmojiAtCursor,
  isHiddenByXet,
  messageChanges,
  messageChangesId,
  maxFileSize,
  senderPrefix,
  useAssignments,
  useContactHistory,
  useCorrections,
  useMessages,
  useOrganizationHistory,
  useReactToMessage,
  useRetryMessage,
  useTicket,
  useTicketModules,
  useTranscribeMessage,
} from '@/lib/conversation'
import {
  contactHeading,
  formatAverageTime,
  formatDateTime,
  formatDuration,
  formatFileSize,
  formatMessageTime,
  formatTime,
  organizationLabel,
  ticketStatusLabel,
} from '@/lib/format'
import { ApiError, isNotFound } from '@/lib/api'
import { useRetryLegacyLaunch } from '@/lib/legacy-launch'
import { canCorrect, canResumePending, conducts, worksIn } from '@/lib/permissions'
import { clearDraft, readDraft, saveDraft } from '@/lib/message-draft'
import { type Recording, useVoiceRecorder } from '@/lib/recorder'
import {
  type OutboxItem,
  clearTicketOutbox,
  deleteOutbox,
  isLocalEcho,
  releaseConfirmed,
  retryOutbox,
  sendNow,
  syncConfirmed,
  useOutbox,
} from '@/lib/message-outbox'
import { outboxMessage } from '@/lib/outbox-message'
import { parseTicketId } from '@/lib/tickets'
import { cn } from '@/lib/utils'
import NotFoundPage from '@/pages/NotFoundPage'
import {
  type GalleryPhoto,
  ImageViewer,
  PhotoGalleryProvider,
  usePhotoGallery,
} from '@/pages/ticket/ImageViewer'
import { groupPhotoItems, isPhotoMessage } from '@/pages/ticket/photo-groups'
import { useTicketView } from '@/pages/ticket/useTicketView'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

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

const backToList = { to: '/atendimentos', label: 'Voltar à lista' }

const NEAR_END_PX = 48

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

function needsRegistration(ticket: TicketDetail) {
  return ticket.status !== 'closed' && ticket.status !== 'pending' && !ticket.contact.registered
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

function AssignmentEntry({ log, modern = false }: { log: AssignmentLog; modern?: boolean }) {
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

function timeline(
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

function quotedOf(message: Message, byId: Map<number, Message>) {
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

function MessageBubble({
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

type MessageEntry = {
  kind: 'message'
  key: string
  message: Message
  localSrc?: string
  local?: boolean
  outbox?: OutboxItem
  server?: Message
}

type ChatEntry = { kind: 'assignment'; log: AssignmentLog } | MessageEntry

type BubbleActions = {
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

function PhotoGroupBubble({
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

function displayedPhotos(entries: ChatEntry[], hideDeleted: boolean): GalleryPhoto[] {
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

type Attachments = ReturnType<typeof useAttachments>

function useAttachments(ticketId: number, enabled: boolean) {
  const recorder = useVoiceRecorder()
  const { recording, cancel, setError, stop } = recorder
  const [file, setFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [voice, setVoice] = useState<Recording | null>(null)
  const voiceRef = useRef<Recording | null>(null)
  const shownTicketId = useRef(ticketId)
  useLayoutEffect(() => {
    shownTicketId.current = ticketId
  }, [ticketId])

  const changeVoice = useCallback((recording: Recording | null) => {
    if (voiceRef.current) {
      URL.revokeObjectURL(voiceRef.current.url)
    }
    voiceRef.current = recording
    setVoice(recording)
  }, [])

  const reset = useCallback(() => {
    setFile(null)
    setFileError(null)
    setError(null)
    changeVoice(null)
  }, [changeVoice, setError])

  const attachedTicketId = useRef(ticketId)
  useLayoutEffect(() => {
    if (attachedTicketId.current === ticketId) return
    attachedTicketId.current = ticketId
    reset()
    if (recording) cancel()
  }, [ticketId, recording, cancel, reset])

  const lastEnabled = useRef(enabled)
  useLayoutEffect(() => {
    if (lastEnabled.current === enabled) return
    lastEnabled.current = enabled
    if (enabled) return
    reset()
    cancel()
  }, [enabled, cancel, reset])

  const attach = useCallback((chosen: File) => {
    if (chosen.size > maxFileSize) {
      setFileError('O arquivo passa de 16 MB. Escolha um arquivo menor.')
      return
    }
    setFileError(null)
    setFile(chosen)
  }, [])

  const clearFile = useCallback(() => setFile(null), [])

  const clearError = useCallback(() => setFileError(null), [])

  const finishRecording = useCallback(async () => {
    const at = ticketId
    const stopped = await stop()
    if (shownTicketId.current !== at) {
      if (stopped) URL.revokeObjectURL(stopped.url)
      return
    }
    if (stopped && stopped.blob.size > maxFileSize) {
      URL.revokeObjectURL(stopped.url)
      setError('O áudio passa de 16 MB. Grave um áudio mais curto.')
      return
    }
    changeVoice(stopped)
  }, [ticketId, stop, setError, changeVoice])

  return {
    file,
    fileError,
    voice,
    recorder,
    recording,
    attach,
    clearFile,
    clearError,
    changeVoice,
    finishRecording,
    accepting: !recording && voice === null,
  }
}

function Composer({
  ticketId,
  userId,
  quoted,
  onCancelQuote,
  attachments,
  editing,
  onStopEditing,
  onSent,
}: {
  ticketId: number
  userId: number
  onSent: () => void
  editing: Message | null
  onStopEditing: () => void
  attachments: Attachments
  quoted: Message | null
  onCancelQuote: () => void
}) {
  const queryClient = useQueryClient()
  const { file, fileError, voice, recorder } = attachments
  const [text, setText] = useState(() => readDraft(userId, ticketId))
  const [textTicketId, setTextTicketId] = useState(ticketId)
  const [contactOpen, setContactOpen] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const messageInput = useRef<HTMLTextAreaElement>(null)

  if (textTicketId !== ticketId) {
    setTextTicketId(ticketId)
    setText(readDraft(userId, ticketId))
  }

  useEffect(() => {
    const input = messageInput.current
    if (input && input.value) {
      input.setSelectionRange(input.value.length, input.value.length)
    }
  }, [ticketId])

  const quotedId = quoted?.id
  useEffect(() => {
    if (quotedId !== undefined) messageInput.current?.focus()
  }, [quotedId])

  const insertEmoji = (emoji: string) =>
    insertEmojiAtCursor(messageInput.current, text, emoji, changeText)

  const changeText = (value: string) => {
    setText(value)
    saveDraft(userId, ticketId, value)
  }

  const chooseFile = (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = event.target.files?.[0] ?? null
    event.target.value = ''
    if (chosen) attachments.attach(chosen)
  }

  const onPaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const pasted = event.clipboardData.files[0]
    if (!pasted) return
    event.preventDefault()
    attachments.attach(pasted)
  }

  const editingId = editing?.id
  const wasEditing = useRef(false)
  useEffect(() => {
    if (editingId !== undefined) {
      wasEditing.current = true
    } else if (wasEditing.current) {
      wasEditing.current = false
      messageInput.current?.focus()
    }
  }, [editingId])

  const wasContactOpen = useRef(false)
  useEffect(() => {
    if (contactOpen) {
      wasContactOpen.current = true
      return
    }
    if (!wasContactOpen.current) {
      return
    }
    wasContactOpen.current = false
    const frame = requestAnimationFrame(() => messageInput.current?.focus())
    return () => cancelAnimationFrame(frame)
  }, [contactOpen])

  const submit = () => {
    const body = text.trim()
    if (!body && !file && !voice) {
      return
    }
    const quotedMessageId = quoted?.id
    sendNow({
      ticketId,
      userId,
      body: voice ? '' : body,
      file,
      voice: voice?.blob,
      voiceSeconds: voice?.seconds,
      quotedMessageId,
      queryClient,
    })
    changeText('')
    attachments.clearFile()
    attachments.changeVoice(null)
    onCancelQuote()
    onSent()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      submit()
    }
  }

  const error = fileError ?? recorder.error

  return (
    <div className="flex flex-col gap-2 border-t border-line-soft p-3">
      {error && !editing && (
        <Alert variant="warning">
          <CircleAlert strokeWidth={1.7} aria-hidden />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {editing ? (
        <MessageEditor
          key={editing.id}
          message={editing}
          ticketId={ticketId}
          hasDraft={!!(text.trim() || file || voice || recorder.recording || quoted)}
          onDone={onStopEditing}
        />
      ) : null}
      {!editing && quoted && <DraftQuote message={quoted} onCancel={onCancelQuote} />}
      {!editing && file && !voice && (
        <div className="flex items-center gap-2 self-start rounded-(--radius-7) border border-line-soft bg-card px-2.5 py-1.5">
          <Paperclip strokeWidth={1.7} className="size-[15px]" aria-hidden />
          <span className="max-w-[240px] truncate">{file.name}</span>
          <span className="mono-num caption text-ink-faint">{formatFileSize(file.size)}</span>
          <Button
            size="icon"
            variant="ghost"
            aria-label="Remover arquivo"
            onClick={attachments.clearFile}
          >
            <X strokeWidth={1.7} aria-hidden />
          </Button>
        </div>
      )}
      {editing ? null : recorder.recording ? (
        <div role="status" aria-label="Gravação de áudio" className="flex items-center gap-2">
          <span className="size-2 rounded-full bg-danger" aria-hidden />
          <span className="flex-1">
            Gravando{' '}
            <span className="mono-num text-ink-soft">{formatDuration(recorder.elapsed)}</span>
          </span>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Cancelar gravação"
            onClick={recorder.cancel}
          >
            <Trash2 strokeWidth={1.7} aria-hidden />
          </Button>
          <Button size="icon" aria-label="Concluir gravação" onClick={attachments.finishRecording}>
            <Check strokeWidth={1.7} aria-hidden />
          </Button>
        </div>
      ) : voice ? (
        <div className="flex items-center gap-2">
          <AudioPlayer
            src={voice.url}
            label="Áudio gravado"
            durationSeconds={voice.seconds}
            className="flex-1"
          />
          <Button
            variant="ghost"
            size="icon"
            aria-label="Descartar áudio"
            onClick={() => attachments.changeVoice(null)}
          >
            <Trash2 strokeWidth={1.7} aria-hidden />
          </Button>
          <Button size="icon" aria-label="Enviar áudio" onClick={submit}>
            <SendHorizontal strokeWidth={1.7} aria-hidden />
          </Button>
        </div>
      ) : (
        <div className="flex items-end gap-2">
          <input
            ref={fileInput}
            type="file"
            className="hidden"
            aria-label="Arquivo para enviar"
            onChange={chooseFile}
          />
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button variant="ghost" size="icon" aria-label="Anexar arquivo" />}
            >
              <Paperclip strokeWidth={1.7} aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" className="min-w-40">
              <DropdownMenuItem onClick={() => fileInput.current?.click()}>
                <Paperclip strokeWidth={1.7} aria-hidden />
                Arquivo
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setContactOpen(true)}>
                <Contact strokeWidth={1.7} aria-hidden />
                Contato
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <EmojiPicker onSelect={insertEmoji} returnFocus={messageInput} />
          <Textarea
            ref={messageInput}
            aria-label={file ? 'Legenda do arquivo' : 'Mensagem'}
            placeholder={file ? 'Legenda (opcional)' : 'Escreva a mensagem'}
            rows={1}
            className="max-h-40 min-h-9"
            value={text}
            onChange={(event) => changeText(event.target.value)}
            onKeyDown={onKeyDown}
            onPaste={onPaste}
          />
          {!text.trim() && !file ? (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Gravar áudio"
              onClick={() => {
                attachments.clearError()
                void recorder.start()
              }}
            >
              <Mic strokeWidth={1.7} aria-hidden />
            </Button>
          ) : (
            <Button size="icon" aria-label="Enviar mensagem" onClick={submit}>
              <SendHorizontal strokeWidth={1.7} aria-hidden />
            </Button>
          )}
        </div>
      )}
      {contactOpen && (
        <SendContactDialog
          ticketId={ticketId}
          quotedMessageId={quoted?.id}
          onSent={() => {
            onCancelQuote()
            onSent()
          }}
          onClose={() => setContactOpen(false)}
        />
      )}
    </div>
  )
}

function DropOverlay() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none absolute inset-0 z-50 rounded-[inherit] bg-accent-soft p-2"
    >
      <div className="flex h-full flex-col items-center justify-center gap-3 rounded-(--radius-8) border-2 border-dashed border-primary text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Paperclip strokeWidth={1.7} className="size-6" aria-hidden />
        </span>
        <p className="title-drawer text-accent-strong">Solte para anexar</p>
        <p className="caption text-ink-soft">Um arquivo por vez, até 16 MB.</p>
      </div>
    </div>
  )
}

export function ConversationCard({
  ticket,
  user,
  onRegister,
  onResumePending,
  modern = false,
  className,
}: {
  ticket: TicketDetail
  user: User
  onRegister: () => void
  onResumePending: () => void
  modern?: boolean
  className?: string
}) {
  const { data: messages = [] } = useMessages(ticket.id)
  const { data: logs = [] } = useAssignments(ticket.id)
  const queryClient = useQueryClient()
  const outbox = useOutbox(user.id, ticket.id)
  const retry = useRetryMessage(ticket.id)
  const react = useReactToMessage(ticket.id)
  const transcribe = useTranscribeMessage(ticket.id)
  const list = useRef<HTMLDivElement>(null)
  const canReply = conducts(ticket, user)
  const contactCardActions = useMemo<ContactCardActions>(
    () => ({ sectorId: ticket.sector.id, userId: user.id, canStart: worksIn(ticket, user) }),
    [ticket, user],
  )
  const pendings = ticket.pendingTickets ?? []
  const showPendingNotice =
    (ticket.status === 'in_progress' || ticket.status === 'queued') && pendings.length > 0
  const canResumePendingNow = canResumePending(ticket, user)
  useEffect(() => {
    if (!canReply) {
      clearDraft(user.id, ticket.id)
      clearTicketOutbox(ticket.id)
    }
  }, [canReply, user.id, ticket.id])
  const [quoting, setQuoting] = useState<number | null>(null)
  const [quotingTicketId, setQuotingTicketId] = useState(ticket.id)
  if (quotingTicketId !== ticket.id) {
    setQuotingTicketId(ticket.id)
    setQuoting(null)
  }
  if (!canReply && quoting !== null) setQuoting(null)
  const byId = useMemo(() => new Map(messages.map((m) => [m.id, m])), [messages])
  useEffect(() => {
    syncConfirmed(user.id, ticket.id, messages)
  }, [messages, user.id, ticket.id])
  useEffect(() => {
    return () => releaseConfirmed(user.id, ticket.id)
  }, [user.id, ticket.id])
  const shownMessages = useMemo(() => {
    const confirmed = new Set(
      outbox.filter((item) => item.serverId !== undefined).map((item) => item.serverId!),
    )
    const claimed = new Set<string>()
    return messages.filter(
      (message) => !confirmed.has(message.id) && !isLocalEcho(message, user.id, ticket.id, claimed),
    )
  }, [messages, outbox, user.id, ticket.id])
  const entries = useMemo<ChatEntry[]>(
    () =>
      timeline(shownMessages, logs, outbox).map((item) => {
        if (item.kind === 'assignment') return { kind: 'assignment' as const, log: item.log }
        if (item.kind === 'outbox') {
          const local = item.item
          const server = local.serverId !== undefined ? byId.get(local.serverId) : undefined
          const message = server ?? outboxMessage(local, ticket.id, user, byId)
          return {
            kind: 'message' as const,
            key: `outbox-${local.requestId}`,
            message,
            localSrc: local.url,
            local: true,
            outbox: local,
            server,
          }
        }
        return {
          kind: 'message' as const,
          key: `message-${item.message.id}`,
          message: item.message,
          server: item.message,
        }
      }),
    [shownMessages, logs, outbox, byId, ticket.id, user],
  )
  const [localDeleting, setLocalDeleting] = useState<OutboxItem | null>(null)
  const [localDeletingTicketId, setLocalDeletingTicketId] = useState(ticket.id)
  if (localDeletingTicketId !== ticket.id) {
    setLocalDeletingTicketId(ticket.id)
    setLocalDeleting(null)
  }
  const quotedDraft = canReply && quoting !== null ? (byId.get(quoting) ?? null) : null
  if (quotedDraft && isHiddenByXet(quotedDraft)) setQuoting(null)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [changingTicketId, setChangingTicketId] = useState(ticket.id)
  if (changingTicketId !== ticket.id) {
    setChangingTicketId(ticket.id)
    setEditingId(null)
    setDeletingId(null)
  }
  const changeable = (id: number | null) => {
    const message = id === null || !canReply ? undefined : byId.get(id)
    return message && messageChanges(message) ? message : null
  }
  const editing = changeable(editingId)
  const deleting = changeable(deletingId)
  if (editingId !== null && !editing && messages.length > 0) setEditingId(null)
  if (deletingId !== null && !deleting && messages.length > 0) setDeletingId(null)

  const attachments = useAttachments(ticket.id, canReply)
  const { recording, finishRecording } = attachments
  const beginEdit = useCallback(
    (messageId: number) => {
      if (recording) void finishRecording()
      setEditingId(messageId)
    },
    [recording, finishRecording],
  )
  const actionsOf = (entry: MessageEntry): BubbleActions => {
    const { message, local, outbox: localItem, server } = entry
    const isServer = !local || Boolean(server)

    const onRetry = () => {
      if (!localItem) return retry.mutate(message.id)
      if (localItem.serverId !== undefined) return retry.mutate(localItem.serverId)
      return retryOutbox(user.id, ticket.id, localItem.requestId, queryClient)
    }
    const onReact =
      isServer && canReply
        ? (emoji: string) => react.mutate({ messageId: message.id, emoji, actor: user })
        : undefined
    const onReply = isServer && canReply ? () => setQuoting(message.id) : undefined

    let onEdit: BubbleActions['onEdit']
    let onDelete: BubbleActions['onDelete']
    if (localItem && !server) {
      onEdit = localItem.status === 'confirmed' ? undefined : () => {}
      if (localItem.status === 'failed') onDelete = () => setLocalDeleting(localItem)
      else if (localItem.status === 'sending') onDelete = () => {}
      else onDelete = undefined
    } else {
      onEdit = canReply ? () => beginEdit(message.id) : undefined
      onDelete = canReply ? () => setDeletingId(message.id) : undefined
    }

    const onTranscribe = localItem && !server ? undefined : () => transcribe.mutate(message.id)
    const transcribeId = localItem ? server?.id : message.id
    const transcribing =
      transcribeId !== undefined && transcribe.isPending && transcribe.variables === transcribeId

    return {
      canRetry: canReply,
      retrying: retry.isPending,
      onRetry,
      onReact,
      onReply,
      onEdit,
      onDelete,
      onTranscribe,
      transcribing,
      hideDeleted: true,
      contactCardActions,
    }
  }
  const photos = useMemo(() => displayedPhotos(entries, true), [entries])
  const rows = useMemo(
    () =>
      groupPhotoItems<ChatEntry, MessageEntry>(
        entries,
        (entry) => entry.message,
        (entry): entry is MessageEntry => entry.kind === 'message',
        true,
      ),
    [entries],
  )

  const depth = useRef(0)
  const [dragging, setDragging] = useState(false)
  const hasFiles = (event: DragEvent) => event.dataTransfer.types.includes('Files')
  const accepting = () => canReply && editing === null && attachments.accepting
  const dropProps = {
    onDragEnter: (event: DragEvent) => {
      if (!hasFiles(event) || !accepting()) return
      event.preventDefault()
      depth.current += 1
      setDragging(true)
    },
    onDragOver: (event: DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault()
      event.dataTransfer.dropEffect = accepting() ? 'copy' : 'none'
    },
    onDragLeave: () => {
      depth.current = Math.max(0, depth.current - 1)
      if (depth.current === 0) setDragging(false)
    },
    onDrop: (event: DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault()
      depth.current = 0
      setDragging(false)
      const dropped = event.dataTransfer.files[0]
      if (dropped && accepting()) attachments.attach(dropped)
    },
  }

  const [following, setFollowing] = useState(true)
  const [missed, setMissed] = useState(0)
  const followingRef = useRef(true)
  const follow = (value: boolean) => {
    followingRef.current = value
    setFollowing(value)
  }
  const seen = useRef<{ ticket: number; newest: number | null }>({
    ticket: ticket.id,
    newest: null,
  })
  const settling = useRef(false)
  const settleTimer = useRef<number | null>(null)
  const lastTop = useRef(0)
  const scrollHeight = useRef(0)
  const manualUp = useRef(false)
  const seededTicket = useRef<number | null>(null)
  useLayoutEffect(() => {
    const element = list.current
    if (!element || seededTicket.current === ticket.id) return
    seededTicket.current = ticket.id
    lastTop.current = element.scrollTop
    scrollHeight.current = element.scrollHeight
  }, [ticket.id])
  const stopSettling = () => {
    settling.current = false
    if (settleTimer.current !== null) {
      window.clearTimeout(settleTimer.current)
      settleTimer.current = null
    }
  }
  const distanceToEnd = (element: HTMLElement) =>
    element.scrollHeight - element.scrollTop - element.clientHeight
  useEffect(() => stopSettling, [])
  const scrollToEnd = (smooth: boolean) => {
    const element = list.current
    if (!element) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    stopSettling()
    settling.current = smooth && !reducedMotion
    if (settling.current) {
      settleTimer.current = window.setTimeout(() => {
        stopSettling()
        const current = list.current
        if (current && distanceToEnd(current) > NEAR_END_PX) {
          follow(false)
        }
      }, 1000)
    }
    element.scrollTo({
      top: element.scrollHeight,
      behavior: settling.current ? 'smooth' : 'auto',
    })
  }
  const onWheel = (event: WheelEvent) => {
    if (event.deltaY < 0) manualUp.current = true
    else if (event.deltaY > 0) manualUp.current = false
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowUp' || event.key === 'PageUp' || event.key === 'Home') {
      manualUp.current = true
    } else if (event.key === 'ArrowDown' || event.key === 'PageDown' || event.key === 'End') {
      manualUp.current = false
    }
  }
  const touchY = useRef<number | null>(null)
  const onTouchStart = (event: TouchEvent) => {
    touchY.current = event.touches[0]?.clientY ?? null
  }
  const onTouchMove = (event: TouchEvent) => {
    const y = event.touches[0]?.clientY
    if (y == null || touchY.current == null) return
    if (y > touchY.current + 2) manualUp.current = true
    else if (y < touchY.current - 2) manualUp.current = false
    touchY.current = y
  }
  const onScroll = () => {
    const element = list.current
    if (!element) return
    const top = element.scrollTop
    const height = element.scrollHeight
    const distance = distanceToEnd(element)
    const movingUp = top < lastTop.current - 1
    const heightChanged = height !== scrollHeight.current
    lastTop.current = top
    scrollHeight.current = height
    const end = distance <= NEAR_END_PX
    if (settling.current && movingUp) {
      stopSettling()
      follow(false)
      return
    }
    if (end) stopSettling()
    if (end || settling.current) {
      follow(true)
      setMissed(0)
    } else if (manualUp.current || !heightChanged) {
      follow(false)
    }
  }
  useEffect(() => {
    const element = list.current
    const newest = messages.reduce((max, message) => Math.max(max, message.id), 0)
    if (seen.current.ticket !== ticket.id) {
      seen.current = { ticket: ticket.id, newest: null }
      follow(true)
      setMissed(0)
    }
    const before = seen.current.newest
    if (before === null) {
      seen.current.newest = newest || null
      if (newest > 0) element?.scrollTo({ top: element.scrollHeight })
      return
    }
    seen.current.newest = newest
    if (newest <= before) return
    if (following) {
      element?.scrollTo({ top: element.scrollHeight })
    } else {
      setMissed((count) => count + messages.filter((message) => message.id > before).length)
    }
  }, [messages, ticket.id, following])
  useEffect(() => {
    if (following && !settling.current) list.current?.scrollTo({ top: list.current.scrollHeight })
  }, [logs.length, following])
  useEffect(() => {
    const element = list.current
    const content = element?.firstElementChild
    if (!element || !content) return
    const observer = new ResizeObserver(() => {
      if (followingRef.current) {
        element.scrollTop = element.scrollHeight
        setMissed(0)
      }
    })
    observer.observe(content)
    return () => observer.disconnect()
  }, [ticket.id, messages.length, logs.length, outbox.length])

  let notice: string | null = null
  if (ticket.status === 'pending') {
    notice = null
  } else if (ticket.status === 'closed') {
    notice = ticket.closureType === 'cancelled' ? 'Chamado cancelado.' : 'Chamado encerrado.'
  } else if (!ticket.assignee) {
    notice = ticket.previous
      ? `Transferido de ${ticket.previous.sectorName}. Assuma o chamado e envie a primeira mensagem ao cliente.`
      : 'Chamado na fila. Assuma o chamado para responder.'
  } else if (!canReply) {
    notice = `Chamado com ${ticket.assignee.name}. Peça a transferência para responder.`
  }

  return (
    <PhotoGalleryProvider photos={photos}>
      <Card
        role="region"
        aria-label="Conversa"
        className={cn(
          'relative h-[70dvh] lg:h-[calc(100dvh-150px-var(--header-height))]',
          className,
        )}
        {...dropProps}
      >
        {canReply && dragging && <DropOverlay />}
        {showPendingNotice && (
          <div className="border-b border-line-soft p-3">
            <Alert variant="warning">
              <CirclePause strokeWidth={1.7} aria-hidden />
              <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  Este contato tem {pendings.length}{' '}
                  {pendings.length === 1 ? 'chamado pendente' : 'chamados pendentes'}.
                  {ticket.status === 'queued' && ' Assuma o chamado para retomar o pendente.'}
                  {ticket.status === 'in_progress' &&
                    !canResumePendingNow &&
                    ' Só quem atende este chamado pode retomar o pendente.'}
                </span>
                {canResumePendingNow && (
                  <Button variant="outline" size="sm" onClick={onResumePending}>
                    <CirclePlay strokeWidth={1.7} aria-hidden />
                    Retomar chamado
                  </Button>
                )}
              </AlertDescription>
            </Alert>
          </div>
        )}
        {needsRegistration(ticket) && (
          <div className="border-b border-line-soft p-3">
            <Alert variant="warning">
              <CircleAlert strokeWidth={1.7} aria-hidden />
              <AlertDescription className="flex flex-col items-start gap-2">
                Contato não cadastrado. Cadastre o contato e vincule-o a um órgão antes de encerrar.
                <Button variant="outline" size="sm" onClick={onRegister}>
                  Cadastrar contato
                </Button>
              </AlertDescription>
            </Alert>
          </div>
        )}
        <div className="relative flex min-h-0 flex-1 flex-col">
          <div
            ref={list}
            onScroll={onScroll}
            onWheel={onWheel}
            onKeyDown={onKeyDown}
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            className={cn(
              'flex-1 overflow-y-auto px-4 py-4',
              modern && 'border-y border-line-soft bg-background [[data-contrast=high]_&]:bg-muted',
            )}
          >
            {rows.length > 0 ? (
              <ol className="flex flex-col gap-2">
                {rows.map((row) => {
                  if (row.kind === 'group') {
                    return (
                      <PhotoGroupBubble
                        key={`group-${row.items[0].key}`}
                        entries={row.items}
                        side={row.side}
                        actionsOf={actionsOf}
                        quotedOf={(message) => quotedOf(message, byId)}
                      />
                    )
                  }
                  const item = row.item
                  if (item.kind === 'assignment') {
                    return (
                      <AssignmentEntry key={`log-${item.log.id}`} log={item.log} modern={modern} />
                    )
                  }
                  const actions = actionsOf(item)
                  return (
                    <MessageBubble
                      key={item.key}
                      message={item.message}
                      photoKey={item.key}
                      quoted={quotedOf(item.message, byId)}
                      modern={modern}
                      canRetry={actions.canRetry}
                      retrying={actions.retrying}
                      onRetry={actions.onRetry}
                      onReact={actions.onReact}
                      onReply={actions.onReply}
                      onEdit={actions.onEdit}
                      onDelete={actions.onDelete}
                      onTranscribe={actions.onTranscribe}
                      transcribing={actions.transcribing}
                      localSrc={item.localSrc}
                      local={item.local}
                      hideDeleted
                      contactCardActions={contactCardActions}
                    />
                  )
                })}
              </ol>
            ) : (
              <Empty>
                <EmptyMedia>
                  <MessagesSquare strokeWidth={1.7} aria-hidden />
                </EmptyMedia>
                <EmptyDescription>Nenhuma mensagem.</EmptyDescription>
              </Empty>
            )}
          </div>
          {!following && (
            <div className="pointer-events-none absolute right-4 bottom-4 z-10">
              <Button
                variant="outline"
                size="icon"
                aria-label={
                  missed > 0
                    ? `Ir para a última mensagem, ${missed} ${missed === 1 ? 'nova' : 'novas'}`
                    : 'Ir para a última mensagem'
                }
                title="Ir para a última mensagem"
                onClick={() => {
                  manualUp.current = false
                  scrollToEnd(true)
                  follow(true)
                  setMissed(0)
                }}
                className="pointer-events-auto size-9 rounded-full border-line bg-card shadow-(--shadow) hover:border-ink-faint"
              >
                <ArrowDown strokeWidth={1.7} className="size-[17px]" aria-hidden />
                {missed > 0 && (
                  <span
                    aria-hidden
                    className="mono-num absolute -top-1.5 -right-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-card bg-primary px-1 text-2xs leading-none font-medium text-primary-foreground"
                  >
                    {missed > 99 ? '99+' : missed}
                  </span>
                )}
              </Button>
            </div>
          )}
        </div>
        {retry.error && (
          <div className="px-3 pb-2">
            <Alert variant="warning">
              <CircleAlert strokeWidth={1.7} aria-hidden />
              <AlertDescription>{retry.error.message}</AlertDescription>
            </Alert>
          </div>
        )}
        {deleting && (
          <DeleteMessageDialog
            key={deleting.id}
            message={deleting}
            ticketId={ticket.id}
            onClose={() => setDeletingId(null)}
          />
        )}
        {localDeleting && (
          <DeleteMessageDialog
            key={`local-${localDeleting.requestId}`}
            message={outboxMessage(localDeleting, ticket.id, user, byId)}
            ticketId={ticket.id}
            onClose={() => setLocalDeleting(null)}
            onDeleteLocal={
              localDeleting.serverId === undefined
                ? () => deleteOutbox(user.id, ticket.id, localDeleting.requestId)
                : undefined
            }
          />
        )}
        {canReply ? (
          <Composer
            ticketId={ticket.id}
            userId={user.id}
            attachments={attachments}
            quoted={quotedDraft && !isHiddenByXet(quotedDraft) ? quotedDraft : null}
            onCancelQuote={() => setQuoting(null)}
            editing={editing}
            onStopEditing={() => setEditingId(null)}
            onSent={() => {
              manualUp.current = false
              follow(true)
              setMissed(0)
              scrollToEnd(false)
            }}
          />
        ) : ticket.status === 'pending' ? (
          <div
            role="status"
            aria-label="Somente leitura"
            className="caption flex shrink-0 items-center gap-2 border-t border-line-soft px-4 py-3 text-ink-soft"
          >
            <Lock strokeWidth={1.7} className="size-[15px] shrink-0" aria-hidden />
            <span>Somente leitura. Retome o chamado para responder ao contato.</span>
          </div>
        ) : (
          notice && (
            <div className="border-t border-line-soft p-3">
              <Alert variant="warning">
                <CircleAlert strokeWidth={1.7} aria-hidden />
                <AlertDescription>{notice}</AlertDescription>
              </Alert>
            </div>
          )
        )}
      </Card>
    </PhotoGalleryProvider>
  )
}

type ShownField = Exclude<CorrectionChange['field'], 'spoke_with'>

const correctionFields: Record<ShownField, string> = {
  subject: 'Assunto',
  resolution: 'Resolução',
  organization: 'Órgão',
  modules: 'Módulos',
  started_at: 'Início',
  ended_at: 'Fim',
}

type ShownChange = CorrectionChange & { field: ShownField }

function isShown(change: CorrectionChange): change is ShownChange {
  return change.field !== 'spoke_with'
}

function correctionValue(field: ShownField, value: CorrectionChange['from']) {
  if (value === null || value.length === 0) {
    return 'Não informado'
  }
  if (Array.isArray(value)) {
    return value.join(', ')
  }
  return field === 'started_at' || field === 'ended_at' ? formatDateTime(value) : value
}

function CorrectionHistory({ corrections: all }: { corrections: Correction[] }) {
  const corrections = all
    .map((c) => ({ ...c, changes: c.changes.filter(isShown) }))
    .filter((c) => c.changes.length > 0)
  return (
    <section>
      <h3 className="overline text-ink-soft">Histórico de alterações</h3>
      {corrections.length === 0 ? (
        <p className="caption text-ink-faint">Nenhuma correção.</p>
      ) : (
        <ol aria-label="Histórico de alterações" className="mt-1 flex flex-col gap-2">
          {corrections.map((correction) => (
            <li
              key={correction.id}
              className="rounded-(--radius-7) border border-line-soft bg-card px-3 py-2"
            >
              <p className="caption text-ink-faint">
                {correction.actor?.name ?? 'Sistema'} ·{' '}
                <span className="mono-num">{formatDateTime(correction.createdAt)}</span>
              </p>
              <p className="whitespace-pre-wrap break-words">Motivo: {correction.reason}</p>
              <dl className="mt-1 flex flex-col gap-1">
                {correction.changes.map((change) => (
                  <div key={change.field}>
                    <dt className="label text-ink-soft">{correctionFields[change.field]}</dt>
                    <dd className="caption break-words">
                      <span className="text-ink-faint line-through">
                        {correctionValue(change.field, change.from)}
                      </span>{' '}
                      → {correctionValue(change.field, change.to)}
                    </dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

const launchBand: Record<
  LegacyLaunch['status'],
  {
    label: string
    tone: 'success' | 'danger' | 'neutral'
    icon: LucideIcon
    band: string
    caption: (launch: LegacyLaunch) => ReactNode
  }
> = {
  failed: {
    label: 'Erro',
    tone: 'danger',
    icon: CircleAlert,
    band: 'bg-danger-soft text-danger',
    caption: (launch) => launch.errorReason ?? 'O lançamento falhou. Tente de novo.',
  },
  launched: {
    label: 'Lançado',
    tone: 'success',
    icon: CircleCheck,
    band: 'bg-success-soft text-success',
    caption: (launch) => (
      <>
        nº <span className="mono-num">{launch.legacyNumber}</span> em{' '}
        <span className="mono-num">
          {launch.launchedAt ? formatDateTime(launch.launchedAt) : '—'}
        </span>
      </>
    ),
  },
  manual: {
    label: 'Lançado manualmente',
    tone: 'success',
    icon: CircleCheck,
    band: 'bg-success-soft text-success',
    caption: (launch) => (
      <>
        {launch.legacyNumber && (
          <>
            nº <span className="mono-num">{launch.legacyNumber}</span> ·{' '}
          </>
        )}
        Marcado por {launch.markedBy?.name ?? '—'} em{' '}
        <span className="mono-num">{launch.markedAt ? formatDateTime(launch.markedAt) : '—'}</span>
      </>
    ),
  },
  pending: {
    label: 'Na fila',
    tone: 'neutral',
    icon: Clock,
    band: 'bg-surface-2 text-foreground',
    caption: () => 'Aguardando o lançamento.',
  },
}

function LegacyLaunchBanner({
  ticketId,
  launch,
  readOnly = false,
}: {
  ticketId: number
  launch: LegacyLaunch
  readOnly?: boolean
}) {
  const retry = useRetryLegacyLaunch()
  const [notice, setNotice] = useState<string | null>(null)
  const failed = launch.status === 'failed'
  const band = launchBand[launch.status]
  const Icon = band.icon

  function tryAgain() {
    setNotice(null)
    retry.mutate(ticketId, {
      onError: (error) =>
        setNotice(error instanceof ApiError ? error.message : 'Erro inesperado. Tente novamente.'),
    })
  }

  return (
    <div
      role="status"
      aria-label="Lançamento no 4R"
      className={cn('flex flex-col gap-2 rounded-(--radius-9) px-3 py-2.5', band.band)}
    >
      <div className="flex items-start gap-2">
        <Icon strokeWidth={1.7} className="mt-0.5 size-[15px] shrink-0" aria-hidden />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="body-strong flex flex-wrap items-center gap-2">
            Lançamento no 4R <Badge tone={band.tone}>{band.label}</Badge>
          </p>
          <p className="caption break-words">{band.caption(launch)}</p>
        </div>
      </div>
      {failed && !readOnly && (
        <div className="flex flex-col items-start gap-1.5 pl-[23px]">
          <Button variant="outline" size="sm" onClick={tryAgain} disabled={retry.isPending}>
            <RotateCcw strokeWidth={1.7} aria-hidden />
            Tentar de novo
          </Button>
          {notice && (
            <p role="alert" className="caption">
              {notice}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

function DetailsTab({ ticket, readOnly = false }: { ticket: TicketDetail; readOnly?: boolean }) {
  const status = ticketStatusLabel(ticket.status, ticket.closureType)
  const cancelled = ticket.closureType === 'cancelled'
  const merged = ticket.closureType === 'merged'
  const closed = ticket.status === 'closed' && !cancelled && !merged
  const { data: modules = [] } = useTicketModules(ticket.id, closed)
  const { data: corrections } = useCorrections(ticket.id, closed)
  const row = (label: string, value: ReactNode) => (
    <div>
      <dt className="label text-ink-soft">{label}</dt>
      <dd>{value}</dd>
    </div>
  )
  return (
    <div className="flex flex-col gap-3">
      {ticket.legacyLaunch && (
        <LegacyLaunchBanner ticketId={ticket.id} launch={ticket.legacyLaunch} readOnly={readOnly} />
      )}
      <dl className="flex flex-col gap-3">
        {(ticket.previous || ticket.next) && !readOnly && <TransferChain ticket={ticket} />}
        {row('Protocolo', <span className="mono-num">{ticket.protocol}</span>)}
        {row('Situação', <Badge tone={status.tone}>{status.label}</Badge>)}
        {row('Canal', ticket.channel === 'phone' ? <PhoneTag /> : 'WhatsApp')}
        {row('Setor', ticket.sector.name)}
        {row(
          'Contato',
          <>
            {ticket.contact.name}
            <PhoneCopy phone={ticket.contact.phone} />
          </>,
        )}
        {row(
          'Órgão',
          ticket.organization
            ? organizationLabel(ticket.organization.name, ticket.organization.municipality.name)
            : 'Não cadastrado',
        )}
        {row('Responsável', ticket.assignee?.name ?? 'Sem responsável')}
        {row('Chegada', <span className="mono-num">{formatDateTime(ticket.arrivedAt)}</span>)}
        {ticket.assignedAt &&
          row('Assumido em', <span className="mono-num">{formatDateTime(ticket.assignedAt)}</span>)}
        {ticket.closedAt &&
          row(
            cancelled ? 'Cancelado em' : merged ? 'Mesclado em' : 'Encerrado em',
            <span className="mono-num">{formatDateTime(ticket.closedAt)}</span>,
          )}
        {closed && (
          <>
            {row('Assunto', ticket.subject)}
            {row(
              'Resolução',
              <span className="whitespace-pre-wrap break-words">{ticket.resolution}</span>,
            )}
            {row(
              'Módulos',
              <span className="flex flex-wrap gap-1">
                {modules.map((module) => (
                  <Badge key={module.id} variant="tag">
                    {module.name}
                  </Badge>
                ))}
              </span>,
            )}
            {row('Início', <span className="mono-num">{formatDateTime(ticket.startedAt)}</span>)}
            {ticket.endedAt &&
              row('Fim', <span className="mono-num">{formatDateTime(ticket.endedAt)}</span>)}
          </>
        )}
        {corrections && <CorrectionHistory corrections={corrections} />}
      </dl>
    </div>
  )
}

function HistoryTab({ ticket }: { ticket: TicketDetail }) {
  const contact = useContactHistory(ticket.contact.id)
  const organization = useOrganizationHistory(ticket.organization?.id)
  const contactResolved = useContactHistory(ticket.contact.id, undefined, {
    resolved: true,
    exclude: ticket.id,
  })
  const organizationResolved = useOrganizationHistory(ticket.organization?.id, undefined, {
    resolved: true,
    exclude: ticket.id,
  })
  const history = useHistoryTarget()
  const [viewing, setViewing] = useState<{ ticketId: number; trigger: HTMLElement } | null>(null)
  const openViewer = (entry: { id: number }, trigger: HTMLElement) =>
    setViewing({ ticketId: entry.id, trigger })
  return (
    <div className="flex flex-col gap-4">
      <section>
        <h3 className="overline text-ink-soft">Do contato</h3>
        <TicketHistoryList
          label="Chamados do contato"
          entries={contactResolved.data?.items.slice(0, 5)}
          onView={openViewer}
        />
        {contact.data && contact.data.total > 5 && (
          <Button
            variant="outline"
            className="mt-2 w-full"
            onClick={() =>
              history.open({ kind: 'contact', id: ticket.contact.id, name: ticket.contact.name })
            }
          >
            <History strokeWidth={1.7} aria-hidden />
            Ver os {contact.data.total} chamados
          </Button>
        )}
      </section>
      {ticket.organization && (
        <section>
          <h3 className="overline text-ink-soft">Do órgão</h3>
          <TicketHistoryList
            label="Chamados do órgão"
            entries={organizationResolved.data?.items.slice(0, 5)}
            onView={openViewer}
          />
          {organization.data && organization.data.total > 5 && (
            <Button
              variant="outline"
              className="mt-2 w-full"
              onClick={() =>
                history.open({
                  kind: 'organization',
                  id: ticket.organization!.id,
                  name: organizationLabel(
                    ticket.organization!.name,
                    ticket.organization!.municipality.name,
                  ),
                })
              }
            >
              <History strokeWidth={1.7} aria-hidden />
              Ver os {organization.data.total} chamados
            </Button>
          )}
        </section>
      )}
      <HistorySheet target={history.target} onClose={history.close} currentTicketId={ticket.id} />
      <TicketViewerDialog
        ticketId={viewing?.ticketId ?? null}
        trigger={viewing?.trigger ?? null}
        onClose={() => setViewing(null)}
      />
    </div>
  )
}

function TransferChain({ ticket }: { ticket: TicketDetail }) {
  const { previous, next } = ticket
  const step = (children: ReactNode, current = false) => (
    <li className="relative pb-3 last:pb-0">
      <span
        aria-hidden
        className={cn(
          'absolute top-1.5 -left-4.5 size-2.5 rounded-full border-2',
          current ? 'border-primary bg-primary' : 'border-line bg-card',
        )}
      />
      {children}
    </li>
  )
  return (
    <section aria-label="Cadeia de transferências">
      <h3 className="overline text-ink-soft">Transferências</h3>
      <ol className="mt-2 flex flex-col border-l border-line-soft pl-3">
        {previous &&
          step(
            <section aria-label="Chamado anterior" className="flex flex-col gap-0.5">
              <p>
                {previous.sectorName} · <span className="mono-num">{previous.protocol}</span>
              </p>
              <p className="caption text-ink-faint">
                Origem
                {previous.closedByName && ` · transferido por ${previous.closedByName}`}
              </p>
              {previous.reason && (
                <p className="caption whitespace-pre-wrap break-words">
                  <span className="text-ink-soft">Motivo: </span>
                  {previous.reason}
                </p>
              )}
              {previous.subject && (
                <p className="caption">
                  <span className="text-ink-soft">Assunto: </span>
                  {previous.subject}
                </p>
              )}
              {previous.resolution && (
                <p className="caption whitespace-pre-wrap break-words">
                  <span className="text-ink-soft">Resolução: </span>
                  {previous.resolution}
                </p>
              )}
              <Link
                to={`/atendimentos/${previous.id}`}
                className="caption text-primary hover:underline"
              >
                Ver chamado anterior
              </Link>
            </section>,
          )}
        {step(
          <p>
            {ticket.sector.name} · <span className="mono-num">{ticket.protocol}</span>
            <span className="caption block text-ink-faint">Este atendimento</span>
          </p>,
          true,
        )}
        {next &&
          step(
            <p>
              {next.sectorName} · <span className="mono-num">{next.protocol}</span>
              <span className="caption block text-ink-faint">
                Destino · chamado novo neste setor
              </span>
            </p>,
          )}
      </ol>
    </section>
  )
}

function readOnlyNote(ticket: TicketDetail) {
  const at = ticket.closedAt ? formatDateTime(ticket.closedAt) : ''
  const by = ticket.closedBy ? ` por ${ticket.closedBy.name}` : ''
  if (ticket.closureType === 'cancelled') {
    return `Cancelado em ${at}${by}.`
  }
  if (ticket.closureType === 'transferred') {
    return `Transferido para ${ticket.next?.sectorName ?? 'outro setor'} em ${at}${by}.`
  }
  return `Encerrado em ${at}${by}.`
}

const ignoreFileDrop = {
  onDragOver: (event: DragEvent) => {
    if (!event.dataTransfer.types.includes('Files')) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'none'
  },
  onDrop: (event: DragEvent) => {
    if (event.dataTransfer.types.includes('Files')) event.preventDefault()
  },
}

function ReadOnlyTimeline({
  ticket,
  listClassName,
  scrollToBottom = false,
}: {
  ticket: TicketDetail
  listClassName: string
  scrollToBottom?: boolean
}) {
  const { data: messages = [] } = useMessages(ticket.id)
  const { data: logs = [] } = useAssignments(ticket.id)
  const transcribe = useTranscribeMessage(ticket.id)
  const list = useRef<HTMLDivElement>(null)
  const byId = useMemo(() => new Map(messages.map((m) => [m.id, m])), [messages])
  const [changesId, setChangesId] = useState<number | null>(null)
  const changed = changesId === null ? undefined : byId.get(changesId)
  const entries = useMemo<ChatEntry[]>(
    () =>
      timeline(messages, logs, []).flatMap((item): ChatEntry[] => {
        if (item.kind === 'assignment') return [{ kind: 'assignment', log: item.log }]
        if (item.kind === 'outbox') return []
        return [
          {
            kind: 'message',
            key: `message-${item.message.id}`,
            message: item.message,
            server: item.message,
          },
        ]
      }),
    [messages, logs],
  )
  const actionsOf = (entry: MessageEntry): BubbleActions => ({
    canRetry: false,
    retrying: false,
    onRetry: () => {},
    onTranscribe: () => transcribe.mutate(entry.message.id),
    transcribing: transcribe.isPending && transcribe.variables === entry.message.id,
    onShowChanges:
      entry.message.editedAt || entry.message.deletion
        ? () => setChangesId(entry.message.id)
        : undefined,
    hideDeleted: false,
  })
  const photos = useMemo(() => displayedPhotos(entries, false), [entries])
  const rows = useMemo(
    () =>
      groupPhotoItems<ChatEntry, MessageEntry>(
        entries,
        (entry) => entry.message,
        (entry): entry is MessageEntry => entry.kind === 'message',
        false,
      ),
    [entries],
  )

  useEffect(() => {
    if (scrollToBottom) {
      list.current?.scrollTo({ top: list.current.scrollHeight })
    }
  }, [scrollToBottom, messages.length, logs.length])

  return (
    <PhotoGalleryProvider photos={photos}>
      <div ref={list} className={listClassName} {...ignoreFileDrop}>
        {rows.length > 0 ? (
          <ol className="flex flex-col gap-2">
            {rows.map((row) => {
              if (row.kind === 'group') {
                return (
                  <PhotoGroupBubble
                    key={`group-${row.items[0].key}`}
                    entries={row.items}
                    side={row.side}
                    actionsOf={actionsOf}
                    quotedOf={(message) => quotedOf(message, byId)}
                  />
                )
              }
              const item = row.item
              if (item.kind === 'assignment') {
                return <AssignmentEntry key={`log-${item.log.id}`} log={item.log} />
              }
              const actions = actionsOf(item)
              return (
                <MessageBubble
                  key={item.key}
                  message={item.message}
                  photoKey={item.key}
                  quoted={quotedOf(item.message, byId)}
                  modern
                  canRetry={false}
                  retrying={false}
                  onRetry={actions.onRetry}
                  onTranscribe={actions.onTranscribe}
                  transcribing={actions.transcribing}
                  onShowChanges={actions.onShowChanges}
                />
              )
            })}
          </ol>
        ) : (
          <Empty>
            <EmptyMedia>
              <MessagesSquare strokeWidth={1.7} aria-hidden />
            </EmptyMedia>
            <EmptyDescription>Nenhuma mensagem.</EmptyDescription>
          </Empty>
        )}
      </div>
      {changed && (
        <MessageChangesDialog
          key={changed.id}
          message={changed}
          ticketId={ticket.id}
          onClose={() => setChangesId(null)}
        />
      )}
    </PhotoGalleryProvider>
  )
}

function ReadOnlyConversation({ ticket }: { ticket: TicketDetail }) {
  return (
    <Card role="region" aria-label="Conversa" className="min-h-0">
      <ReadOnlyTimeline
        ticket={ticket}
        listClassName="flex-1 overflow-y-auto px-4 py-4"
        scrollToBottom
      />
      <div
        role="status"
        aria-label="Só leitura"
        className="caption flex items-center gap-2 border-t border-line-soft bg-muted px-4 py-3 text-ink-soft"
      >
        <Lock strokeWidth={1.7} className="size-[15px] shrink-0" aria-hidden />
        <span>
          <span className="font-medium text-foreground">Só leitura.</span> {readOnlyNote(ticket)}
        </span>
      </div>
    </Card>
  )
}

function PhoneConversation({ ticket }: { ticket: TicketDetail }) {
  const callTime = ticket.startedAt ? formatTime(ticket.startedAt) : null
  const endTime = ticket.endedAt ? formatTime(ticket.endedAt) : null
  const seconds =
    ticket.startedAt && ticket.endedAt
      ? (new Date(ticket.endedAt).getTime() - new Date(ticket.startedAt).getTime()) / 1000
      : null
  const registeredBy = ticket.closedBy?.name ?? ticket.assignee?.name
  return (
    <Card role="region" aria-label="Atendimento avulso" className="flex min-h-0 flex-col">
      <div className="flex min-h-0 flex-1 items-center justify-center px-6 py-10">
        <Empty>
          <EmptyMedia>
            <Phone strokeWidth={1.7} aria-hidden />
          </EmptyMedia>
          <EmptyDescription>
            <span className="body-strong block text-ink">Atendimento avulso, sem conversa</span>
            {callTime && endTime
              ? `Atendimento das ${callTime} às ${endTime}${
                  seconds !== null ? ` · ${formatAverageTime(seconds)}` : ''
                }.`
              : 'O registro fica nos Detalhes, ao lado.'}
          </EmptyDescription>
        </Empty>
      </div>
      {ticket.closedAt && (
        <div className="border-t border-line-soft px-4 py-3">
          <p className="caption text-ink-faint">
            Registrado{registeredBy ? ` por ${registeredBy}` : ''} em{' '}
            <span className="mono-num">{formatDateTime(ticket.closedAt)}</span>.
          </p>
        </div>
      )}
    </Card>
  )
}

function MergedConversation({ ticket }: { ticket: TicketDetail }) {
  const mergedInto = ticket.mergedInto
  const byPhone = ticket.channel === 'phone'
  return (
    <Card role="region" aria-label="Conversa" className="flex min-h-0 flex-col">
      <div className="flex min-h-0 flex-1 items-center justify-center px-6 py-10">
        <Empty>
          <EmptyMedia>
            <Merge strokeWidth={1.7} aria-hidden />
          </EmptyMedia>
          <EmptyDescription>
            <span className="body-strong block text-ink">
              {byPhone ? 'Atendimento avulso mesclado' : 'Chamado mesclado'}
            </span>
            {byPhone
              ? 'Os dados deste atendimento foram para o chamado original.'
              : 'As mensagens deste chamado foram para o chamado original.'}
            {mergedInto && <MergedIntoLink mergedInto={mergedInto} className="mt-1 block" />}
          </EmptyDescription>
        </Empty>
      </div>
      {ticket.closedAt && (
        <div
          role="status"
          aria-label="Só leitura"
          className="caption flex items-center gap-2 border-t border-line-soft bg-muted px-4 py-3 text-ink-soft"
        >
          <Lock strokeWidth={1.7} className="size-[15px] shrink-0" aria-hidden />
          <span>
            <span className="font-medium text-foreground">Só leitura.</span> Mesclado
            {ticket.closedBy ? ` por ${ticket.closedBy.name}` : ''} em{' '}
            <span className="mono-num">{formatDateTime(ticket.closedAt)}</span>:{' '}
            {byPhone
              ? 'os dados do atendimento foram para o chamado original.'
              : 'as mensagens foram para o chamado original.'}
          </span>
        </div>
      )}
    </Card>
  )
}

function viewerReadOnlyNote(ticket: TicketDetail) {
  if (ticket.status === 'in_progress') {
    return `Em atendimento com ${ticket.assignee?.name ?? 'a equipe do setor'}.`
  }
  if (ticket.status === 'closed') {
    const at = ticket.closedAt ? formatDateTime(ticket.closedAt) : ''
    const by = ticket.closedBy?.name ?? ticket.assignee?.name
    return `Encerrado em ${at}${by ? ` por ${by}` : ''}.`
  }
  return readOnlyNote(ticket)
}

function ViewerAvulso({ ticket }: { ticket: TicketDetail }) {
  const callTime = ticket.startedAt ? formatTime(ticket.startedAt) : null
  const endTime = ticket.endedAt ? formatTime(ticket.endedAt) : null
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center px-6 py-10 max-md:flex-none">
      <Empty className="border-0 p-0">
        <EmptyMedia>
          <Phone strokeWidth={1.7} aria-hidden />
        </EmptyMedia>
        <EmptyDescription>
          <span className="body-strong block text-ink">Atendimento avulso, sem conversa</span>
          {callTime && endTime
            ? `Atendimento das ${callTime} às ${endTime}.`
            : 'O registro fica nos Detalhes, ao lado.'}
        </EmptyDescription>
      </Empty>
    </div>
  )
}

export function TicketViewerDialog({
  ticketId,
  trigger,
  onClose,
}: {
  ticketId: number | null
  trigger?: HTMLElement | null
  onClose: () => void
}) {
  const { data: ticket } = useTicket(ticketId ?? 0, ticketId !== null)
  const returnFocus = useRef<HTMLElement | null>(null)
  useLayoutEffect(() => {
    if (trigger) returnFocus.current = trigger
  }, [trigger])
  const closed = ticket?.status === 'closed'
  const open = ticketId !== null && ticket !== undefined
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      {ticket && (
        <DialogContent
          className={cn(
            'gap-0 p-0',
            closed
              ? 'h-[min(860px,calc(100dvh-2rem))] w-[1120px]'
              : 'max-h-[min(860px,calc(100dvh-2rem))] w-[760px]',
            'max-md:top-0 max-md:left-0 max-md:h-dvh max-md:max-h-dvh max-md:w-full max-md:max-w-none max-md:translate-x-0 max-md:translate-y-0 max-md:rounded-none max-md:border-0',
          )}
          finalFocus={returnFocus}
        >
          <DialogHeader className="pr-12">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <DialogTitle className="min-w-0 break-words">{ticket.contact.name}</DialogTitle>
              <Badge tone={closed ? 'neutral' : 'success'}>
                {closed ? 'Encerrado' : 'Em atendimento'}
              </Badge>
            </div>
            <DialogDescription className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
              <span className="mono-num">{ticket.protocol}</span>
              <span aria-hidden>·</span>
              <span>{ticket.sector.name}</span>
              {ticket.channel === 'phone' && <PhoneTag />}
            </DialogDescription>
          </DialogHeader>
          <div
            className={cn(
              'min-h-0 flex-1 overflow-hidden',
              closed ? 'grid grid-cols-[minmax(0,1fr)_360px]' : 'flex flex-col',
              'max-md:flex max-md:flex-col max-md:overflow-y-auto',
            )}
          >
            <section
              aria-label="Conversa"
              className="flex min-h-0 min-w-0 flex-1 flex-col max-md:flex-none"
            >
              {ticket.channel === 'phone' ? (
                <ViewerAvulso ticket={ticket} />
              ) : (
                <ReadOnlyTimeline
                  ticket={ticket}
                  listClassName="min-h-0 flex-1 overflow-y-auto px-5 py-4 max-md:overflow-visible"
                />
              )}
              <div
                role="status"
                aria-label="Só leitura"
                className="caption flex shrink-0 items-center gap-2 border-t border-line-soft bg-muted px-5 py-3 text-ink-soft"
              >
                <Lock strokeWidth={1.7} className="size-[15px] shrink-0" aria-hidden />
                <span>
                  <span className="font-medium text-foreground">Só leitura.</span>{' '}
                  {viewerReadOnlyNote(ticket)}
                </span>
              </div>
            </section>
            {closed && (
              <aside
                aria-label="Detalhes do encerramento"
                className="min-h-0 overflow-y-auto border-l border-line-soft px-5 py-4 max-md:overflow-visible max-md:border-t max-md:border-l-0"
              >
                <h2 className="title-panel mb-3">Detalhes do encerramento</h2>
                <DetailsTab ticket={ticket} readOnly />
              </aside>
            )}
          </div>
        </DialogContent>
      )}
    </Dialog>
  )
}

export default function TicketPage() {
  const location = useLocation()
  const origin = location.state as Partial<HistoryReturnState> | null
  const back = origin?.historyReturn
    ? { to: origin.historyReturn, label: 'Voltar ao histórico', state: origin.historyBefore }
    : backToList
  const param = useParams().ticketId
  const validId = parseTicketId(param) !== null
  const ticketId = Number(param)
  const { data: user } = useCurrentUser()
  const { data: ticket, error } = useTicket(ticketId, validId)
  const [correcting, setCorrecting] = useState(false)
  const [merging, setMerging] = useState(false)
  const { data: recordedModules } = useTicketModules(ticketId, ticket?.status === 'closed')
  const [view, setView] = useTicketView(ticketId)

  if (!validId || isNotFound(error) || (ticket && ticket.status !== 'closed')) {
    return <NotFoundPage />
  }
  if (error) {
    return (
      <>
        <Topbar back={back} breadcrumb="Atendimentos" title="Chamado" />
        <div className="px-4 py-4 md:px-[30px] md:py-[30px]">
          <Alert variant="warning">
            <CircleAlert strokeWidth={1.7} aria-hidden />
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        </div>
      </>
    )
  }
  if (!ticket || !user) {
    return null
  }

  const canMerge = ticket.canMergeIntoPending === true && (ticket.pendingTickets ?? []).length > 0
  const correctable = canCorrect(ticket, user)

  const tab =
    new URLSearchParams(location.search).has('historico') || view.tab === 'history'
      ? 'history'
      : 'details'

  return (
    <div className="flex h-[calc(100dvh-var(--header-height)-var(--realtime-note-height,0px))] flex-col overflow-clip [&>header]:shrink-0">
      <Topbar
        back={back}
        breadcrumb={`${ticket.sector.name} · ${ticket.protocol}`}
        title={contactHeading(ticket.contact.name, ticket.organization)}
        avatar={<ContactPhotoButton contact={ticket.contact} />}
        action={
          (correctable || canMerge) && (
            <div className="flex items-center gap-2">
              {canMerge && (
                <Button variant="outline" onClick={() => setMerging(true)}>
                  <Merge strokeWidth={1.7} aria-hidden />
                  Mesclar em pendente
                </Button>
              )}
              {correctable && (
                <Button onClick={() => setCorrecting(true)}>
                  <PencilLine strokeWidth={1.7} aria-hidden />
                  Corrigir
                </Button>
              )}
            </div>
          )
        }
      />

      {correcting && recordedModules && (
        <CorrectionSheet ticket={ticket} recorded={recordedModules} onOpenChange={setCorrecting} />
      )}
      {merging && <MergeIntoPendingSheet ticket={ticket} open onOpenChange={setMerging} />}

      <div className="grid min-h-0 w-full flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,3fr)_minmax(0,2fr)] gap-4 px-4 py-4 md:px-[30px] md:py-[30px] lg:grid-cols-[minmax(0,1fr)_380px] lg:grid-rows-[minmax(0,1fr)]">
        {ticket.mergedInto ? (
          <MergedConversation ticket={ticket} />
        ) : ticket.channel === 'phone' ? (
          <PhoneConversation ticket={ticket} />
        ) : (
          <ReadOnlyConversation ticket={ticket} />
        )}
        <Card role="region" aria-labelledby="ticket-info-title" className="min-h-0">
          <CardHeader>
            <CardTitle id="ticket-info-title">Atendimento</CardTitle>
          </CardHeader>
          <Tabs
            value={tab}
            onValueChange={(next) => setView({ tab: String(next) })}
            className="min-h-0 flex-1 px-5 pb-5"
          >
            <TabsList>
              <TabsTrigger value="details">Detalhes</TabsTrigger>
              <TabsTrigger value="history">Histórico</TabsTrigger>
            </TabsList>
            <TabsContent value="details" className="min-h-0 overflow-y-auto">
              <DetailsTab ticket={ticket} />
            </TabsContent>
            <TabsContent value="history" className="min-h-0 overflow-y-auto">
              <HistoryTab ticket={ticket} />
            </TabsContent>
          </Tabs>
        </Card>
      </div>
    </div>
  )
}
