import { CircleAlert, MessagesSquare } from 'lucide-react'
import { useMemo, useState } from 'react'
import { EmptyList, byArrivalDesc, livePageSize } from '@/components/LiveListParts'
import { Pagination } from '@/components/Pagination'
import { TicketViewerDialog } from '@/components/TicketViewer'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import type { User } from '@/lib/auth'
import type { LiveTicket } from '@/lib/dashboard'
import { formatIdleTime, organizationLabel } from '@/lib/format'
import { cn } from '@/lib/utils'

const rowHeight = 'h-[calc(3.7rem*var(--text-scale)_+_1.25rem)]'
const listHeight = 'h-[calc(18.5rem*var(--text-scale)_+_6.25rem)]'
const paginationSlot = 'h-[calc(3rem*var(--text-scale)_+_1.75rem)]'

function organizationOf(ticket: LiveTicket) {
  return ticket.organizationName
    ? organizationLabel(ticket.organizationName, ticket.municipalityName)
    : 'Não cadastrado'
}

function assigneeOf(ticket: LiveTicket, user: User) {
  return ticket.assignee?.id === user.id ? (
    <Badge tone="success">Você</Badge>
  ) : (
    <span className="caption block truncate text-ink-soft">
      {ticket.assignee?.name ?? 'Sem responsável'}
    </span>
  )
}

export function EmAtendimentoPanel({
  tickets,
  loaded,
  error,
  user,
  showSector,
}: {
  tickets: LiveTicket[]
  loaded: boolean
  error: string | null
  user: User
  showSector: boolean
}) {
  const [page, setPage] = useState(1)
  const [viewing, setViewing] = useState<{ ticketId: number; trigger: HTMLElement } | null>(null)
  const sorted = useMemo(() => [...tickets].sort(byArrivalDesc), [tickets])
  const totalPages = Math.max(1, Math.ceil(sorted.length / livePageSize))
  const current = Math.min(page, totalPages)
  const shown = sorted.slice((current - 1) * livePageSize, current * livePageSize)
  const visible = error ? [] : shown

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className={cn('relative min-h-0 overflow-hidden', listHeight)}>
        {error ? (
          <div className="absolute inset-0 flex items-center justify-center bg-card p-4">
            <Alert variant="warning" className="max-w-md">
              <CircleAlert strokeWidth={1.7} aria-hidden />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          </div>
        ) : loaded && tickets.length === 0 ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
            <EmptyList icon={MessagesSquare} text="Nenhum chamado em atendimento." />
          </div>
        ) : (
          <ul
            aria-label="Chamados em atendimento"
            className="h-full divide-y divide-line-soft overflow-y-auto"
          >
            {visible.map((ticket) => (
              <li
                key={ticket.id}
                className={cn(
                  'relative flex flex-col justify-center gap-0.5 overflow-hidden py-2',
                  rowHeight,
                )}
              >
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(event) =>
                      setViewing({ ticketId: ticket.id, trigger: event.currentTarget })
                    }
                    title={`Abrir ${ticket.protocol}`}
                    className="body-strong min-w-0 flex-1 truncate text-left underline-offset-2 after:absolute after:inset-0 hover:text-accent-strong hover:underline"
                  >
                    {ticket.contact.name}
                  </button>
                  <div className="max-w-[45%] shrink-0">{assigneeOf(ticket, user)}</div>
                </div>
                <p className="caption truncate text-ink-faint">
                  <span className="mono-num">{ticket.protocol}</span>
                  {' · '}
                  {organizationOf(ticket)}
                  {showSector && ticket.sector && ` · ${ticket.sector.name}`}
                </p>
                <p className="caption text-ink-faint">
                  há{' '}
                  <span className="mono-num">
                    {ticket.assignedAt ? formatIdleTime(ticket.assignedAt) : '—'}
                  </span>
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div
        className={cn('flex shrink-0 items-center', paginationSlot)}
        aria-hidden={sorted.length <= livePageSize ? true : undefined}
      >
        {sorted.length > livePageSize && (
          <Pagination
            page={current}
            pageSize={livePageSize}
            total={sorted.length}
            noun={['chamado', 'chamados']}
            onPage={setPage}
            label="Paginação de Em atendimento"
            compact
          />
        )}
      </div>
      <TicketViewerDialog
        ticketId={viewing?.ticketId ?? null}
        trigger={viewing?.trigger ?? null}
        onClose={() => setViewing(null)}
      />
    </div>
  )
}
