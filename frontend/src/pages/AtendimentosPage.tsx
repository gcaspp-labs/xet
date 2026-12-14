import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  CircleAlert,
  Inbox,
  ListFilter,
  Plus,
  X,
} from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { Link } from 'react-router'
import { ClosedTicketFilterFields } from '@/components/ClosedTicketFilterFields'
import { ColumnFilterMenu, ColumnFilterTag } from '@/components/ColumnFilter'
import { LegacyLaunchNotice, LegacyLaunchStatus } from '@/components/LegacyLaunchStatus'
import { MergedIntoLink } from '@/components/MergedIntoLink'
import { Pagination } from '@/components/Pagination'
import { PhoneRegistrationSheet } from '@/components/PhoneRegistrationSheet'
import { MatchLine } from '@/components/SearchMatch'
import { SearchBox } from '@/components/SearchBox'
import { Topbar } from '@/components/Topbar'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Empty, EmptyDescription, EmptyMedia } from '@/components/ui/empty'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHeader, TableRow } from '@/components/ui/table'
import { useIsMobile } from '@/hooks/use-mobile'
import { useSectors } from '@/lib/admin'
import { useCurrentUser } from '@/lib/auth'
import { PhoneTag } from '@/components/TicketChannel'
import {
  type ClosedTicket,
  type ClosedTicketColumnKey,
  type ClosedTicketFilterValues,
  type ClosedTicketsFilter,
  closedTicketColumnLabels,
  closedTicketColumns,
  cloneFilterValues,
  defaultClosedTicketColumn,
  emptyFilterValues,
  isFilterActive,
  periodSummary,
  situationLabel,
  useClosedTicketFilterOptions,
  useClosedTickets,
  useClosedTicketsFilter,
  useOrganizationNames,
} from '@/lib/closed-tickets'
import { closureTypeLabels, formatPhone } from '@/lib/format'
import { legacyLaunchStateMeta } from '@/lib/legacy-launch'
import { type PagedList, sortParamsFor, usePagedList } from '@/lib/paging'
import { cn } from '@/lib/utils'

const dayFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' })
const dateFormat = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})
const timeFormat = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  hour: '2-digit',
  minute: '2-digit',
})

function formatClosedAt(value: string) {
  const moment = new Date(value)
  const day =
    dayFormat.format(moment) === dayFormat.format(new Date()) ? 'Hoje' : dateFormat.format(moment)
  return `${day} ${timeFormat.format(moment)}`
}

function Faint({ children }: { children: ReactNode }) {
  return <span className="text-ink-faint">{children}</span>
}

function ticketOrganization(ticket: ClosedTicket) {
  return ticket.organizationName
    ? `${ticket.organizationName}${ticket.municipalityName ? ` · ${ticket.municipalityName}` : ''}`
    : undefined
}

function SituationBadge({ ticket }: { ticket: ClosedTicket }) {
  const type = ticket.closureType ?? 'resolved'
  return <Badge tone={type === 'cancelled' ? 'danger' : 'neutral'}>{closureTypeLabels[type]}</Badge>
}

function TransferredTo({ name }: { name: string }) {
  return <span className="caption text-ink-faint">para {name}</span>
}

function SituationCell({ ticket }: { ticket: ClosedTicket }) {
  return (
    <span className="flex flex-col items-start gap-(--space-4)">
      <SituationBadge ticket={ticket} />
      {ticket.channel === 'phone' && <PhoneTag />}
      {ticket.transferredTo && <TransferredTo name={ticket.transferredTo.name} />}
      {ticket.mergedInto && (
        <MergedIntoLink mergedInto={ticket.mergedInto} className="relative z-10" />
      )}
    </span>
  )
}

function ModulesCell({ modules }: { modules: string[] }) {
  return modules.length > 0 ? (
    <span className="flex max-w-[105px] flex-col gap-(--space-4)">
      {modules.map((module) => (
        <Badge key={module} variant="tag" className="block max-w-full truncate" title={module}>
          {module}
        </Badge>
      ))}
    </span>
  ) : (
    <Faint>—</Faint>
  )
}

