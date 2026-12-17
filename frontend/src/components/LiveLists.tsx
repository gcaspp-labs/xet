import {
  ChevronDown,
  ChevronUp,
  CircleAlert,
  CirclePause,
  Inbox,
  MessagesSquare,
  ArrowRight,
  type LucideIcon,
} from 'lucide-react'
import { type ReactNode, useCallback, useEffect, useId, useMemo, useState } from 'react'
import { Link } from 'react-router'
import {
  ContactCell,
  ContactLine,
  ContactLink,
  Count,
  EmptyList,
  byArrivalDesc,
  FillerRows,
  PendingRowCells,
  liveListHeight,
  liveMobileRowHeight,
  livePageParams,
  livePageSize,
  liveRowHeight,
  tableRowLine,
  useLivePage,
  useQueueActions,
} from '@/components/LiveListParts'
import { Pagination } from '@/components/Pagination'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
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
import { useSectors } from '@/lib/admin'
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
    <div className={cn('relative min-h-0 overflow-hidden', liveListHeight)}>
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

function LivePageSlot({ children }: { children?: ReactNode }) {
  return (
    <div className="flex h-[calc(5.5rem*var(--text-scale))] shrink-0 items-center overflow-hidden md:h-[calc(3.75rem*var(--text-scale))]">
      {children}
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
  const { sorted, current, shown, setPage } = useLivePage(
    tickets,
    livePageParams.queue,
    byArrivalDesc,
  )
  const visible = fetchError ? [] : shown
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1">
      <Card className="min-h-0 flex-1 gap-0 py-0">
        <LiveListFrame
          error={fetchError}
          empty={loaded && tickets.length === 0}
          emptyIcon={Inbox}
          emptyText="Nenhum chamado na fila."
        >
          {assign.error && (
            <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex justify-center p-2">
              <Alert
                variant="warning"
                className="pointer-events-auto max-w-md bg-warning-soft shadow-md"
              >
                <CircleAlert strokeWidth={1.7} aria-hidden />
                <AlertDescription>{assign.error.message}</AlertDescription>
              </Alert>
            </div>
          )}
          {visible.length > 0 && (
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
          )}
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
        <LivePageSlot>
          {sorted.length > livePageSize && (
            <Pagination
              page={current}
              pageSize={livePageSize}
              total={sorted.length}
              noun={['chamado', 'chamados']}
              onPage={setPage}
              label="Paginação da Fila"
            />
          )}
        </LivePageSlot>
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
  const { sorted, current, shown, setPage } = useLivePage(
    tickets,
    livePageParams.progress,
    byArrivalDesc,
  )
  const visible = fetchError ? [] : shown
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1">
      <Card className="min-h-0 flex-1 gap-0 py-0">
        <LiveListFrame
          error={fetchError}
          empty={loaded && tickets.length === 0}
          emptyIcon={MessagesSquare}
          emptyText="Nenhum chamado em atendimento."
        >
          {visible.length > 0 && (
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
          )}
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
        <LivePageSlot>
          {sorted.length > livePageSize && (
            <Pagination
              page={current}
              pageSize={livePageSize}
              total={sorted.length}
              noun={['chamado', 'chamados']}
              onPage={setPage}
              label="Paginação de Em atendimento"
            />
          )}
        </LivePageSlot>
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
  const { sorted, current, shown, setPage } = useLivePage(tickets, livePageParams.pending)
  const visible = error ? [] : shown
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1">
      <Card className="min-h-0 flex-1 gap-0 py-0">
        <LiveListFrame
          error={error?.message ?? null}
          empty={!!data && tickets.length === 0}
          emptyIcon={CirclePause}
          emptyText="Nenhum chamado pendente"
        >
          {visible.length > 0 && (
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
                      <PendingRowCells ticket={ticket} showSector={showSector} />
                    </TableRow>
                  ))}
                  <FillerRows rows={livePageSize - visible.length} variant="pending" />
                </TableBody>
              </Table>
            </div>
          )}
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
        <LivePageSlot>
          {sorted.length > livePageSize && (
            <Pagination
              page={current}
              pageSize={livePageSize}
              total={sorted.length}
              noun={['chamado', 'chamados']}
              onPage={setPage}
              label="Paginação de Pendentes"
            />
          )}
        </LivePageSlot>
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
    <Tabs value={tab} onValueChange={onTabChange} className="min-h-0 flex-1 gap-2">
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
      <TabsContent value="fila" className="flex min-h-0 flex-col">
        <Fila tickets={queued} loaded={!!data} fetchError={fetchError} view={view} />
      </TabsContent>
      <TabsContent value="atendimento" className="flex min-h-0 flex-col">
        <EmAtendimento
          tickets={inProgress}
          loaded={!!data}
          fetchError={fetchError}
          user={user}
          view={view}
        />
      </TabsContent>
      <TabsContent value="pendentes" className="flex min-h-0 flex-col">
        <Pendentes board={pending} view={view} />
      </TabsContent>
    </Tabs>
  )
}

