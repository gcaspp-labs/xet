import { UserCheck, type LucideIcon } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { CancelQueueButton } from '@/components/QueueCancel'
import { QueueMergeDialog, type QueueMergeTicket } from '@/components/QueueMergeSheet'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyMedia } from '@/components/ui/empty'
import { TableCell, TableRow } from '@/components/ui/table'
import { type User, useCurrentUser } from '@/lib/auth'
import { useAssignTicket } from '@/lib/conversation'
import { type LiveTicket, type PendingTicket } from '@/lib/dashboard'
import { formatIdleTime, organizationLabel } from '@/lib/format'
import { useQueryState } from '@/lib/paging'
import { canCancelFromQueue } from '@/lib/permissions'
import { cn } from '@/lib/utils'

export const livePageSize = 5

export const livePageParams = {
  queue: 'paginaFila',
  progress: 'paginaAtendimento',
  pending: 'paginaPendentes',
} as const

function pageIn(params: URLSearchParams, name: string) {
  const page = Math.trunc(Number(params.get(name)))
  return page >= 1 ? page : 1
}

export function byArrivalDesc<T extends { arrivedAt: string }>(a: T, b: T) {
  return b.arrivedAt.localeCompare(a.arrivedAt)
}

function usePagedTickets<T>(
  tickets: T[],
  asked: number,
  setPage: (next: number) => void,
  sort?: (a: T, b: T) => number,
) {
  const sorted = useMemo(() => (sort ? [...tickets].sort(sort) : tickets), [tickets, sort])
  const totalPages = Math.max(1, Math.ceil(sorted.length / livePageSize))
  const current = Math.min(asked, totalPages)
  return {
    sorted,
    current,
    shown: sorted.slice((current - 1) * livePageSize, current * livePageSize),
    setPage,
  }
}

export function useLivePage<T>(tickets: T[], name: string, sort?: (a: T, b: T) => number) {
  const { params, update } = useQueryState()
  const asked = pageIn(params, name)
  return usePagedTickets(
    tickets,
    asked,
    (next: number) => update({ [name]: next === 1 ? null : String(next) }),
    sort,
  )
}

export function useLocalLivePage<T>(tickets: T[], sort?: (a: T, b: T) => number) {
  const [page, setPage] = useState(1)
  return usePagedTickets(tickets, page, setPage, sort)
}

export function Count({ value }: { value: number }) {
  return <span className="mono-num font-semibold text-accent-strong">({value})</span>
}

export function AssigneeOf({
  ticket,
  user,
  nameClassName,
}: {
  ticket: LiveTicket
  user: User
  nameClassName?: string
}) {
  if (ticket.assignee?.id === user.id) return <Badge tone="success">Você</Badge>
  if (!ticket.assignee) return null
  return <span className={cn('min-w-0 truncate', nameClassName)}>{ticket.assignee.name}</span>
}

