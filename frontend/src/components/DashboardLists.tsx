import { CircleAlert, Inbox, MessagesSquare } from 'lucide-react'
import { type ReactNode } from 'react'
import {
  ContactCell,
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
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableRow } from '@/components/ui/table'
import { useCurrentUser } from '@/lib/auth'
import { type DashboardLiveTicket as LiveTicket, useDashboardTickets } from '@/lib/dashboard'
import { formatIdleTime } from '@/lib/format'

function ListCard({
  titleId,
  title,
  count,
  empty,
  tickets,
  pageName,
  action,
  row,
}: {
  titleId: string
  title: string
  count: number
  empty: ReactNode
  tickets: LiveTicket[]
  pageName: string
  action: boolean
  row: (ticket: LiveTicket) => ReactNode
}) {
  const { sorted, current, shown, setPage } = useLivePage(tickets, pageName)
  return (
    <Card role="region" aria-labelledby={titleId}>
      <CardHeader className="bg-muted">
        <CardTitle id={titleId}>
          {title} <Count value={count} />
        </CardTitle>
      </CardHeader>
      {sorted.length > 0 ? (
        <>
          <Table>
            <TableBody>
              {shown.map((ticket) => row(ticket))}
              <FillerRows rows={livePageSize - shown.length} action={action} />
            </TableBody>
          </Table>
          <Pagination
            page={current}
            pageSize={livePageSize}
            total={sorted.length}
            noun={['chamado', 'chamados']}
            onPage={setPage}
          />
        </>
      ) : (
        empty
      )}
    </Card>
  )
}

export function DashboardLists({
  sectorId,
  assigneeId,
  organizationId,
  showSector,
}: {
  sectorId?: number
  assigneeId?: number
  organizationId?: number
  showSector: boolean
}) {
  const params = new URLSearchParams()
  if (sectorId !== undefined) params.set('sectorId', String(sectorId))
  if (assigneeId !== undefined) params.set('assigneeId', String(assigneeId))
  if (organizationId !== undefined) params.set('organizationId', String(organizationId))
  const search = params.toString()
  const { data, error } = useDashboardTickets(search)
  const { data: user } = useCurrentUser()
  const { assign, assume, cancel, dialog } = useQueueActions()
  return (
    <div className="flex flex-col gap-3">
      {(error || assign.error) && (
        <Alert variant="warning">
          <CircleAlert strokeWidth={1.7} aria-hidden />
          <AlertDescription>{(error || assign.error)?.message}</AlertDescription>
        </Alert>
      )}
      {data && (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <ListCard
            titleId="board-queue-title"
            title="Fila"
            count={data.queued.length}
            tickets={data.queued}
            pageName={livePageParams.queue}
            action
            empty={<EmptyList icon={Inbox} text="Nenhum chamado na fila." />}
            row={(ticket) => (
              <TableRow key={ticket.id} className="relative">
                <ContactCell ticket={ticket} />
                <TableCell className="whitespace-nowrap text-right">
                  <p className="mono-num">{formatIdleTime(ticket.arrivedAt)}</p>
                  {showSector && <p className="caption text-ink-faint">{ticket.sector.name}</p>}
                </TableCell>
                <TableCell className="w-0">
                  <div className="flex items-center justify-end gap-1">
                    {assume(ticket)}
                    {cancel(ticket)}
                  </div>
                </TableCell>
              </TableRow>
            )}
          />
          <ListCard
            titleId="board-progress-title"
            title="Em atendimento"
            count={data.inProgress.length}
            tickets={data.inProgress}
            pageName={livePageParams.progress}
            action={false}
            empty={<EmptyList icon={MessagesSquare} text="Nenhum chamado em atendimento." />}
            row={(ticket) => (
              <TableRow key={ticket.id} className="relative">
                <ContactCell ticket={ticket} />
                <TableCell className="whitespace-nowrap text-right">
                  <p>
                    {ticket.assignee?.id === user?.id ? (
                      <Badge tone="success">Você</Badge>
                    ) : (
                      ticket.assignee?.name
                    )}
                  </p>
                  <p className="caption text-ink-faint">
                    <span className="mono-num">
                      {ticket.assignedAt && formatIdleTime(ticket.assignedAt)}
                    </span>
                    {showSector && ` · ${ticket.sector.name}`}
                  </p>
                </TableCell>
              </TableRow>
            )}
          />
        </div>
      )}
      <p className="caption text-ink-faint">Ao vivo. Período e módulo não filtram as listas.</p>
      {dialog}
    </div>
  )
}