const storedCache = new Map<string, unknown>()

function useStoredValue<T>(
  key: string,
  parse: (raw: string | null) => T,
  serialize: (value: T) => string | null,
) {
  const [value, setValue] = useState<T>(() => {
    if (storedCache.has(key)) return storedCache.get(key) as T
    let initial: T
    try {
      initial = parse(localStorage.getItem(key))
    } catch {
      initial = parse(null)
    }
    storedCache.set(key, initial)
    return initial
  })
  const set = useCallback(
    (next: T) => {
      storedCache.set(key, next)
      try {
        const raw = serialize(next)
        if (raw === null) {
          localStorage.removeItem(key)
        } else {
          localStorage.setItem(key, raw)
        }
      } catch {
        // Sem localStorage (bloqueado ou privado): a escolha vale só nesta aba.
      }
      setValue(next)
    },
    [key, serialize],
  )
  return [value, set] as const
}

const collapsedKey = 'atendimentos-live-collapsed'

const parseCollapsed = (raw: string | null) => raw === 'on'
const serializeCollapsed = (collapsed: boolean) => (collapsed ? 'on' : null)

function useLiveCollapsed() {
  const [collapsed, setCollapsed] = useStoredValue(collapsedKey, parseCollapsed, serializeCollapsed)
  const toggle = useCallback(() => setCollapsed(!collapsed), [collapsed, setCollapsed])
  return [collapsed, toggle] as const
}

const liveScope: LiveFilters = { sectorIds: [], assigneeIds: [], organizationIds: [] }

const liveSectorKey = 'atendimentos-live-sector'

function parseLiveSector(raw: string | null): number | null {
  const value = Number(raw)
  return raw !== null && Number.isInteger(value) && value > 0 ? value : null
}

const serializeLiveSector = (value: number | null) => (value === null ? null : String(value))

function useLiveSector() {
  return useStoredValue(liveSectorKey, parseLiveSector, serializeLiveSector)
}

export function LiveBlock() {
  const id = useId()
  const { data: user } = useCurrentUser()
  const { data: sectors = [] } = useSectors()
  const [sectorId, setSectorId] = useLiveSector()
  const { update } = useQueryState()
  const { tab, setTab } = useLiveTab()
  const isAdmin = user?.role === 'admin'
  const chosenSector = isAdmin ? sectorId : null
  const scope = useMemo<LiveFilters>(
    () =>
      chosenSector === null
        ? liveScope
        : { sectorIds: [chosenSector], assigneeIds: [], organizationIds: [] },
    [chosenSector],
  )
  const { data, error } = useLiveTickets(scope)
  const pending = usePendingTickets(scope)
  const [collapsed, toggle] = useLiveCollapsed()
  const Icon = collapsed ? ChevronDown : ChevronUp
  useEffect(() => {
    if (
      isAdmin &&
      sectorId !== null &&
      sectors.length > 0 &&
      !sectors.some((s) => s.id === sectorId)
    ) {
      setSectorId(null)
    }
  }, [isAdmin, sectorId, sectors, setSectorId])
  if (!user) {
    return null
  }
  const showSector = isAdmin && sectorId === null
  const sectorItems = [
    { value: 'all', label: 'Todos os setores' },
    ...sectors.map((sector) => ({ value: sector.id.toString(), label: sector.name })),
  ]
  const chooseSector = (value: string | null) => {
    const next = value === null || value === 'all' ? null : Number(value)
    setSectorId(next)
    update({
      [livePageParams.queue]: null,
      [livePageParams.progress]: null,
      [livePageParams.pending]: null,
    })
  }
  return (
    <section aria-labelledby={id} className="flex min-h-0 flex-col gap-1">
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
        {isAdmin && !collapsed && (
          <div className="ml-auto flex max-w-full flex-wrap items-center gap-2">
            <label htmlFor={`${id}-sector`} className="caption text-ink-soft">
              Setor do Ao vivo
            </label>
            <Select
              items={sectorItems}
              value={sectorId?.toString() ?? 'all'}
              onValueChange={chooseSector}
            >
              <SelectTrigger
                id={`${id}-sector`}
                size="sm"
                aria-label="Setor do Ao vivo"
                className="w-[calc(190px*var(--text-scale))] max-w-full"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {sectorItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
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
