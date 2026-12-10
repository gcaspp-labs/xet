import {
  ArrowRight,
  CircleAlert,
  CirclePause,
  Inbox,
  MessagesSquare,
  UserCheck,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Pagination } from '@/components/Pagination'
import { CancelQueueButton } from '@/components/QueueCancel'
import { QueueMergeDialog, type QueueMergeTicket } from '@/components/QueueMergeSheet'
import { PageContent, Topbar } from '@/components/Topbar'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyMedia } from '@/components/ui/empty'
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
import { useAssignTicket } from '@/lib/conversation'
import {
  type DashboardLiveTicket as LiveTicket,
  useDashboardPending,
  useDashboardTickets,
} from '@/lib/dashboard'
import { formatIdleTime, organizationLabel } from '@/lib/format'
import { useQueryState } from '@/lib/paging'
import { canCancelFromQueue } from '@/lib/permissions'

const pageSize = 5

const pageParams = { fila: 'paginaFila', atendimento: 'paginaAtendimento' } as const

type Tab = 'fila' | 'atendimento' | 'pendentes'

function pageIn(params: URLSearchParams, name: string) {
  const page = Math.trunc(Number(params.get(name)))
  return page >= 1 ? page : 1
}

function Count({ value }: { value: number }) {
  return <span className="mono-num font-semibold text-accent-strong">({value})</span>
}

function organization(ticket: {
  organizationName: string | null
  municipalityName: string | null
}) {
  return ticket.organizationName
    ? organizationLabel(ticket.organizationName, ticket.municipalityName)
    : 'Não cadastrado'
}

function Contact({ ticket }: { ticket: LiveTicket }) {
  return (
    <TableCell className="w-full max-w-0 whitespace-normal">
      <Link
        to={`/chamados/${ticket.id}`}
        className="body-strong underline-offset-2 after:absolute after:inset-0 hover:text-accent-strong hover:underline"
      >
        {ticket.contact.name}
      </Link>
      <p className="caption truncate text-ink-faint">
        <span className="mono-num">{ticket.protocol}</span>
        {' · '}
        {organization(ticket)}
      </p>
    </TableCell>
  )
}

function FillerRows({ columns, rows }: { columns: number; rows: number }) {
  return Array.from({ length: rows }, (_, index) => (
    <TableRow key={`filler-${index}`} aria-hidden className="hover:bg-transparent">
      {Array.from({ length: columns }, (_, column) => (
        <TableCell key={column} className="whitespace-nowrap">
          <p className="mono-num">&nbsp;</p>
        </TableCell>
      ))}
    </TableRow>
  ))
}

function EmptyList({ icon: Icon, text }: { icon: typeof Inbox; text: string }) {
  return (
    <Empty>
      <EmptyMedia>
        <Icon strokeWidth={1.7} aria-hidden />
      </EmptyMedia>
      <EmptyDescription>{text}</EmptyDescription>
    </Empty>
  )
}

function useListPage(tickets: LiveTicket[], name: string) {
  const { params, update } = useQueryState()
  const sorted = [...tickets].sort((a, b) => b.arrivedAt.localeCompare(a.arrivedAt))
  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize))
  const asked = pageIn(params, name)
  const current = Math.min(asked, totalPages)
  useEffect(() => {
    if (asked > totalPages) {
      update({ [name]: totalPages === 1 ? null : String(totalPages) }, true)
    }
  }, [asked, name, totalPages, update])
  return {
    sorted,
    current,
    shown: sorted.slice((current - 1) * pageSize, current * pageSize),
    setPage: (next: number) => update({ [name]: next === 1 ? null : String(next) }),
  }
}

