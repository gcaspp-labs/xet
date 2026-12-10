import { ArrowRight, CircleAlert, CirclePause, Inbox, MessagesSquare } from 'lucide-react'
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
import { PageContent, Topbar } from '@/components/Topbar'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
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
import { useSectors } from '@/lib/admin'
import { type User, useCurrentUser } from '@/lib/auth'
import {
  type DashboardLiveTicket as LiveTicket,
  useDashboardPending,
  useDashboardTickets,
} from '@/lib/dashboard'
import { formatIdleTime } from '@/lib/format'
import { useQueryState } from '@/lib/paging'

type Tab = 'fila' | 'atendimento' | 'pendentes'

function Fila({ tickets }: { tickets: LiveTicket[] }) {
  const { assign, assume, cancel, dialog } = useQueueActions()
  const { sorted, current, shown, setPage } = useLivePage(tickets, livePageParams.queue)
  return (
    <div className="flex flex-col gap-3">
      {assign.error && (
        <Alert variant="warning">
          <CircleAlert strokeWidth={1.7} aria-hidden />
          <AlertDescription>{assign.error.message}</AlertDescription>
        </Alert>
      )}
      <Card>
        {tickets.length === 0 ? (
          <EmptyList icon={Inbox} text="Nenhum chamado na fila." />
        ) : (
          <>
            <div className="hidden md:block">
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
                      <ContactCell ticket={ticket} />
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
            <ul className="divide-y divide-line-soft md:hidden">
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
            />
          </>
        )}
      </Card>
      {dialog}
    </div>
  )
}

function assigneeLabel(ticket: LiveTicket, user: User) {
  return ticket.assignee?.id === user.id ? (
    <Badge tone="success">Você</Badge>
  ) : (
    <p className="truncate">{ticket.assignee?.name}</p>
  )
}

function EmAtendimento({ tickets, user }: { tickets: LiveTicket[]; user: User }) {
  const { sorted, current, shown, setPage } = useLivePage(tickets, livePageParams.progress)
  return (
    <Card>
      {tickets.length === 0 ? (
        <EmptyList icon={MessagesSquare} text="Nenhum chamado em atendimento." />
      ) : (
        <>
          <div className="hidden md:block">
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
                    <ContactCell ticket={ticket} />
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
                <FillerRows rows={livePageSize - shown.length} />
              </TableBody>
            </Table>
          </div>
          <ul className="divide-y divide-line-soft md:hidden">
            {shown.map((ticket) => (
              <li key={ticket.id} className="relative flex flex-col gap-1 px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <ContactLink ticket={ticket} className="min-w-0 flex-1 truncate" />
                  <div className="shrink-0">{assigneeLabel(ticket, user)}</div>
                </div>
                <ContactLine
                  ticket={ticket}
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
          />
        </>
      )}
    </Card>
  )
}

function Pendentes({ board }: { board: ReturnType<typeof useDashboardPending> }) {
  const { data, error } = board
  const tickets = data?.tickets ?? []
  return (
    <div className="flex flex-col gap-3">
      {error && (
        <Alert variant="warning">
          <CircleAlert strokeWidth={1.7} aria-hidden />
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      )}
      <Card>
        {data && tickets.length === 0 && (
          <EmptyList icon={CirclePause} text="Nenhum chamado pendente" />
        )}
        {tickets.length > 0 && (
          <>
            <div className="hidden md:block">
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
                      <ContactCell ticket={ticket} className="max-w-0" />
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
            <ul className="divide-y divide-line-soft md:hidden">
              {tickets.map((ticket) => (
                <li key={ticket.id} className="relative flex flex-col gap-1 px-4 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <ContactLink ticket={ticket} className="min-w-0 flex-1 truncate" />
                    <p className="mono-num shrink-0">
                      {ticket.pendingAt ? formatIdleTime(ticket.pendingAt) : '—'}
                    </p>
                  </div>
                  <ContactLine ticket={ticket} />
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

export default function AgentDashboardPage() {
  const { data: user } = useCurrentUser()
  const { data: sectors = [] } = useSectors()
  const { params, update } = useQueryState()
  const raw = params.get('aba')
  const tab: Tab = raw === 'atendimento' || raw === 'pendentes' ? raw : 'fila'
  const { data, error } = useDashboardTickets('')
  const pending = useDashboardPending(undefined)
  if (!user) {
    return null
  }
  return (
    <>
      <Topbar breadcrumb={sectors[0]?.name} title="Dashboard" />
      <PageContent>
        <Tabs
          value={tab}
          onValueChange={(value) => update({ aba: value === 'fila' ? null : value })}
        >
          <TabsList aria-label="Listas do setor">
            <TabsTrigger value="fila">
              Fila {data && <Count value={data.queued.length} />}
            </TabsTrigger>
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
          <TabsContent value="fila">{data && <Fila tickets={data.queued} />}</TabsContent>
          <TabsContent value="atendimento">
            {data && <EmAtendimento tickets={data.inProgress} user={user} />}
          </TabsContent>
          <TabsContent value="pendentes">
            <Pendentes board={pending} />
          </TabsContent>
        </Tabs>
        <p className="caption text-ink-faint">
          Ao vivo. As listas se atualizam sozinhas quando um chamado muda.
        </p>
      </PageContent>
    </>
  )
}