function TicketRow({
  ticket,
  isAdmin,
  showsLegacyLaunch,
  canManageLegacyLaunch,
  term,
}: {
  ticket: ClosedTicket
  isAdmin: boolean
  showsLegacyLaunch: boolean
  canManageLegacyLaunch: boolean
  term: string
}) {
  const organization = ticketOrganization(ticket)
  const match = ticket.match ?? null
  const [notice, setNotice] = useState<string | null>(null)
  const columns = (isAdmin ? 9 : 8) + (showsLegacyLaunch ? 1 : 0)
  return (
    <>
      <TableRow className={cn('relative', match && 'border-b-0 has-[+tr:hover]:bg-muted/50')}>
        <TableCell className="mono-num caption whitespace-nowrap">
          <Link
            to={`/atendimentos/${ticket.id}`}
            className="body-strong underline-offset-2 after:absolute after:inset-0 hover:text-accent-strong hover:underline"
          >
            {ticket.protocol}
          </Link>
        </TableCell>
        <TableCell className="mono-num caption whitespace-nowrap">
          {ticket.closedAt ? formatClosedAt(ticket.closedAt) : <Faint>—</Faint>}
        </TableCell>
        <TableCell className="max-w-[120px]">
          <p className="truncate" title={ticket.contact.name}>
            {ticket.contact.name}
          </p>
          <p className="mono-num caption text-ink-faint">
            {ticket.contact.phone ? formatPhone(ticket.contact.phone) : 'Sem telefone'}
          </p>
        </TableCell>
        <TableCell className="max-w-[110px] truncate" title={organization}>
          {ticket.organizationName ?? <Faint>Não cadastrado</Faint>}
        </TableCell>
        {isAdmin && (
          <TableCell className="max-w-[110px] truncate" title={ticket.sector.name}>
            {ticket.sector.name}
          </TableCell>
        )}
        <TableCell className="max-w-[100px] truncate" title={ticket.assignee?.name}>
          {ticket.assignee?.name ?? <Faint>—</Faint>}
        </TableCell>
        <TableCell className="max-w-[110px] truncate" title={ticket.subject ?? undefined}>
          {ticket.subject ?? <Faint>—</Faint>}
        </TableCell>
        <TableCell>
          <ModulesCell modules={ticket.modules} />
        </TableCell>
        <TableCell>
          <SituationCell ticket={ticket} />
        </TableCell>
        {showsLegacyLaunch && (
          <TableCell>
            {ticket.legacyLaunch && (
              <LegacyLaunchStatus
                ticketId={ticket.id}
                protocol={ticket.protocol}
                contact={ticket.contact.name}
                launch={ticket.legacyLaunch}
                canManage={canManageLegacyLaunch}
                onNotice={setNotice}
              />
            )}
          </TableCell>
        )}
      </TableRow>
      {match && (
        <TableRow className="relative [tr:hover+&]:bg-muted/50">
          <TableCell colSpan={columns} className="px-4 pt-0 pb-2.5 whitespace-normal">
            <MatchLine match={match} term={term} />

            <Link
              to={`/atendimentos/${ticket.id}`}
              aria-hidden
              tabIndex={-1}
              className="absolute inset-0"
            />
          </TableCell>
        </TableRow>
      )}
      {notice && (
        <TableRow className="relative">
          <TableCell colSpan={columns} className="px-4 pt-0 pb-2.5 whitespace-normal">
            <LegacyLaunchNotice message={notice} />
          </TableCell>
        </TableRow>
      )}
    </>
  )
}

