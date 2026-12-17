import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowRightLeft,
  Ban,
  CircleAlert,
  CircleCheck,
  CirclePause,
  CirclePlay,
  Inbox,
  Merge,
  MoreHorizontal,
  Plus,
  MessagesSquare,
  Undo2,
  UserCheck,
  UserRoundCog,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { NavLink, useLocation, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { CancelSheet } from '@/components/CancelSheet'
import { ClosingSheet } from '@/components/ClosingSheet'
import { ContactAvatar } from '@/components/ContactAvatar'
import { ContactHistoryTab } from '@/components/ContactHistoryTab'
import { EmAtendimentoPanel } from '@/components/EmAtendimentoPanel'
import { ContactPhotoButton } from '@/components/ContactPhoto'
import { RegisterContactSheet } from '@/components/ContactSheet'
import { MergeIntoClosedSheet } from '@/components/MergeIntoClosedSheet'
import { TicketSubtitle } from '@/components/TicketSubtitle'
import { NewConversationSheet } from '@/components/NewConversationSheet'
import { PendingSheet } from '@/components/PendingSheet'
import { CancelQueueButton } from '@/components/QueueCancel'
import { QueueMergeDialog, type QueueMergeTicket } from '@/components/QueueMergeSheet'
import { ResumePendingSheet } from '@/components/ResumePendingSheet'
import { ReturnSheet } from '@/components/ReturnSheet'
import { Topbar } from '@/components/Topbar'
import NotFoundPage from '@/pages/NotFoundPage'
import { SectorTransferSheet } from '@/components/SectorTransferSheet'
import { TransferSheet } from '@/components/TransferSheet'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyMedia } from '@/components/ui/empty'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'
import { type Sector, useSectors } from '@/lib/admin'
import { isNotFound } from '@/lib/api'
import { useCurrentUser } from '@/lib/auth'
import {
  ticketKey,
  useAssignTicket,
  useMergeTargets,
  useResumeTicket,
  useTicket,
} from '@/lib/conversation'
import {
  contactHeading,
  formatDateTime,
  formatElapsed,
  formatMessageTime,
  organizationLabel,
} from '@/lib/format'
import { useLiveTickets } from '@/lib/dashboard'
import type { LiveFilters } from '@/lib/live-filters'
import { setOpenTicket } from '@/lib/notifications'
import {
  lastMessagePreview,
  parseTicketId,
  pendingTicketsAllQuery,
  queueTicketsAllQuery,
  useMarkTicketRead,
  type PendingTicket,
  type TicketSummary,
} from '@/lib/tickets'
import { useQueryState, positiveId } from '@/lib/paging'
import { useDocumentVisible } from '@/lib/visibility'
import {
  canCancel,
  canCancelFromQueue,
  canClose,
  canMarkPending,
  canResume,
  canResumePending,
  canReturn,
  canTransfer,
} from '@/lib/permissions'
import { ConversationCard } from '@/pages/ticket/TicketPage'
import { ignoreFileDrop } from '@/lib/file-drop'

import type { TicketDetail } from '@/lib/conversation'
import type { User } from '@/lib/auth'
import type { HistoryReturnState } from '@/lib/history-return'

type Action =
  | 'cancel'
  | 'return'
  | 'pending'
  | 'transfer'
  | 'sector'
  | 'close'
  | 'resume-pending'
  | 'merge-closed'

