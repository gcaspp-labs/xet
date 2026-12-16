import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleAlert,
  CirclePause,
  Inbox,
  MessagesSquare,
  ArrowRight,
  type LucideIcon,
} from 'lucide-react'
import { type ReactNode, useCallback, useId, useState } from 'react'
import { Link } from 'react-router'
import {
  ContactCell,
  ContactLine,
  ContactLink,
  Count,
  EmptyList,
  FillerRows,
  liveListHeight,
  liveMobileRowHeight,
  livePageParams,
  livePageSize,
  liveRowHeight,
  tableRowLine,
  useLivePage,
  useQueueActions,
} from '@/components/LiveListParts'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { type User, useCurrentUser } from '@/lib/auth'
import { type LiveTicket, usePendingTickets, useLiveTickets } from '@/lib/dashboard'
import type { LiveFilters } from '@/lib/live-filters'
import { formatIdleTime } from '@/lib/format'
import { useQueryState } from '@/lib/paging'
import { cn } from '@/lib/utils'

export type LiveTab = 'fila' | 'atendimento' | 'pendentes'

type LiveListView = { showSector: boolean }

export function useLiveTab() {
  const { params, update } = useQueryState()
  const raw = params.get('aba')
  const tab: LiveTab = raw === 'atendimento' || raw === 'pendentes' ? raw : 'fila'
  const setTab = (value: string) => update({ aba: value === 'fila' ? null : value })
  return { tab, setTab }
}

function LiveListFrame({
  error,
  empty,
  emptyIcon,
  emptyText,
  children,
}: {
  error: string | null
  empty: boolean
  emptyIcon: LucideIcon
  emptyText: string
  children: ReactNode
}) {
  return (
    <div className={cn('relative shrink-0 overflow-hidden', liveListHeight)}>
      {children}
      {error ? (
        <div className="absolute inset-0 flex items-center justify-center bg-card p-4">
          <Alert variant="warning" className="max-w-md">
            <CircleAlert strokeWidth={1.7} aria-hidden />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        </div>
      ) : empty ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
          <EmptyList icon={emptyIcon} text={emptyText} />
        </div>
      ) : null}
    </div>
  )
}

function LivePagination({
  page,
  total,
  noun,
  onPage,
  label,
}: {
  page: number
  total: number
  noun: [string, string]
  onPage: (page: number) => void
  label: string
}) {
  const totalPages = Math.max(1, Math.ceil(total / livePageSize))
  return (
    <div className="flex h-[calc(2.5rem*var(--text-scale))] shrink-0 items-center justify-between gap-3 overflow-hidden border-t border-line px-4">
      <p className="caption min-w-0 truncate text-ink-soft">
        Página <span className="mono-num">{page}</span> de{' '}
        <span className="mono-num">{totalPages}</span> · <span className="mono-num">{total}</span>{' '}
        {total === 1 ? noun[0] : noun[1]}
      </p>
      {total > livePageSize && (
        <nav aria-label={label} className="flex shrink-0 items-center gap-1">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
            <ChevronLeft strokeWidth={1.7} aria-hidden />
            Anterior
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => onPage(page + 1)}
          >
            Próxima
            <ChevronRight strokeWidth={1.7} aria-hidden />
          </Button>
        </nav>
      )}
    </div>
  )
}

function LiveFooter({ children }: { children?: ReactNode }) {
  return (
    <div
      className="flex h-[calc(1.5rem*var(--text-scale))] shrink-0 items-center"
      aria-hidden={children ? undefined : true}
    >
      {children}
    </div>
  )
}