function TicketCard({
  ticket,
  term,
  isAdmin,
  showsLegacyLaunch,
  canManageLegacyLaunch,
}: {
  ticket: ClosedTicket
  term: string
  isAdmin: boolean
  showsLegacyLaunch: boolean
  canManageLegacyLaunch: boolean
}) {
  const organization = ticketOrganization(ticket)
  const [notice, setNotice] = useState<string | null>(null)
  return (
    <li className="relative flex flex-col gap-1 border-b border-line-soft px-4 py-3 last:border-0">
      <div className="flex items-center gap-2">
        <Link
          to={`/atendimentos/${ticket.id}`}
          className="mono-num body-strong text-accent-strong underline-offset-2 after:absolute after:inset-0 hover:underline"
        >
          {ticket.protocol}
        </Link>
        <span className="ml-auto flex items-center gap-1.5">
          {ticket.channel === 'phone' && <PhoneTag />}
          <SituationBadge ticket={ticket} />
        </span>
      </div>
      <p className="body-strong truncate" title={ticket.contact.name}>
        {ticket.contact.name}
      </p>
      <p className="caption text-ink-faint">
        <span className="mono-num">
          {ticket.contact.phone ? formatPhone(ticket.contact.phone) : 'Sem telefone'}
        </span>
        {organization && ` · ${organization}`}
        {ticket.transferredTo && (
          <>
            {' · '}
            <TransferredTo name={ticket.transferredTo.name} />
          </>
        )}
      </p>
      <div className="caption flex flex-wrap items-center gap-x-1.5 text-ink-faint">
        <span className="mono-num">{ticket.closedAt ? formatClosedAt(ticket.closedAt) : '—'}</span>
        {ticket.assignee && <span>· {ticket.assignee.name}</span>}
        {isAdmin && <span>· {ticket.sector.name}</span>}
      </div>
      {ticket.subject && <p className="body-sm line-clamp-2">{ticket.subject}</p>}
      {ticket.mergedInto && (
        <MergedIntoLink mergedInto={ticket.mergedInto} className="relative z-10 self-start" />
      )}
      {ticket.match && <MatchLine match={ticket.match} term={term} className="mt-0.5" />}
      {showsLegacyLaunch && ticket.legacyLaunch && (
        <div className="mt-1 flex flex-col gap-2 border-t border-line-soft pt-2">
          <LegacyLaunchStatus
            ticketId={ticket.id}
            protocol={ticket.protocol}
            contact={ticket.contact.name}
            launch={ticket.legacyLaunch}
            canManage={canManageLegacyLaunch}
            mobile
            onNotice={setNotice}
          />
          <LegacyLaunchNotice message={notice} />
        </div>
      )}
    </li>
  )
}

function TicketCards({
  tickets,
  term,
  isAdmin,
  showsLegacyLaunch,
  canManageLegacyLaunch,
}: {
  tickets: ClosedTicket[]
  term: string
  isAdmin: boolean
  showsLegacyLaunch: boolean
  canManageLegacyLaunch: boolean
}) {
  return (
    <ul aria-label="Atendimentos">
      {tickets.map((ticket) => (
        <TicketCard
          key={ticket.id}
          ticket={ticket}
          term={term}
          isAdmin={isAdmin}
          showsLegacyLaunch={showsLegacyLaunch}
          canManageLegacyLaunch={canManageLegacyLaunch}
        />
      ))}
    </ul>
  )
}

const sortedColumns: ClosedTicketColumnKey[] = [
  'protocolo',
  'data',
  'contato',
  'orgao',
  'setor',
  'responsavel',
  'assunto',
  'situacao',
]

function visibleColumns(isAdmin: boolean, showsLegacyLaunch: boolean): ClosedTicketColumnKey[] {
  const columns: ClosedTicketColumnKey[] = [
    'protocolo',
    'data',
    'contato',
    'orgao',
    ...(isAdmin ? (['setor'] as ClosedTicketColumnKey[]) : []),
    'responsavel',
    'assunto',
    'modulos',
    'situacao',
    ...(showsLegacyLaunch ? (['legado'] as ClosedTicketColumnKey[]) : []),
  ]
  return columns
}

function isSortable(column: ClosedTicketColumnKey) {
  return Object.hasOwn(closedTicketColumns, column)
}

type TagLookups = {
  sectors: { id: number; name: string }[]
  assignees: { id: number; name: string }[]
  organizationNames: Record<number, string>
}

function filterValueText(
  column: ClosedTicketColumnKey,
  values: ClosedTicketFilterValues,
  lookups: TagLookups,
) {
  switch (column) {
    case 'protocolo':
      return values.protocol.trim()
    case 'contato':
      return values.contact.trim()
    case 'data':
      return periodSummary(values.period)
    case 'orgao':
      return values.organizationIds
        .map((id) => lookups.organizationNames[id])
        .filter(Boolean)
        .join(', ')
    case 'setor':
      return values.sectorIds
        .map((id) => lookups.sectors.find((sector) => sector.id === id)?.name)
        .filter(Boolean)
        .join(', ')
    case 'responsavel':
      return values.assigneeIds
        .map((id) => lookups.assignees.find((person) => person.id === id)?.name)
        .filter(Boolean)
        .join(', ')
    case 'assunto':
      return values.subjects.join(', ')
    case 'modulos':
      return values.modules.join(', ')
    case 'situacao':
      return values.situations.map(situationLabel).join(', ')
    case 'legado':
      return values.legacyStatus.map((state) => legacyLaunchStateMeta[state].label).join(', ')
  }
}