function TicketActions({
  ticket,
  user,
  canCloseTicket,
  onAction,
  onAssign,
  assigning,
  onResume,
  resuming,
}: {
  ticket: TicketDetail
  user: User
  canCloseTicket: boolean
  onAction: (action: Action) => void
  onAssign: () => void
  assigning: boolean
  onResume: () => void
  resuming: boolean
}) {
  const canMergeIntoClosed = canClose(ticket, user)
  const mergeTargets = useMergeTargets(ticket.id, canMergeIntoClosed)
  const hasMergeTarget = canMergeIntoClosed && (mergeTargets.data?.length ?? 0) > 0
  if (ticket.status === 'pending') {
    if (!canResume(ticket, user)) return null
    return (
      <Button disabled={resuming} onClick={onResume}>
        <CirclePlay strokeWidth={1.7} aria-hidden />
        Retomar
      </Button>
    )
  }
  const main = [
    canReturn(ticket, user) && { id: 'return' as const, label: 'Devolver à fila', icon: Undo2 },
    canMarkPending(ticket, user) && {
      id: 'pending' as const,
      label: 'Colocar como pendente',
      icon: CirclePause,
    },
    canTransfer(ticket, user) && {
      id: 'transfer' as const,
      label: 'Transferir',
      icon: UserRoundCog,
    },
    canCloseTicket && { id: 'sector' as const, label: 'Outro setor', icon: ArrowRightLeft },
  ].filter((item) => !!item)
  const resumePending = canResumePending(ticket, user)
  const cancel = canCancel(ticket, user)
  const hasMenu = main.length > 0 || cancel || resumePending || hasMergeTarget
  const resumePendingAlone = !hasMergeTarget && main.length === 0 && !cancel
  return (
    <div className="flex items-center gap-2">
      {ticket.status === 'queued' && (
        <Button disabled={assigning} onClick={onAssign}>
          <UserCheck strokeWidth={1.7} aria-hidden />
          Assumir
        </Button>
      )}
      {canCloseTicket && (
        <Button onClick={() => onAction('close')}>
          <CircleCheck strokeWidth={1.7} aria-hidden />
          Encerrar
        </Button>
      )}
      {hasMenu && (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button variant="outline" size="icon" aria-label="Mais ações" title="Mais ações" />
            }
          >
            <MoreHorizontal strokeWidth={1.7} aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-48">
            {resumePending && (
              <>
                <DropdownMenuItem onClick={() => onAction('resume-pending')}>
                  <CirclePlay strokeWidth={1.7} aria-hidden />
                  Retomar chamado
                </DropdownMenuItem>
                {!resumePendingAlone && <DropdownMenuSeparator />}
              </>
            )}
            {hasMergeTarget && (
              <DropdownMenuItem onClick={() => onAction('merge-closed')}>
                <Merge strokeWidth={1.7} aria-hidden />
                Mesclar em encerrado ou pendente
              </DropdownMenuItem>
            )}
            {main.map((item) => (
              <DropdownMenuItem key={item.id} onClick={() => onAction(item.id)}>
                <item.icon strokeWidth={1.7} aria-hidden />
                {item.label}
              </DropdownMenuItem>
            ))}
            {cancel && (main.length > 0 || hasMergeTarget) && <DropdownMenuSeparator />}
            {cancel && (
              <DropdownMenuItem variant="destructive" onClick={() => onAction('cancel')}>
                <Ban strokeWidth={1.7} aria-hidden />
                Cancelar chamado
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  )
}

const openLayers = [
  '[data-slot="dialog-content"]',
  '[data-slot="sheet-content"]',
  '[data-slot="popover-content"]',
  '[data-slot="dropdown-menu-content"]',
  '[data-slot="select-content"]',
  '[data-slot="combobox-content"]',
  '[data-slot="autocomplete-content"]',
  '[role="dialog"]',
  '[role="menu"]',
  '[role="listbox"]',
].join(', ')

type SectorTicket = TicketSummary & { sectorId: number }
type Panel = 'mine' | 'conversation' | 'queue' | 'pending'

function UnreadCount({ count }: { count: number }) {
  return (
    <span className="mono-num flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-[calc(10.5px*var(--text-scale))] leading-none font-medium text-primary-foreground">
      <span data-testid="unread-count" aria-hidden>
        {count > 99 ? '99+' : count}
      </span>
      <span className="sr-only">
        {count} {count === 1 ? 'mensagem não lida' : 'mensagens não lidas'}
      </span>
    </span>
  )
}

function TicketLine({
  ticket,
  hideUnread = false,
}: {
  ticket: TicketSummary
  hideUnread?: boolean
}) {
  const unread = hideUnread ? 0 : ticket.unreadCount
  const hasUnread = unread > 0
  return (
    <div className="flex items-center gap-2.5">
      <ContactAvatar contact={ticket.contact} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex items-center gap-2">
          <span
            className={cn(
              'body-strong min-w-0 flex-1 truncate',
              hasUnread && 'font-semibold text-ink',
            )}
          >
            {ticket.contact.name}
          </span>
          {hasUnread && <UnreadCount count={unread} />}
          {ticket.lastMessage && (
            <span className="mono-num caption text-ink-soft">
              {formatMessageTime(ticket.lastMessage.sentAt)}
            </span>
          )}
        </span>
        <span
          className={cn('caption truncate', hasUnread ? 'font-semibold text-ink' : 'text-ink-soft')}
        >
          {lastMessagePreview(ticket)}
        </span>
        <span className="mono-num caption text-ink-faint">{ticket.protocol}</span>
      </div>
    </div>
  )
}

function PendingLine({
  ticket,
  admin,
  onOpen,
  onResume,
  resuming,
}: {
  ticket: PendingTicket
  admin: boolean
  onOpen: () => void
  onResume: () => void
  resuming: boolean
}) {
  const organization = ticket.organizationName
    ? organizationLabel(ticket.organizationName, ticket.municipalityName)
    : 'Não cadastrado'
  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex flex-col gap-0.5">
        <span className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpen}
            title={`Abrir ${ticket.protocol}`}
            className="body-strong min-w-0 flex-1 truncate text-left hover:underline"
          >
            {ticket.contact.name}
          </button>
          {ticket.pendingAt && (
            <span className="mono-num caption shrink-0 text-ink-soft">
              {formatElapsed(ticket.pendingAt)}
            </span>
          )}
        </span>
        <span className="caption min-w-0 truncate text-ink-soft">{organization}</span>
        <span className="flex min-w-0 items-center gap-2">
          <span className="mono-num caption text-ink-faint">{ticket.protocol}</span>
          {admin && (
            <Badge
              variant="tag"
              className="ml-auto max-w-[130px] truncate"
              title={ticket.sector.name}
            >
              {ticket.sector.name}
            </Badge>
          )}
        </span>
      </div>
      <div className="flex items-start gap-1.5 rounded-(--radius-7) bg-muted px-2.5 py-1.5">
        <CirclePause
          strokeWidth={1.7}
          aria-hidden
          className="mt-px size-[15px] shrink-0 text-ink-soft"
        />
        <p className="caption line-clamp-2 text-ink">{ticket.reason}</p>
      </div>
      <div className="flex items-center gap-2">
        <span className="caption min-w-0 flex-1 truncate text-ink-faint">
          por {ticket.pendingBy?.name ?? 'Sistema'}
        </span>
        <Button
          variant="outline"
          size="sm"
          disabled={resuming}
          aria-label={`Retomar chamado de ${ticket.contact.name}`}
          onClick={onResume}
        >
          <CirclePlay strokeWidth={1.7} aria-hidden />
          Retomar
        </Button>
      </div>
    </li>
  )
}

function startSectorOf(sectors: Sector[], filterSectorId: number | undefined) {
  const sector = sectors.find((item) => item.id === filterSectorId)
  return sector?.active ? sector.id : undefined
}

export default function ConversasPage() {
  const { ticketId: param } = useParams()
  const invalidId = param !== undefined && parseTicketId(param) === null
  const ticketId = parseTicketId(param) ?? undefined
  const { data: user } = useCurrentUser()
  const { data: sectors = [], isPending: sectorsPending } = useSectors()
  const visible = sectors.filter((sector) => user?.role === 'admin' || sector.id === user?.sectorId)
  const visibleSectorIds = new Set(visible.map((sector) => sector.id))
  const { data: queueTickets = [] } = useQuery(queueTicketsAllQuery)
  const { data: allPendingTickets = [] } = useQuery(pendingTicketsAllQuery)
  const { data: ticket, error: ticketError } = useTicket(ticketId ?? 0, !!ticketId)
  const queryClient = useQueryClient()
  const assign = useAssignTicket()
  const resume = useResumeTicket()
  const [mergeTicket, setMergeTicket] = useState<QueueMergeTicket | null>(null)
  const navigate = useNavigate()
  const location = useLocation()
  const origin = location.state as Partial<HistoryReturnState> | null
  const back = origin?.historyReturn
    ? { to: origin.historyReturn, label: 'Voltar ao histórico', state: origin.historyBefore }
    : undefined
  const [tab, setTab] = useState(() =>
    new URLSearchParams(location.search).get('aba') === 'pendentes' ? 'pending' : 'queue',
  )
  const [panel, setPanel] = useState<Panel>(ticketId ? 'conversation' : 'mine')
  const [previousTicketId, setPreviousTicketId] = useState(ticketId)
  if (previousTicketId !== ticketId) {
    setPreviousTicketId(ticketId)
    setTab('queue')
    setPanel(ticketId ? 'conversation' : 'mine')
  }
  const [starting, setStarting] = useState(false)
  const { params, update } = useQueryState()
  const isAdmin = user?.role === 'admin'
  const requestedSector = isAdmin ? (positiveId(params.get('setor')) ?? null) : null
  const filter =
    requestedSector !== null &&
    (sectorsPending || sectors.some((item) => item.id === requestedSector))
      ? requestedSector
      : null
  const filterSectorId = filter ?? undefined
  const returnTo =
    isAdmin && filterSectorId !== undefined ? `/chamados?setor=${filterSectorId}` : '/chamados'
  const ticketLink = useCallback(
    (id: number) =>
      `/chamados/${id}${isAdmin && filterSectorId !== undefined ? `?setor=${filterSectorId}` : ''}`,
    [isAdmin, filterSectorId],
  )
  const activeSectorIds = new Set(sectors.filter((item) => item.active).map((item) => item.id))
  const startSectorId = isAdmin
    ? startSectorOf(sectors, filterSectorId)
    : (user?.sectorId ?? undefined)
  const showNew = isAdmin || startSectorId !== undefined
  const waitingSectors = isAdmin && requestedSector !== null && sectorsPending
  const sectorItems = [
    { value: 'all', label: 'Todos os setores' },
    ...sectors.map((item) => ({ value: item.id.toString(), label: item.name })),
  ]
  const alignedTicket = useRef<number | null>(null)
  useEffect(() => {
    if (ticketId === undefined) {
      alignedTicket.current = null
      return
    }
    if (!isAdmin || sectors.length === 0 || !ticket || ticket.id !== ticketId) {
      return
    }
    if (alignedTicket.current === ticket.id) {
      return
    }
    alignedTicket.current = ticket.id
    if (filter !== null && ticket.sector.id !== filter) {
      update({ setor: String(ticket.sector.id) }, true)
    }
  }, [isAdmin, sectors.length, ticket, ticketId, filter, update])
  const chooseSector = (value: string | null) => {
    const next = value === null || value === 'all' ? null : Number(value)
    update({ setor: next === null ? null : String(next) }, true)
  }
  const [action, setAction] = useState('')
  const [closingKey, setClosingKey] = useState(0)
  const { reset: resetAssign } = assign
  const { reset: resetResume } = resume
  const resumeContext = useRef<number | null | undefined>(ticketId ?? null)
  const resumeToast = useRef<string | number | null>(null)
  useEffect(() => {
    resetAssign()
    resetResume()
    if (resumeToast.current !== null) toast.dismiss(resumeToast.current)
    resumeToast.current = null
    resumeContext.current = ticketId ?? null
    setOpenTicket(ticketId ?? null)
    return () => {
      if (resumeToast.current !== null) toast.dismiss(resumeToast.current)
      resumeToast.current = null
      resumeContext.current = undefined
      setOpenTicket(null)
    }
  }, [ticketId, resetAssign, resetResume])
  const tickets: SectorTicket[] = queueTickets
    .filter((item) => visibleSectorIds.has(item.sector.id))
    .map((item) => ({ ...item, sectorId: item.sector.id }))
  const scopedTickets =
    filterSectorId === undefined
      ? tickets
      : tickets.filter((item) => item.sectorId === filterSectorId)
  const tabVisible = useDocumentVisible()
  const { mutate: markRead } = useMarkTicketRead()
  const openUnread = tickets.find((item) => item.id === ticketId)?.unreadCount ?? 0
  const readOpened = useRef<number | null>(null)
  useEffect(() => {
    if (ticketId === undefined || !tabVisible || ticket?.id !== ticketId) return
    if (readOpened.current === ticketId && openUnread === 0) return
    readOpened.current = ticketId
    markRead(ticketId)
  }, [ticketId, tabVisible, ticket?.id, openUnread, markRead])
  const mine = scopedTickets
    .filter((item) => item.status === 'in_progress' && item.assignee?.id === user?.id)
    .sort(
      (a, b) =>
        new Date(b.lastMessage?.sentAt ?? b.arrivedAt).getTime() -
        new Date(a.lastMessage?.sentAt ?? a.arrivedAt).getTime(),
    )
  const queue = scopedTickets.filter(
    (item) =>
      item.status === 'queued' &&
      (user?.role !== 'admin' ||
        filterSectorId !== undefined ||
        activeSectorIds.has(item.sectorId)),
  )
  const pendings: (PendingTicket & { sectorId: number })[] = allPendingTickets
    .filter((item) => visibleSectorIds.has(item.sector.id))
    .map((item) => ({ ...item, sectorId: item.sector.id }))
    .filter((item) => filterSectorId === undefined || item.sectorId === filterSectorId)
    .filter(
      (item) =>
        user?.role !== 'admin' ||
        filterSectorId !== undefined ||
        activeSectorIds.has(item.sectorId),
    )
    .sort((a, b) => Date.parse(a.pendingAt ?? '') - Date.parse(b.pendingAt ?? ''))
  const canCloseTicket = !!ticket && !!user && canClose(ticket, user)
  const showHistory = !!ticket
  const currentTab = tab === 'history' && !showHistory ? 'queue' : tab
  const liveFilters = useMemo<LiveFilters>(
    () =>
      filterSectorId === undefined
        ? { sectorIds: [], assigneeIds: [], organizationIds: [] }
        : { sectorIds: [filterSectorId], assigneeIds: [], organizationIds: [] },
    [filterSectorId],
  )
  const { data: liveData, error: liveError } = useLiveTickets(liveFilters)
  const leave = () => void navigate(returnTo)
  const show = (which: Panel) => (panel === which ? undefined : 'max-xl:hidden')
  const rightPanel = panel === 'queue' || panel === 'pending'
  const resumeFailed = (context: number | null | undefined, err: Error) => {
    if (resumeContext.current !== context) return
    if (resumeToast.current !== null) toast.dismiss(resumeToast.current)
    resumeToast.current = toast.error(err.message)
  }
  const resumeFromList = (item: PendingTicket & { sectorId: number }) =>
    resume.mutate(
      { ticketId: item.id, sectorId: item.sectorId },
      {
        onSuccess: () => {
          toast.success('Chamado retomado')
          setTab('pending')
          setPanel('conversation')
          void navigate(ticketLink(item.id))
        },
        onError: (err) => resumeFailed(ticketId ?? null, err),
      },
    )
  const resumeOpen = (item: TicketDetail) =>
    resume.mutate(
      { ticketId: item.id, sectorId: item.sector.id },
      {
        onSuccess: () => toast.success('Chamado retomado'),
        onError: (err) => resumeFailed(ticketId ?? null, err),
      },
    )
  const closed = ticket?.status === 'closed' && ticket.id === ticketId
  useEffect(() => {
    if (closed && action === '' && window.location.pathname === location.pathname) {
      void navigate(`/atendimentos/${ticketId}`, { replace: true })
    }
  }, [closed, action, ticketId, location.pathname, navigate])
  useEffect(() => {
    if (ticketId === undefined) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return
      if (document.querySelector(openLayers)) return
      void navigate(returnTo)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [ticketId, navigate, returnTo])
  if (invalidId || isNotFound(ticketError)) return <NotFoundPage />
  if (!user || (closed && action === '')) return null

  return (
    <div
      className="flex h-[calc(100dvh-var(--header-height)-var(--realtime-note-height,0px))] flex-col overflow-clip [&>header]:shrink-0"
      {...ignoreFileDrop}
    >
      <Topbar
        back={back}
        wrapTitle
        title={ticket ? contactHeading(ticket.contact.name, ticket.organization) : 'Chamados'}
        avatar={ticket ? <ContactPhotoButton contact={ticket.contact} /> : undefined}
        subtitle={
          ticket && (
            <TicketSubtitle
              phone={ticket.contact.phone}
              sector={ticket.sector.name}
              protocol={ticket.protocol}
            />
          )
        }
        action={
          <div className="flex flex-wrap items-center justify-end gap-2">
            {user.role === 'admin' && sectors.length > 0 && (
              <Select
                items={sectorItems}
                value={filterSectorId?.toString() ?? 'all'}
                onValueChange={chooseSector}
              >
                <SelectTrigger aria-label="Setor" className="w-[240px]">
                  <span className="text-muted-foreground">Setor:</span>
                  <SelectValue className="truncate" />
                </SelectTrigger>
                <SelectContent>
                  {sectorItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {ticket && (
              <TicketActions
                ticket={ticket}
                user={user}
                onAction={(next) => {
                  if (next === 'close' || next === 'sector') setClosingKey((n) => n + 1)
                  setAction(next)
                }}
                canCloseTicket={canCloseTicket}
                onAssign={() =>
                  assign.mutate(
                    { ticketId: ticket.id, sectorId: ticket.sector.id },
                    { onSuccess: () => toast.success('Chamado assumido') },
                  )
                }
                assigning={assign.isPending}
                onResume={() => resumeOpen(ticket)}
                resuming={resume.isPending && resume.variables?.ticketId === ticket.id}
              />
            )}
          </div>
        }
      />
      {ticket?.status === 'pending' && ticket.pending && (
        <div className="flex shrink-0 items-start gap-2 border-b border-warning/40 bg-warning-soft px-4 py-2 text-warning-ink md:px-[30px]">
          <CirclePause strokeWidth={1.7} aria-hidden className="mt-0.5 size-[15px] shrink-0" />
          <p className="caption">
            <strong className="font-semibold">Pendente:</strong> {ticket.pending.reason}, por{' '}
            {ticket.pending.by.name}, desde {formatDateTime(ticket.pending.at)}.
          </p>
        </div>
      )}
      {showNew && (
        <NewConversationSheet
          key={`${startSectorId ?? 'all'}-${starting}`}
          sectorId={startSectorId}
          open={starting}
          onOpenChange={setStarting}
          ticketPath={ticketLink}
        />
      )}
      {ticket && (
        <>
          <CancelSheet
            ticket={ticket}
            open={action === 'cancel'}
            onOpenChange={(open) => !open && setAction('')}
            successTo={returnTo}
          />
          <ReturnSheet
            ticket={ticket}
            open={action === 'return'}
            onOpenChange={(open) => !open && setAction('')}
            successTo={returnTo}
          />
          <PendingSheet
            ticket={ticket}
            open={action === 'pending'}
            onOpenChange={(open) => !open && setAction('')}
            successTo={returnTo}
          />
          <ResumePendingSheet
            ticket={ticket}
            open={action === 'resume-pending'}
            onOpenChange={(open) => !open && setAction('')}
          />
          <ClosingSheet
            key={closingKey}
            ticket={ticket}
            open={action === 'close'}
            onOpenChange={(open) => !open && setAction('')}
            successTo={returnTo}
          />
          <MergeIntoClosedSheet
            ticket={ticket}
            open={action === 'merge-closed'}
            onOpenChange={(open) => !open && setAction('')}
          />
          <SectorTransferSheet
            ticket={ticket}
            open={action === 'sector'}
            onOpenChange={(open) => !open && setAction('')}
            onSuccess={leave}
          />
          <TransferSheet
            ticket={ticket}
            open={action === 'transfer'}
            onOpenChange={(open) => !open && setAction('')}
            onSuccess={leave}
          />
          {action === 'register' && (
            <RegisterContactSheet
              contactId={ticket.contact.id}
              organizationOptional
              onOpenChange={() => setAction('')}
              onSaved={() => queryClient.invalidateQueries({ queryKey: ticketKey(ticket.id) })}
            />
          )}
        </>
      )}
      <div className="flex min-h-0 w-full flex-1 flex-col gap-3 px-4 pb-3 md:px-[30px] md:pb-[30px]">
        <Tabs
          value={panel}
          onValueChange={(value) => {
            const next = value as Panel
            setPanel(next)
            if (next === 'pending') setTab('pending')
            if (next === 'queue' && tab === 'pending') setTab('queue')
          }}
          className="shrink-0 xl:hidden"
        >
          <TabsList aria-label="Mostrar" className="w-full">
            <TabsTrigger value="mine" className="flex-1">
              Meus <span className="mono-num ml-1">({mine.length})</span>
            </TabsTrigger>
            <TabsTrigger value="conversation" className="flex-1">
              Conversa
            </TabsTrigger>
            <TabsTrigger value="queue" className="flex-1">
              Fila <span className="mono-num ml-1">({queue.length})</span>
            </TabsTrigger>
            <TabsTrigger value="pending" className="flex-1">
              Pendentes <span className="mono-num ml-1">({pendings.length})</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] gap-4 xl:grid-cols-[260px_minmax(0,1fr)_320px]">
          <Card
            role="region"
            aria-labelledby="my-conversations-title"
            className={cn('min-h-0', show('mine'))}
          >
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle id="my-conversations-title">Meus chamados ({mine.length})</CardTitle>
              {showNew && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Novo chamado"
                  title="Novo chamado"
                  disabled={waitingSectors}
                  onClick={() => setStarting(true)}
                >
                  <Plus strokeWidth={1.7} aria-hidden />
                </Button>
              )}
            </CardHeader>
            {mine.length ? (
              <nav aria-label="Meus chamados" className="flex-1 overflow-y-auto">
                <ul className="flex flex-col divide-y divide-line-soft border-t border-line-soft">
                  {mine.map((item) => (
                    <li key={item.id}>
                      <NavLink
                        to={ticketLink(item.id)}
                        onClick={() => setPanel('conversation')}
                        className="flex flex-col gap-1 border-l-3 border-transparent px-4 py-2.5 hover:bg-muted aria-[current=page]:border-primary aria-[current=page]:bg-accent-soft"
                      >
                        <TicketLine ticket={item} hideUnread={item.id === ticketId && tabVisible} />
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </nav>
            ) : (
              <p className="caption border-t border-line-soft px-4 py-3 text-ink-soft">
                Você não tem atendimentos ativos.
              </p>
            )}
          </Card>
          {ticketError ? (
            <Alert variant="warning" className={cn('self-start', show('conversation'))}>
              <CircleAlert strokeWidth={1.7} aria-hidden />
              <AlertDescription>{ticketError.message}</AlertDescription>
            </Alert>
          ) : ticket ? (
            <ConversationCard
              ticket={ticket}
              user={user}
              modern
              className={cn('h-full min-h-0 lg:h-full', show('conversation'))}
              onRegister={() => setAction('register')}
              onResumePending={() => setAction('resume-pending')}
            />
          ) : (
            <Card className={cn('min-h-0 justify-center', show('conversation'))}>
              <Empty>
                <EmptyMedia>
                  <MessagesSquare strokeWidth={1.7} aria-hidden />
                </EmptyMedia>
                <EmptyDescription>
                  <span className="body-strong block text-ink">
                    {mine.length ? 'Selecione um atendimento' : 'Sem atendimentos disponíveis'}
                  </span>
                  {mine.length
                    ? 'Escolha um chamado em Meus chamados para continuar.'
                    : 'Assuma um chamado na Fila.'}
                </EmptyDescription>
              </Empty>
            </Card>
          )}
          <Card
            role="region"
            aria-label="Fila, pendentes, em atendimento e histórico"
            className={cn('min-h-0', rightPanel ? undefined : 'max-xl:hidden')}
          >
            <Tabs
              value={currentTab}
              onValueChange={(value) => {
                const next = String(value)
                setTab(next)
                if (next === 'queue' || next === 'pending') setPanel(next)
              }}
              className="min-h-0 flex-1 p-5"
            >
              <TabsList className="gap-2 scaled-text:gap-1">
                <TabsTrigger
                  value="queue"
                  className="gap-1 text-[calc(12.5px*var(--text-scale))]"
                  aria-label={queue.length ? `Fila, ${queue.length} a assumir` : 'Fila'}
                >
                  Fila
                  {currentTab !== 'queue' && queue.length > 0 && (
                    <span
                      aria-hidden
                      className="mono-num absolute -top-2 right-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-2xs leading-none font-medium text-primary-foreground"
                    >
                      {queue.length}
                    </span>
                  )}
                </TabsTrigger>
                <TabsTrigger
                  value="pending"
                  className="gap-1 text-[calc(12.5px*var(--text-scale))]"
                  aria-label={
                    pendings.length ? `Pendentes, ${pendings.length} para retomar` : 'Pendentes'
                  }
                >
                  Pendentes
                  {currentTab !== 'pending' && pendings.length > 0 && (
                    <span
                      aria-hidden
                      className="mono-num absolute -top-2 right-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-2xs leading-none font-medium text-primary-foreground"
                    >
                      {pendings.length}
                    </span>
                  )}
                </TabsTrigger>
                <TabsTrigger
                  value="progress"
                  className="text-[calc(12.5px*var(--text-scale))]"
                  aria-label="Em atendimento"
                >
                  <span className="scaled-text:hidden">Em atendimento</span>
                  <span className="hidden scaled-text:inline">Atendimento</span>
                </TabsTrigger>
                {showHistory && (
                  <TabsTrigger value="history" className="text-[calc(12.5px*var(--text-scale))]">
                    Histórico
                  </TabsTrigger>
                )}
              </TabsList>
              <TabsContent value="queue" className="min-h-0 overflow-y-auto">
                {assign.error && (
                  <Alert variant="warning">
                    <CircleAlert strokeWidth={1.7} aria-hidden />
                    <AlertDescription>{assign.error.message}</AlertDescription>
                  </Alert>
                )}
                {queue.length === 0 ? (
                  <Empty>
                    <EmptyMedia>
                      <Inbox strokeWidth={1.7} aria-hidden />
                    </EmptyMedia>
                    <EmptyDescription>Nenhum chamado esperando.</EmptyDescription>
                  </Empty>
                ) : (
                  <ul className="flex flex-col divide-y divide-line-soft border-t border-line-soft">
                    {queue.map((item) => (
                      <li key={item.id} className="flex flex-col gap-2 py-3">
                        <TicketLine ticket={item} />
                        {item.organizationName && (
                          <span className="caption truncate text-ink-faint">
                            {organizationLabel(item.organizationName, item.municipalityName)}
                          </span>
                        )}
                        <div className="flex items-center gap-2">
                          <Button
                            disabled={assign.isPending}
                            aria-label={`Assumir chamado de ${item.contact.name}`}
                            onClick={() =>
                              assign.mutate(
                                { ticketId: item.id, sectorId: item.sectorId },
                                {
                                  onSuccess: () => {
                                    setTab('queue')
                                    setPanel('conversation')
                                    void navigate(ticketLink(item.id))
                                  },
                                },
                              )
                            }
                          >
                            <UserCheck strokeWidth={1.7} aria-hidden />
                            Assumir
                          </Button>
                          <span className="flex-1" />
                          {user && canCancelFromQueue(item.sectorId, user) && (
                            <CancelQueueButton
                              contactName={item.contact.name}
                              onClick={() =>
                                setMergeTicket({
                                  id: item.id,
                                  contactName: item.contact.name,
                                  sectorId: item.sectorId,
                                })
                              }
                            />
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </TabsContent>
              <TabsContent value="pending" className="min-h-0 overflow-y-auto">
                {pendings.length === 0 ? (
                  <Empty className="border-0">
                    <EmptyMedia>
                      <CirclePause strokeWidth={1.7} aria-hidden />
                    </EmptyMedia>
                    <EmptyDescription>
                      <span className="body-strong block text-ink">Nenhum chamado pendente</span>
                      Chamados que dependem de algo externo aparecem aqui, para qualquer um do setor
                      retomar.
                    </EmptyDescription>
                  </Empty>
                ) : (
                  <ul className="flex flex-col divide-y divide-line-soft border-t border-line-soft">
                    {pendings.map((item) => (
                      <PendingLine
                        key={item.id}
                        ticket={item}
                        admin={user?.role === 'admin'}
                        onOpen={() => {
                          setTab('pending')
                          setPanel('conversation')
                          void navigate(ticketLink(item.id))
                        }}
                        onResume={() => resumeFromList(item)}
                        resuming={resume.isPending && resume.variables?.ticketId === item.id}
                      />
                    ))}
                  </ul>
                )}
              </TabsContent>
              <TabsContent value="progress" className="flex min-h-0 flex-col">
                <EmAtendimentoPanel
                  key={filterSectorId ?? 'all'}
                  tickets={liveData?.inProgress ?? []}
                  loaded={!!liveData}
                  error={liveError?.message ?? null}
                  user={user}
                  showSector={isAdmin && filterSectorId === undefined}
                />
              </TabsContent>
              {showHistory && (
                <TabsContent value="history" className="flex min-h-0 flex-col">
                  <ContactHistoryTab key={ticket.id} ticket={ticket} />
                </TabsContent>
              )}
            </Tabs>
          </Card>
        </div>
      </div>
      <QueueMergeDialog ticket={mergeTicket} onClose={() => setMergeTicket(null)} />
    </div>
  )
}