function Fila({
  tickets,
  loaded,
  fetchError,
  view,
}: {
  tickets: LiveTicket[]
  loaded: boolean
  fetchError: string | null
  view: LiveListView
}) {
  const { showSector } = view
  const { assign, assume, cancel, dialog } = useQueueActions()
  const { sorted, current, shown, setPage } = useLivePage(tickets, livePageParams.queue)
  const error = fetchError ?? assign.error?.message ?? null
  const visible = error ? [] : shown
  return (
    <div className="flex flex-col gap-1">
      <Card className="gap-0 py-0">
        <LiveListFrame
          error={error}
          empty={loaded && tickets.length === 0}
          emptyIcon={Inbox}
          emptyText="Nenhum chamado na fila."
        >
          <div className="hidden h-full overflow-y-auto md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-ink">Chamado</TableHead>
                  <TableHead className="w-[130px] whitespace-nowrap text-right text-ink">
                    Na fila há
                  </TableHead>
                  <TableHead className="w-[150px]">
                    <span className="sr-only">Ações</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((ticket) => (
                  <TableRow key={ticket.id} className={cn('relative', liveRowHeight)}>
                    <ContactCell ticket={ticket} showSector={showSector} />
                    <TableCell className="whitespace-nowrap text-right py-1.5">
                      <p className="mono-num">{formatIdleTime(ticket.arrivedAt)}</p>
                      <p className="caption text-ink-faint">na fila</p>
                    </TableCell>
                    <TableCell className="w-0 py-1.5">
                      <div className="flex items-center justify-end gap-1">
                        {assume(ticket)}
                        {cancel(ticket)}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                <FillerRows rows={livePageSize - visible.length} variant="queue" />
              </TableBody>
            </Table>
          </div>
          <ul className="h-full divide-y divide-line-soft overflow-y-auto md:hidden">
            {visible.map((ticket) => (
              <li
                key={ticket.id}
                className={cn(
                  'relative flex flex-col gap-1 overflow-hidden px-4 py-2',
                  liveMobileRowHeight,
                )}
              >
                <div className="flex items-center justify-between gap-3">
                  <ContactLink ticket={ticket} className="min-w-0 flex-1 truncate" />
                  <div className="flex shrink-0 items-center gap-1">
                    {assume(ticket)}
                    {cancel(ticket)}
                  </div>
                </div>
                <ContactLine
                  ticket={ticket}
                  showSector={showSector}
                  lead={<span className="mono-num">{formatIdleTime(ticket.arrivedAt)}</span>}
                />
              </li>
            ))}
          </ul>
        </LiveListFrame>
        <LivePagination
          page={current}
          total={sorted.length}
          noun={['chamado', 'chamados']}
          onPage={setPage}
          label="Paginação da Fila"
        />
      </Card>
      <LiveFooter />
      {dialog}
    </div>
  )
}

function assigneeLabel(ticket: LiveTicket, user: User) {
  return (
    <p className={tableRowLine}>
      {ticket.assignee?.id === user.id ? (
        <Badge tone="success">Você</Badge>
      ) : (
        <span className="min-w-0 truncate">{ticket.assignee?.name}</span>
      )}
    </p>
  )
}

function EmAtendimento({
  tickets,
  loaded,
  fetchError,
  user,
  view,
}: {
  tickets: LiveTicket[]
  loaded: boolean
  fetchError: string | null
  user: User
  view: LiveListView
}) {
  const { showSector } = view
  const { sorted, current, shown, setPage } = useLivePage(tickets, livePageParams.progress)
  const visible = fetchError ? [] : shown
  return (
    <div className="flex flex-col gap-1">
      <Card className="gap-0 py-0">
        <LiveListFrame
          error={fetchError}
          empty={loaded && tickets.length === 0}
          emptyIcon={MessagesSquare}
          emptyText="Nenhum chamado em atendimento."
        >
          <div className="hidden h-full overflow-y-auto md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-ink">Chamado</TableHead>
                  <TableHead className="w-[200px] whitespace-nowrap text-right text-ink">
                    Responsável
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((ticket) => (
                  <TableRow key={ticket.id} className={cn('relative', liveRowHeight)}>
                    <ContactCell ticket={ticket} showSector={showSector} />
                    <TableCell className="whitespace-nowrap text-right py-1.5">
                      {assigneeLabel(ticket, user)}
                      <p className="caption text-ink-faint">
                        há{' '}
                        <span className="mono-num">
                          {ticket.assignedAt ? formatIdleTime(ticket.assignedAt) : '—'}
                        </span>
                      </p>
                    </TableCell>
                  </TableRow>
                ))}
                <FillerRows rows={livePageSize - visible.length} variant="progress" />
              </TableBody>
            </Table>
          </div>
          <ul className="h-full divide-y divide-line-soft overflow-y-auto md:hidden">
            {visible.map((ticket) => (
              <li
                key={ticket.id}
                className={cn(
                  'relative flex flex-col gap-1 overflow-hidden px-4 py-2',
                  liveMobileRowHeight,
                )}
              >
                <div className="flex items-center justify-between gap-3">
                  <ContactLink ticket={ticket} className="min-w-0 flex-1 truncate" />
                  <div className="shrink-0">{assigneeLabel(ticket, user)}</div>
                </div>
                <ContactLine
                  ticket={ticket}
                  showSector={showSector}
                  lead={
                    <>
                      há{' '}
                      <span className="mono-num">
                        {ticket.assignedAt ? formatIdleTime(ticket.assignedAt) : '—'}
                      </span>
                    </>
                  }
                />
              </li>
            ))}
          </ul>
        </LiveListFrame>
        <LivePagination
          page={current}
          total={sorted.length}
          noun={['chamado', 'chamados']}
          onPage={setPage}
          label="Paginação de Em atendimento"
        />
      </Card>
      <LiveFooter />
    </div>
  )
}

function Pendentes({
  board,
  view,
}: {
  board: ReturnType<typeof usePendingTickets>
  view: LiveListView
}) {
  const { showSector } = view
  const { data, error } = board
  const tickets = data?.tickets ?? []
  const { sorted, current, shown, setPage } = useLivePage(tickets, livePageParams.pending, 'given')
  const visible = error ? [] : shown
  return (
    <div className="flex flex-col gap-1">
      <Card className="gap-0 py-0">
        <LiveListFrame
          error={error?.message ?? null}
          empty={!!data && tickets.length === 0}
          emptyIcon={CirclePause}
          emptyText="Nenhum chamado pendente"
        >
          <div className="hidden h-full overflow-y-auto md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[16rem] text-ink">Chamado</TableHead>
                  <TableHead className="text-ink">Motivo</TableHead>
                  <TableHead className="w-[120px] whitespace-nowrap text-right text-ink">
                    Parado há
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((ticket) => (
                  <TableRow key={ticket.id} className={cn('relative', liveRowHeight)}>
                    <ContactCell ticket={ticket} className="max-w-0" showSector={showSector} />
                    <TableCell className="max-w-0 whitespace-normal py-1.5">
                      <p className="truncate">{ticket.reason ?? '—'}</p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right py-1.5">
                      <p className="mono-num">
                        {ticket.pendingAt ? formatIdleTime(ticket.pendingAt) : '—'}
                      </p>
                    </TableCell>
                  </TableRow>
                ))}
                <FillerRows rows={livePageSize - visible.length} variant="pending" />
              </TableBody>
            </Table>
          </div>
          <ul className="h-full divide-y divide-line-soft overflow-y-auto md:hidden">
            {visible.map((ticket) => (
              <li
                key={ticket.id}
                className={cn(
                  'relative flex flex-col gap-1 overflow-hidden px-4 py-2',
                  liveMobileRowHeight,
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <ContactLink ticket={ticket} className="min-w-0 flex-1 truncate" />
                  <p className="mono-num shrink-0">
                    {ticket.pendingAt ? formatIdleTime(ticket.pendingAt) : '—'}
                  </p>
                </div>
                <ContactLine ticket={ticket} showSector={showSector} />
                <p className="body truncate">{ticket.reason ?? '—'}</p>
              </li>
            ))}
          </ul>
        </LiveListFrame>
        <LivePagination
          page={current}
          total={sorted.length}
          noun={['chamado', 'chamados']}
          onPage={setPage}
          label="Paginação de Pendentes"
        />
      </Card>
      <LiveFooter>
        <Link
          to="/chamados?aba=pendentes"
          className="caption inline-flex items-center gap-1 self-start px-1 text-accent-strong underline-offset-2 hover:underline"
        >
          Ver todos os pendentes em Chamados
          <ArrowRight strokeWidth={1.7} className="size-3.5" aria-hidden />
        </Link>
      </LiveFooter>
    </div>
  )
}

export function LiveTabs({
  tab,
  onTabChange,
  data,
  error,
  pending,
  user,
  view,
  listLabel,
}: {
  tab: LiveTab
  onTabChange: (value: string) => void
  data: ReturnType<typeof useLiveTickets>['data']
  error: ReturnType<typeof useLiveTickets>['error']
  pending: ReturnType<typeof usePendingTickets>
  user: User
  view: LiveListView
  listLabel: string
}) {
  const fetchError = error?.message ?? null
  const queued = data?.queued ?? []
  const inProgress = data?.inProgress ?? []
  return (
    <Tabs value={tab} onValueChange={onTabChange} className="gap-2">
      <TabsList aria-label={listLabel} className="shrink-0">
        <TabsTrigger value="fila">Fila {data && <Count value={data.queued.length} />}</TabsTrigger>
        <TabsTrigger value="atendimento">
          <span className="md:hidden">Atendimento</span>
          <span className="hidden md:inline">Em atendimento</span>
          {data && <Count value={data.inProgress.length} />}
        </TabsTrigger>
        <TabsTrigger value="pendentes">
          Pendentes {pending.data && <Count value={pending.data.count} />}
        </TabsTrigger>
      </TabsList>
      <TabsContent value="fila">
        <Fila tickets={queued} loaded={!!data} fetchError={fetchError} view={view} />
      </TabsContent>
      <TabsContent value="atendimento">
        <EmAtendimento
          tickets={inProgress}
          loaded={!!data}
          fetchError={fetchError}
          user={user}
          view={view}
        />
      </TabsContent>
      <TabsContent value="pendentes">
        <Pendentes board={pending} view={view} />
      </TabsContent>
    </Tabs>
  )
}

const collapsedKey = 'atendimentos-live-collapsed'

function readCollapsed() {
  try {
    return localStorage.getItem(collapsedKey) === 'on'
  } catch {
    return false
  }
}

let liveCollapsed = readCollapsed()

function writeCollapsed(collapsed: boolean) {
  try {
    if (collapsed) {
      localStorage.setItem(collapsedKey, 'on')
    } else {
      localStorage.removeItem(collapsedKey)
    }
  } catch {
    // Sem localStorage (bloqueado ou privado): o recolhimento vale só nesta aba.
  }
}

function useLiveCollapsed() {
  const [collapsed, setCollapsed] = useState(liveCollapsed)
  const toggle = useCallback(() => {
    const next = !liveCollapsed
    liveCollapsed = next
    writeCollapsed(next)
    setCollapsed(next)
  }, [])
  return [collapsed, toggle] as const
}

const liveScope: LiveFilters = { sectorIds: [], assigneeIds: [], organizationIds: [] }

export function LiveBlock() {
  const id = useId()
  const { data: user } = useCurrentUser()
  const { tab, setTab } = useLiveTab()
  const { data, error } = useLiveTickets(liveScope)
  const pending = usePendingTickets(liveScope)
  const [collapsed, toggle] = useLiveCollapsed()
  const Icon = collapsed ? ChevronDown : ChevronUp
  if (!user) {
    return null
  }
  const showSector = user.role === 'admin'
  return (
    <section aria-labelledby={id} className="flex shrink-0 flex-col gap-1">
      <div className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1">
        <h2 id={id} className="title-panel">
          Ao vivo
        </h2>
        <Button
          variant="ghost"
          size="icon"
          aria-expanded={!collapsed}
          aria-label={`${collapsed ? 'Abrir' : 'Recolher'} Ao vivo`}
          onClick={toggle}
        >
          <Icon strokeWidth={1.7} aria-hidden />
        </Button>
        {collapsed && (
          <p className="caption flex flex-wrap items-center gap-x-2 text-ink-soft">
            <span>Fila {data && <Count value={data.queued.length} />}</span>
            <span>Em atendimento {data && <Count value={data.inProgress.length} />}</span>
            <span>Pendentes {pending.data && <Count value={pending.data.count} />}</span>
          </p>
        )}
      </div>
      {!collapsed && (
        <LiveTabs
          tab={tab}
          onTabChange={setTab}
          data={data}
          error={error}
          pending={pending}
          user={user}
          view={{ showSector }}
          listLabel="Listas ao vivo"
        />
      )}
    </section>
  )
}
