import {
  ChevronDown,
  ChevronUp,
  CircleAlert,
  CirclePause,
  Inbox,
  MessagesSquare,
  ArrowRight,
} from 'lucide-react'
import { useCallback, useId, useState } from 'react'
import { Link } from 'react-router'
import {
  ContactCell,
  ContactLine,
  ContactLink,
  Count,
  EmptyList,
  FillerRows,
  livePageParams,
  livePageSize,
  useLivePage,
  useQueueActions,
} from '@/components/DashboardLive'
import { Pagination } from '@/components/Pagination'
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
import {
  type DashboardLiveTicket as LiveTicket,
  useDashboardPending,
  useDashboardTickets,
} from '@/lib/dashboard'
import { formatIdleTime } from '@/lib/format'
import { useQueryState } from '@/lib/paging'
import { cn } from '@/lib/utils'

export type LiveTab = 'fila' | 'atendimento' | 'pendentes'

export function useLiveTab() {
  const { params, update } = useQueryState()
  const raw = params.get('aba')
  const tab: LiveTab = raw === 'atendimento' || raw === 'pendentes' ? raw : 'fila'
  const setTab = (value: string) => update({ aba: value === 'fila' ? null : value })
  return { tab, setTab }
}

function Fila({
  tickets,
  showSector,
  fill,
}: {
  tickets: LiveTicket[]
  showSector: boolean
  fill: boolean
}) {
  const { assign, assume, cancel, dialog } = useQueueActions()
  const { sorted, current, shown, setPage } = useLivePage(tickets, livePageParams.queue)
  return (
    <div className={cn('flex flex-col gap-3', fill && 'min-h-0 flex-1')}>
      {assign.error && (
        <Alert variant="warning">
          <CircleAlert strokeWidth={1.7} aria-hidden />
          <AlertDescription>{assign.error.message}</AlertDescription>
        </Alert>
      )}
      <Card className={cn(fill && 'min-h-0 flex-1')}>
        {tickets.length === 0 ? (
          <EmptyList icon={Inbox} text="Nenhum chamado na fila." />
        ) : (
          <>
            <div className={cn('hidden md:block', fill && 'min-h-0 flex-1 overflow-y-auto')}>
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
                  {shown.map((ticket) => (
                    <TableRow key={ticket.id} className="relative">
                      <ContactCell ticket={ticket} showSector={showSector} />
                      <TableCell className="whitespace-nowrap text-right">
                        <p className="mono-num">{formatIdleTime(ticket.arrivedAt)}</p>
                        <p className="caption text-ink-faint">na fila</p>
                      </TableCell>
                      <TableCell className="w-0">
                        <div className="flex items-center justify-end gap-1">
                          {assume(ticket)}
                          {cancel(ticket)}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  <FillerRows rows={livePageSize - shown.length} action />
                </TableBody>
              </Table>
            </div>
            <ul
              className={cn(
                'divide-y divide-line-soft md:hidden',
                fill && 'min-h-0 flex-1 overflow-y-auto',
              )}
            >
              {shown.map((ticket) => (
                <li key={ticket.id} className="relative flex flex-col gap-1 px-4 py-3">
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
            <Pagination
              page={current}
              pageSize={livePageSize}
              total={sorted.length}
              noun={['chamado', 'chamados']}
              onPage={setPage}
              label="Paginação da Fila"
            />
          </>
        )}
      </Card>
      {dialog}
    </div>
  )
}

function ProgressFillerRows({ rows }: { rows: number }) {
  return Array.from({ length: rows }, (_, index) => (
    <TableRow
      key={`filler-${index}`}
      aria-hidden
      className="border-b border-transparent hover:bg-transparent"
    >
      <TableCell className="w-full max-w-0 whitespace-normal">
        <span className="body-strong">&nbsp;</span>
        <p className="caption truncate text-ink-faint">
          <span className="mono-num">&nbsp;</span>
        </p>
      </TableCell>
      <TableCell className="whitespace-nowrap text-right">
        <p className="flex h-[calc(19.5px*var(--text-scale))] items-center justify-end">&nbsp;</p>
        <p className="caption text-ink-faint">
          há <span className="mono-num">&nbsp;</span>
        </p>
      </TableCell>
    </TableRow>
  ))
}

function assigneeLabel(ticket: LiveTicket, user: User) {
  return (
    <p className="flex h-[calc(19.5px*var(--text-scale))] items-center justify-end">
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
  user,
  showSector,
  fill,
}: {
  tickets: LiveTicket[]
  user: User
  showSector: boolean
  fill: boolean
}) {
  const { sorted, current, shown, setPage } = useLivePage(tickets, livePageParams.progress)
  return (
    <Card className={cn(fill && 'min-h-0 flex-1')}>
      {tickets.length === 0 ? (
        <EmptyList icon={MessagesSquare} text="Nenhum chamado em atendimento." />
      ) : (
        <>
          <div className={cn('hidden md:block', fill && 'min-h-0 flex-1 overflow-y-auto')}>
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
                {shown.map((ticket) => (
                  <TableRow key={ticket.id} className="relative">
                    <ContactCell ticket={ticket} showSector={showSector} />
                    <TableCell className="whitespace-nowrap text-right">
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
                <ProgressFillerRows rows={livePageSize - shown.length} />
              </TableBody>
            </Table>
          </div>
          <ul
            className={cn(
              'divide-y divide-line-soft md:hidden',
              fill && 'min-h-0 flex-1 overflow-y-auto',
            )}
          >
            {shown.map((ticket) => (
              <li key={ticket.id} className="relative flex flex-col gap-1 px-4 py-3">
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
          <Pagination
            page={current}
            pageSize={livePageSize}
            total={sorted.length}
            noun={['chamado', 'chamados']}
            onPage={setPage}
            label="Paginação de Em atendimento"
          />
        </>
      )}
    </Card>
  )
}

function Pendentes({
  board,
  showSector,
  fill,
}: {
  board: ReturnType<typeof useDashboardPending>
  showSector: boolean
  fill: boolean
}) {
  const { data, error } = board
  const tickets = data?.tickets ?? []
  return (
    <div className={cn('flex flex-col gap-3', fill && 'min-h-0 flex-1')}>
      {error && (
        <Alert variant="warning">
          <CircleAlert strokeWidth={1.7} aria-hidden />
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      )}
      <Card className={cn(fill && 'min-h-0 flex-1')}>
        {data && tickets.length === 0 && (
          <EmptyList icon={CirclePause} text="Nenhum chamado pendente" />
        )}
        {tickets.length > 0 && (
          <>
            <div className={cn('hidden md:block', fill && 'min-h-0 flex-1 overflow-y-auto')}>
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
                  {tickets.map((ticket) => (
                    <TableRow key={ticket.id} className="relative">
                      <ContactCell ticket={ticket} className="max-w-0" showSector={showSector} />
                      <TableCell className="max-w-0 whitespace-normal">
                        <p className="truncate">{ticket.reason ?? '—'}</p>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-right">
                        <p className="mono-num">
                          {ticket.pendingAt ? formatIdleTime(ticket.pendingAt) : '—'}
                        </p>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <ul
              className={cn(
                'divide-y divide-line-soft md:hidden',
                fill && 'min-h-0 flex-1 overflow-y-auto',
              )}
            >
              {tickets.map((ticket) => (
                <li key={ticket.id} className="relative flex flex-col gap-1 px-4 py-3">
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
          </>
        )}
      </Card>
      <Link
        to="/chamados?aba=pendentes"
        className="caption inline-flex items-center gap-1 self-start px-1 text-accent-strong underline-offset-2 hover:underline"
      >
        Ver todos os pendentes em Chamados
        <ArrowRight strokeWidth={1.7} className="size-3.5" aria-hidden />
      </Link>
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
  showSector,
  listLabel,
  fill = false,
}: {
  tab: LiveTab
  onTabChange: (value: string) => void
  data: ReturnType<typeof useDashboardTickets>['data']
  error: ReturnType<typeof useDashboardTickets>['error']
  pending: ReturnType<typeof useDashboardPending>
  user: User
  showSector: boolean
  listLabel: string
  fill?: boolean
}) {
  return (
    <Tabs value={tab} onValueChange={onTabChange} className={cn(fill && 'min-h-0 flex-1')}>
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
      {error && (
        <Alert variant="warning">
          <CircleAlert strokeWidth={1.7} aria-hidden />
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      )}
      <TabsContent value="fila" className={cn(fill && 'flex min-h-0 flex-col')}>
        {data && <Fila tickets={data.queued} showSector={showSector} fill={fill} />}
      </TabsContent>
      <TabsContent value="atendimento" className={cn(fill && 'flex min-h-0 flex-col')}>
        {data && (
          <EmAtendimento
            tickets={data.inProgress}
            user={user}
            showSector={showSector}
            fill={fill}
          />
        )}
      </TabsContent>
      <TabsContent value="pendentes" className={cn(fill && 'flex min-h-0 flex-col')}>
        <Pendentes board={pending} showSector={showSector} fill={fill} />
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
  } catch {}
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

export function LiveBlock() {
  const id = useId()
  const { data: user } = useCurrentUser()
  const { tab, setTab } = useLiveTab()
  const { data, error } = useDashboardTickets('')
  const pending = useDashboardPending(undefined)
  const [collapsed, toggle] = useLiveCollapsed()
  const Icon = collapsed ? ChevronDown : ChevronUp
  if (!user) {
    return null
  }
  const showSector = user.role === 'admin'
  return (
    <section aria-labelledby={id} className="flex min-h-0 flex-col gap-2">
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
          showSector={showSector}
          listLabel="Listas ao vivo"
          fill
        />
      )}
    </section>
  )
}
