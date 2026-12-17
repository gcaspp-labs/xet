import { Lock, MessagesSquare, Phone } from 'lucide-react'
import {
  type DragEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { MessageChangesDialog } from '@/components/MessageChanges'
import { DetailsTab } from '@/components/TicketDetails'
import { PhoneTag } from '@/components/TicketChannel'
import {
  AssignmentEntry,
  type BubbleActions,
  type ChatEntry,
  MessageBubble,
  type MessageEntry,
  PhotoGroupBubble,
  displayedPhotos,
  quotedOf,
  timeline,
} from '@/components/MessageThread'
import { Badge } from '@/components/ui/badge'
import { Empty, EmptyDescription, EmptyMedia } from '@/components/ui/empty'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  type TicketDetail,
  useAssignments,
  useMessages,
  useTicket,
  useTranscribeMessage,
} from '@/lib/conversation'
import { formatDateTime, formatTime, ticketStatusLabel } from '@/lib/format'
import { cn } from '@/lib/utils'
import { PhotoGalleryProvider } from '@/pages/ticket/ImageViewer'
import { groupPhotoItems } from '@/pages/ticket/photo-groups'

export function readOnlyNote(ticket: TicketDetail) {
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

export const ignoreFileDrop = {
  onDragOver: (event: DragEvent) => {
    if (event.defaultPrevented || !event.dataTransfer.types.includes('Files')) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'none'
  },
  onDrop: (event: DragEvent) => {
    if (event.defaultPrevented || !event.dataTransfer.types.includes('Files')) return
    event.preventDefault()
  },
}

export function ReadOnlyTimeline({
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
      <div ref={list} className={listClassName}>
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
  const status = ticket ? ticketStatusLabel(ticket.status, ticket.closureType) : null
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
          {...ignoreFileDrop}
        >
          <DialogHeader className="pr-12">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <DialogTitle className="min-w-0 break-words">{ticket.contact.name}</DialogTitle>
              <Badge tone={status!.tone}>{status!.label}</Badge>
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
              <ReadOnlyFooter className="shrink-0 px-5">
                {viewerReadOnlyNote(ticket)}
              </ReadOnlyFooter>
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

export function ReadOnlyFooter({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div
      role="status"
      aria-label="Só leitura"
      className={cn(
        'caption flex items-center gap-2 border-t border-line-soft bg-muted px-4 py-3 text-ink-soft',
        className,
      )}
    >
      <Lock strokeWidth={1.7} className="size-[15px] shrink-0" aria-hidden />
      <span>
        <span className="font-medium text-foreground">Só leitura.</span> {children}
      </span>
    </div>
  )
}