function Fila({ tickets, user }: { tickets: LiveTicket[]; user: User }) {
  const assign = useAssignTicket()
  const navigate = useNavigate()
  const [mergeTicket, setMergeTicket] = useState<QueueMergeTicket | null>(null)
  const { sorted, current, shown, setPage } = useListPage(tickets, pageParams.fila)
  const makeAssign = (ticket: LiveTicket) => () =>
    assign.mutate(
      { ticketId: ticket.id, sectorId: ticket.sector.id },
      {
        onSuccess: () => {
          toast.success('Chamado assumido')
          void navigate(`/chamados/${ticket.id}`)
        },
      },
    )
  const cancel = (ticket: LiveTicket) =>
    canCancelFromQueue(ticket.sector.id, user) && (
      <CancelQueueButton
        contactName={ticket.contact.name}
        onClick={() =>
          setMergeTicket({
            id: ticket.id,
            contactName: ticket.contact.name,
            sectorId: ticket.sector.id,
          })
        }
      />
    )
  const assume = (ticket: LiveTicket) => (
    <Button
      size="sm"
      className="relative z-10"
      disabled={assign.isPending}
      aria-label={`Assumir chamado de ${ticket.contact.name}`}
      onClick={makeAssign(ticket)}
    >
      <UserCheck strokeWidth={1.7} aria-hidden />
      Assumir
    </Button>
  )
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
                      <Contact ticket={ticket} />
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
                  <FillerRows columns={3} rows={pageSize - shown.length} />
                </TableBody>
              </Table>
            </div>
            <ul className="divide-y divide-line-soft md:hidden">
              {shown.map((ticket) => (
                <li key={ticket.id} className="relative flex flex-col gap-1 px-4 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <Link
                      to={`/chamados/${ticket.id}`}
                      className="body-strong min-w-0 flex-1 truncate underline-offset-2 after:absolute after:inset-0 hover:text-accent-strong hover:underline"
                    >
                      {ticket.contact.name}
                    </Link>
                    <div className="flex shrink-0 items-center gap-1">
                      {assume(ticket)}
                      {cancel(ticket)}
                    </div>
                  </div>
                  <p className="caption truncate text-ink-faint">
                    <span className="mono-num">{formatIdleTime(ticket.arrivedAt)}</span>
                    {' · '}
                    <span className="mono-num">{ticket.protocol}</span>
                    {' · '}
                    {organization(ticket)}
                  </p>
                </li>
              ))}
            </ul>
            <Pagination
              page={current}
              pageSize={pageSize}
              total={sorted.length}
              noun={['chamado', 'chamados']}
              onPage={setPage}
            />
          </>
        )}
      </Card>
      <QueueMergeDialog ticket={mergeTicket} onClose={() => setMergeTicket(null)} />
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
  const { sorted, current, shown, setPage } = useListPage(tickets, pageParams.atendimento)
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
                    <Contact ticket={ticket} />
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
                <FillerRows columns={2} rows={pageSize - shown.length} />
              </TableBody>
            </Table>
          </div>
          <ul className="divide-y divide-line-soft md:hidden">
            {shown.map((ticket) => (
              <li key={ticket.id} className="relative flex flex-col gap-1 px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <Link
                    to={`/chamados/${ticket.id}`}
                    className="body-strong min-w-0 flex-1 truncate underline-offset-2 after:absolute after:inset-0 hover:text-accent-strong hover:underline"
                  >
                    {ticket.contact.name}
                  </Link>
                  <div className="shrink-0">{assigneeLabel(ticket, user)}</div>
                </div>
                <p className="caption truncate text-ink-faint">
                  há{' '}
                  <span className="mono-num">
                    {ticket.assignedAt ? formatIdleTime(ticket.assignedAt) : '—'}
                  </span>
                  {' · '}
                  <span className="mono-num">{ticket.protocol}</span>
                  {' · '}
                  {organization(ticket)}
                </p>
              </li>
            ))}
          </ul>
          <Pagination
            page={current}
            pageSize={pageSize}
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
                      <TableCell className="max-w-0 whitespace-normal">
                        <Link
                          to={`/chamados/${ticket.id}`}
                          className="body-strong underline-offset-2 after:absolute after:inset-0 hover:text-accent-strong hover:underline"
                        >
                          {ticket.contact.name}
                        </Link>
                        <p className="caption truncate text-ink-faint">
                          <span className="mono-num">{ticket.protocol}</span>
                          {' · '}
                          {organization(ticket)}
                        </p>
                      </TableCell>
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
                    <Link
                      to={`/chamados/${ticket.id}`}
                      className="body-strong min-w-0 flex-1 truncate underline-offset-2 after:absolute after:inset-0 hover:text-accent-strong hover:underline"
                    >
                      {ticket.contact.name}
                    </Link>
                    <p className="mono-num shrink-0">
                      {ticket.pendingAt ? formatIdleTime(ticket.pendingAt) : '—'}
                    </p>
                  </div>
                  <p className="caption truncate text-ink-faint">
                    <span className="mono-num">{ticket.protocol}</span>
                    {' · '}
                    {organization(ticket)}
                  </p>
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
          onValueChange={(value: string) =>
            update({ aba: value === 'fila' ? null : String(value) })
          }
        >
          <TabsList aria-label="Listas do setor">
            <TabsTrigger value="fila">
              Fila {data && <Count value={data.queued.length} />}
            </TabsTrigger>
            <TabsTrigger value="atendimento">
              <span className="sm:hidden">Atendimento</span>
              <span className="hidden sm:inline">Em atendimento</span>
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
          <TabsContent value="fila">
            {data && <Fila tickets={data.queued} user={user} />}
          </TabsContent>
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