function activeFilterCount(
  values: ClosedTicketFilterValues,
  isAdmin: boolean,
  showsLegacy: boolean,
) {
  return visibleColumns(isAdmin, showsLegacy).filter((column) => isFilterActive(column, values))
    .length
}

function MobileFilterPanel({
  filter,
  list,
  isAdmin,
  showsLegacyLaunch,
  onClose,
}: {
  filter: ClosedTicketsFilter
  list: PagedList
  isAdmin: boolean
  showsLegacyLaunch: boolean
  onClose: () => void
}) {
  const columns = visibleColumns(isAdmin, showsLegacyLaunch)
  const sortableColumns = sortedColumns.filter((column) => isAdmin || column !== 'setor')
  const [draft, setDraft] = useState<ClosedTicketFilterValues>(() =>
    cloneFilterValues(filter.values),
  )
  const [order, setOrder] = useState<{ column: ClosedTicketColumnKey; direction: 'asc' | 'desc' }>(
    () => ({
      column: sortableColumns.includes(list.column as ClosedTicketColumnKey)
        ? (list.column as ClosedTicketColumnKey)
        : 'data',
      direction: list.direction,
    }),
  )
  const [expanded, setExpanded] = useState<ClosedTicketColumnKey | null>(null)
  const { data: sectors = [] } = useSectors()
  const { data: options } = useClosedTicketFilterOptions(draft.sectorIds, isAdmin)
  const organizationNames = useOrganizationNames(draft.organizationIds)
  const lookups: TagLookups = {
    sectors,
    assignees: options?.assignees ?? [],
    organizationNames,
  }
  const activeCount = activeFilterCount(draft, isAdmin, showsLegacyLaunch)

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="w-[min(420px,92vw)] gap-0 p-0">
        <DialogHeader>
          <DialogTitle>Filtros</DialogTitle>
          <p className="caption text-ink-faint">
            {activeCount === 0
              ? 'Nenhum filtro ativo'
              : `${activeCount} ${activeCount === 1 ? 'ativo' : 'ativos'}`}
          </p>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          <div className="flex flex-col gap-2 pb-3">
            <p className="overline text-ink-faint">Ordenar por</p>
            <div className="flex gap-2">
              <Select
                items={sortableColumns.map((column) => ({
                  value: column,
                  label: closedTicketColumnLabels[column],
                }))}
                value={order.column}
                onValueChange={(value) =>
                  value &&
                  setOrder((current) => ({ ...current, column: value as ClosedTicketColumnKey }))
                }
              >
                <SelectTrigger className="min-w-0 flex-1" aria-label="Ordenar por">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {sortableColumns.map((column) => (
                    <SelectItem key={column} value={column}>
                      {closedTicketColumnLabels[column]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                variant="outline"
                size="icon"
                aria-label={order.direction === 'asc' ? 'Ordem crescente' : 'Ordem decrescente'}
                title={order.direction === 'asc' ? 'Ordem crescente' : 'Ordem decrescente'}
                onClick={() =>
                  setOrder((current) => ({
                    ...current,
                    direction: current.direction === 'asc' ? 'desc' : 'asc',
                  }))
                }
              >
                {order.direction === 'asc' ? (
                  <ArrowUp strokeWidth={1.7} aria-hidden />
                ) : (
                  <ArrowDown strokeWidth={1.7} aria-hidden />
                )}
              </Button>
            </div>
          </div>
          <div className="flex flex-col">
            {columns.map((column) => {
              const open = expanded === column
              const summary = isFilterActive(column, draft)
                ? filterValueText(column, draft, lookups)
                : ''
              return (
                <div key={column} className="border-t border-line-soft">
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setExpanded(open ? null : column)}
                    className="flex w-full items-center gap-2 py-2.5 text-left outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                  >
                    <span className="body-sm min-w-0 flex-1">
                      <span className={cn('block', summary ? 'text-ink' : 'text-ink-soft')}>
                        {closedTicketColumnLabels[column]}
                      </span>
                      {summary && (
                        <span className="caption block truncate text-accent-strong">{summary}</span>
                      )}
                    </span>
                    {summary && (
                      <span className="caption text-ink-faint" aria-hidden>
                        •
                      </span>
                    )}
                    <ChevronDown
                      strokeWidth={1.7}
                      aria-hidden
                      className={cn(
                        'size-[15px] text-ink-faint transition-transform',
                        open && 'rotate-180',
                      )}
                    />
                  </button>
                  {open && (
                    <div className="pb-3">
                      <ClosedTicketFilterFields
                        column={column}
                        values={draft}
                        onChange={setDraft}
                      />
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setDraft(emptyFilterValues())}>
            Limpar filtros
          </Button>
          <Button
            onClick={() => {
              filter.applyValues(
                draft,
                sortParamsFor(defaultClosedTicketColumn, 'desc', order.column, order.direction),
              )
              onClose()
            }}
          >
            Aplicar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default function AtendimentosPage() {
  const filter = useClosedTicketsFilter()
  const list = usePagedList(closedTicketColumns, defaultClosedTicketColumn, 'desc', {
    pageSize: true,
  })
  const isMobile = useIsMobile()
  const [registering, setRegistering] = useState(false)
  const [panelOpen, setPanelOpen] = useState(false)
  const { data: sectors = [] } = useSectors()
  const { data, error } = useClosedTickets(filter, list.request)
  const tickets = data?.items
  const { data: user } = useCurrentUser()
  const showsLegacyLaunch = !!user
  const canManageLegacyLaunch = user?.role === 'admin' || user?.role === 'supervisor'
  const filterOptions = useClosedTicketFilterOptions(filter.values.sectorIds, filter.isAdmin)
  const organizationNames = useOrganizationNames(filter.values.organizationIds)
  const lookups: TagLookups = {
    sectors,
    assignees: filterOptions.data?.assignees ?? [],
    organizationNames,
  }
  const columns = visibleColumns(filter.isAdmin, showsLegacyLaunch)
  const activeCount = activeFilterCount(filter.values, filter.isAdmin, showsLegacyLaunch)
  const hasAnyFilter = activeCount > 0 || filter.query.trim() !== ''

  const selectedSector =
    filter.isAdmin && filter.values.sectorIds.length === 1
      ? sectors.find((item) => item.id === filter.values.sectorIds[0])
      : filter.isAdmin
        ? undefined
        : sectors.find((item) => item.id === user?.sectorId)
  const breadcrumb = filter.isAdmin
    ? filter.values.sectorIds.length === 1
      ? (selectedSector?.name ?? 'Todos os setores')
      : filter.values.sectorIds.length > 1
        ? `${filter.values.sectorIds.length} setores`
        : 'Todos os setores'
    : selectedSector?.name

  return (
    <div className="flex h-[calc(100dvh-var(--header-height)-var(--realtime-note-height,0px))] flex-col overflow-clip [&>header]:shrink-0">
      <Topbar
        breadcrumb={breadcrumb}
        title="Atendimentos"
        action={
          <Button onClick={() => setRegistering(true)}>
            <Plus strokeWidth={1.7} aria-hidden />
            Novo atendimento
          </Button>
        }
      />
      <PhoneRegistrationSheet
        key={registering ? 'open' : 'closed'}
        open={registering}
        onOpenChange={setRegistering}
      />
      <div className="flex min-h-0 w-full flex-1 flex-col gap-4 overflow-hidden px-4 py-4 md:px-[30px] md:py-[30px]">
        <div className="flex shrink-0 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
            <div className={cn('flex items-center gap-2', isMobile && 'w-full')}>
              <SearchBox
                value={filter.query}
                onChange={filter.setQuery}
                label="Buscar chamados"
                placeholder="Protocolo, contato, telefone, órgão ou texto"
                className={cn(isMobile && 'min-w-0 flex-1 max-w-none')}
              />
              {isMobile && (
                <Button
                  variant="outline"
                  onClick={() => setPanelOpen(true)}
                  aria-label={
                    activeCount > 0
                      ? `Filtros, ${activeCount} ${activeCount === 1 ? 'ativo' : 'ativos'}`
                      : 'Filtros'
                  }
                >
                  <ListFilter strokeWidth={1.7} aria-hidden />
                  Filtros
                  {activeCount > 0 && (
                    <span
                      aria-hidden
                      className="mono-num flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[calc(10px*var(--text-scale))] leading-none font-medium text-primary-foreground"
                    >
                      {activeCount}
                    </span>
                  )}
                </Button>
              )}
            </div>
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              {columns
                .filter((column) => isFilterActive(column, filter.values))
                .map((column) => {
                  const value = filterValueText(column, filter.values, lookups)
                  if (!value) {
                    return null
                  }
                  return (
                    <ColumnFilterTag
                      key={column}
                      columnKey={column}
                      label={closedTicketColumnLabels[column]}
                      value={value}
                      onRemove={() => filter.clearFilter(column)}
                    />
                  )
                })}
              {hasAnyFilter && (
                <Button variant="ghost" size="sm" onClick={filter.clearAll}>
                  <X strokeWidth={1.7} aria-hidden />
                  Limpar filtros
                </Button>
              )}
            </div>
          </div>
        </div>
        {!filter.datesValid && (
          <Alert variant="warning" className="shrink-0">
            <CircleAlert strokeWidth={1.7} aria-hidden />
            <AlertDescription>
              Período invertido. O início precisa ser antes do fim.
            </AlertDescription>
          </Alert>
        )}
        {filter.datesValid && error && (
          <Alert variant="warning" className="shrink-0">
            <CircleAlert strokeWidth={1.7} aria-hidden />
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        )}
        <Card className="min-h-0 flex-1 gap-0 py-0">
          {tickets && tickets.length > 0 ? (
            isMobile ? (
              <div className="min-h-0 flex-1 overflow-y-auto">
                <TicketCards
                  tickets={tickets}
                  term={filter.query}
                  isAdmin={filter.isAdmin}
                  showsLegacyLaunch={showsLegacyLaunch}
                  canManageLegacyLaunch={canManageLegacyLaunch}
                />
              </div>
            ) : (
              <Table containerClassName="min-h-0 flex-1 overflow-y-auto">
                <TableHeader className="sticky top-0 z-10 in-data-[contrast=high]:bg-background">
                  <TableRow>
                    {columns.map((column) => {
                      const sortable = isSortable(column)
                      const active = isFilterActive(column, filter.values)
                      return (
                        <ColumnFilterMenu
                          key={column}
                          label={closedTicketColumnLabels[column]}
                          columnKey={column}
                          active={active}
                          sorted={sortable && list.column === column}
                          direction={list.direction}
                          sortable={sortable}
                          align={column === 'legado' ? 'end' : 'start'}
                          canClear={active}
                          initialDraft={() => cloneFilterValues(filter.values)}
                          onApply={(draft) => filter.applyColumn(column, draft)}
                          onClear={() => filter.clearFilter(column)}
                          onSort={(direction) => list.setOrder(column, direction)}
                          renderContent={(draft, setDraft) => (
                            <ClosedTicketFilterFields
                              column={column}
                              values={draft}
                              onChange={setDraft}
                            />
                          )}
                        />
                      )
                    })}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tickets.map((ticket) => (
                    <TicketRow
                      key={ticket.id}
                      ticket={ticket}
                      isAdmin={filter.isAdmin}
                      showsLegacyLaunch={showsLegacyLaunch}
                      canManageLegacyLaunch={canManageLegacyLaunch}
                      term={filter.query}
                    />
                  ))}
                </TableBody>
              </Table>
            )
          ) : (
            tickets && (
              <Empty>
                <EmptyMedia>
                  <Inbox strokeWidth={1.7} aria-hidden />
                </EmptyMedia>
                <EmptyDescription>Nenhum chamado encontrado.</EmptyDescription>
              </Empty>
            )
          )}
          {data && (
            <Pagination
              page={data.page}
              pageSize={list.pageSize ?? data.pageSize}
              total={data.total}
              noun={['chamado', 'chamados']}
              onPage={list.setPage}
              onPageSize={(size) => list.setPageSize(size)}
            />
          )}
        </Card>
      </div>
      {panelOpen && (
        <MobileFilterPanel
          filter={filter}
          list={list}
          isAdmin={filter.isAdmin}
          showsLegacyLaunch={showsLegacyLaunch}
          onClose={() => setPanelOpen(false)}
        />
      )}
    </div>
  )
}