export function EmptyList({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  return (
    <Empty>
      <EmptyMedia>
        <Icon strokeWidth={1.7} aria-hidden />
      </EmptyMedia>
      <EmptyDescription>{text}</EmptyDescription>
    </Empty>
  )
}

// Altura de uma linha do corpo da tabela (body-sm: 13px × 1.5 com o --text-scale),
// usada na linha do responsável e no filler para as linhas das três listas baterem.
export const tableRowLine = 'flex h-[1lh] items-center justify-end'

export const liveRowHeight = 'h-[calc(0.75rem_+_2.45rem*var(--text-scale))]'

export const liveListHeight =
  'h-[min(calc(6.5rem_+_12.25rem*var(--text-scale)),16dvh)] md:h-[calc(6.5rem_+_12.25rem*var(--text-scale))] md:[@media(max-height:800px)]:h-[min(calc(6.5rem_+_12.25rem*var(--text-scale)),calc(100dvh_-_37rem))]'

export const liveMobileRowHeight = 'h-[calc(5.3rem*var(--text-scale))]'

export function PendingRowCells({
  ticket,
  showSector = false,
}: {
  ticket?: PendingTicket
  showSector?: boolean
}) {
  return (
    <>
      {ticket ? (
        <ContactCell ticket={ticket} className="max-w-0" showSector={showSector} />
      ) : (
        <TableCell className="max-w-0 whitespace-normal py-1.5">
          <span className="body-strong">&nbsp;</span>
          <p className="caption truncate text-ink-faint">&nbsp;</p>
        </TableCell>
      )}
      <TableCell className="max-w-0 whitespace-normal py-1.5">
        <p className="truncate">{ticket ? (ticket.reason ?? '—') : '\u00a0'}</p>
      </TableCell>
      <TableCell className="whitespace-nowrap text-right py-1.5">
        <p className="mono-num">
          {ticket ? (ticket.pendingAt ? formatIdleTime(ticket.pendingAt) : '—') : '\u00a0'}
        </p>
      </TableCell>
    </>
  )
}

export function FillerRows({
  rows,
  variant,
}: {
  rows: number
  variant: 'queue' | 'progress' | 'pending'
}) {
  return Array.from({ length: rows }, (_, index) => (
    <TableRow
      key={`filler-${index}`}
      aria-hidden
      className={cn(liveRowHeight, 'border-b border-transparent hover:bg-transparent')}
    >
      {variant === 'pending' ? (
        <PendingRowCells />
      ) : (
        <>
          <TableCell className="w-full max-w-0 whitespace-normal py-1.5">
            <span className="body-strong">&nbsp;</span>
            <p className="caption truncate text-ink-faint">
              <span className="mono-num">&nbsp;</span>
            </p>
          </TableCell>
          <TableCell className="whitespace-nowrap text-right py-1.5">
            <p className={cn(tableRowLine, 'mono-num')}>&nbsp;</p>
            <p className="caption text-ink-faint">
              {variant === 'progress' ? (
                <>
                  há <span className="mono-num">&nbsp;</span>
                </>
              ) : (
                <>&nbsp;</>
              )}
            </p>
          </TableCell>
          {variant === 'queue' && <TableCell className="w-0 py-1.5" />}
        </>
      )}
    </TableRow>
  ))
}

export type ContactTicket = {
  id: number
  protocol: string
  contact: { name: string }
  organizationName: string | null
  municipalityName: string | null
  sector?: { name: string }
}

function ticketOrganization(ticket: ContactTicket) {
  return ticket.organizationName
    ? organizationLabel(ticket.organizationName, ticket.municipalityName)
    : 'Não cadastrado'
}

export function ContactLink({ ticket, className }: { ticket: ContactTicket; className?: string }) {
  return (
    <Link
      to={`/chamados/${ticket.id}`}
      className={cn(
        'body-strong underline-offset-2 after:absolute after:inset-0 hover:text-accent-strong hover:underline',
        className,
      )}
    >
      {ticket.contact.name}
    </Link>
  )
}

export function ContactLine({
  ticket,
  lead,
  showSector = false,
}: {
  ticket: ContactTicket
  lead?: ReactNode
  showSector?: boolean
}) {
  return (
    <p className="caption truncate text-ink-faint">
      {lead && (
        <>
          {lead}
          {' · '}
        </>
      )}
      <span className="mono-num">{ticket.protocol}</span>
      {' · '}
      {ticketOrganization(ticket)}
      {showSector && ticket.sector && (
        <>
          {' · '}
          {ticket.sector.name}
        </>
      )}
    </p>
  )
}

export function ContactCell({
  ticket,
  className = 'w-full max-w-0',
  showSector = false,
}: {
  ticket: ContactTicket
  className?: string
  showSector?: boolean
}) {
  return (
    <TableCell className={cn('whitespace-normal py-1.5', className)}>
      <ContactLink ticket={ticket} className="block truncate" />
      <ContactLine ticket={ticket} showSector={showSector} />
    </TableCell>
  )
}

export function useQueueActions() {
  const { data: user } = useCurrentUser()
  const assign = useAssignTicket()
  const navigate = useNavigate()
  const [mergeTicket, setMergeTicket] = useState<QueueMergeTicket | null>(null)
  const assume = (ticket: LiveTicket) => (
    <Button
      size="sm"
      className="relative z-10"
      disabled={assign.isPending}
      aria-label={`Assumir chamado de ${ticket.contact.name}`}
      onClick={() =>
        assign.mutate(
          { ticketId: ticket.id, sectorId: ticket.sector.id },
          {
            onSuccess: () => {
              toast.success('Chamado assumido')
              void navigate(`/chamados/${ticket.id}`)
            },
          },
        )
      }
    >
      <UserCheck strokeWidth={1.7} aria-hidden />
      Assumir
    </Button>
  )
  const cancel = (ticket: LiveTicket) =>
    user && canCancelFromQueue(ticket.sector.id, user) ? (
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
    ) : null
  const dialog = <QueueMergeDialog ticket={mergeTicket} onClose={() => setMergeTicket(null)} />
  return { assign, assume, cancel, dialog }
}
