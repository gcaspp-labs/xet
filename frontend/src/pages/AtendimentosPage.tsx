import { CircleAlert, Inbox, Plus } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { Link } from 'react-router'
import { ClosedTicketFilterFields } from '@/components/ClosedTicketFilterFields'
import { ColumnFilterMenu } from '@/components/ColumnFilter'
import {
  type ColumnFilterConfig,
  ColumnFilterToolbar,
  MobileColumnFilterPanel,
} from '@/components/ColumnFilterControls'
import { LegacyLaunchNotice, LegacyLaunchStatus } from '@/components/LegacyLaunchStatus'
import { LiveBlock } from '@/components/LiveLists'
import { MergedIntoLink } from '@/components/MergedIntoLink'
import { Pagination } from '@/components/Pagination'
import { PhoneRegistrationSheet } from '@/components/PhoneRegistrationSheet'
import { MatchLine } from '@/components/SearchMatch'
import { TableEmptyRow } from '@/components/TableEmptyRow'
import { Topbar } from '@/components/Topbar'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyMedia } from '@/components/ui/empty'
import { Table, TableBody, TableCell, TableHeader, TableRow } from '@/components/ui/table'
import { useIsMobile } from '@/hooks/use-mobile'
import { useSectors } from '@/lib/admin'
import { useCurrentUser } from '@/lib/auth'
import { PhoneTag } from '@/components/TicketChannel'
import {
  type ClosedTicket,
  type ClosedTicketColumnKey,
  type ClosedTicketFilterLookups,
  type ClosedTicketFilterValues,
  closedTicketColumnLabels,
  closedTicketColumns,
  cloneFilterValues,
  defaultClosedTicketColumn,
  emptyFilterValues,
  filterTagText,
  isFilterActive,
  sortableClosedTicketColumns,
  useClosedTicketClassifications,
  useClosedTicketFilterOptions,
  useClosedTickets,
  useClosedTicketsFilter,
  useOrganizationNames,
} from '@/lib/closed-tickets'
import { closureTypeLabels, formatPhone } from '@/lib/format'
import { usePagedList } from '@/lib/paging'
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
        <TableCell className="max-w-[110px] truncate" title={ticket.classification?.name}>
          {ticket.classification?.name ?? <Faint>—</Faint>}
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
      {ticket.classification && (
        <p className="caption text-ink-soft">Classificação: {ticket.classification.name}</p>
      )}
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

function visibleColumns(isAdmin: boolean, showsLegacyLaunch: boolean): ClosedTicketColumnKey[] {
  const columns: ClosedTicketColumnKey[] = [
    'protocolo',
    'data',
    'contato',
    'orgao',
    ...(isAdmin ? (['setor'] as ClosedTicketColumnKey[]) : []),
    'responsavel',
    'assunto',
    'classificacao',
    'modulos',
    'situacao',
    ...(showsLegacyLaunch ? (['legado'] as ClosedTicketColumnKey[]) : []),
  ]
  return columns
}

function isSortable(column: ClosedTicketColumnKey) {
  return Object.hasOwn(closedTicketColumns, column)
}

function useClosedTicketLookups(values: ClosedTicketFilterValues): ClosedTicketFilterLookups {
  const { data: user } = useCurrentUser()
  const isAdmin = user?.role === 'admin'
  const { data: sectors = [], isPending: sectorsPending } = useSectors()
  const { data: options, isPending: optionsPending } = useClosedTicketFilterOptions({
    sectorIds: values.sectorIds,
    isAdmin,
  })
  const { data: classifications = [], isPending: classificationsPending } =
    useClosedTicketClassifications({ sectorIds: values.sectorIds, isAdmin })
  const { names: organizationNames, ready: organizationNamesReady } = useOrganizationNames(
    values.organizationIds,
  )
  return {
    sectors,
    assignees: options?.assignees ?? [],
    classifications,
    organizationNames,
    sectorsReady: !sectorsPending,
    assigneesReady: !optionsPending || (isAdmin && values.sectorIds.length === 0),
    classificationsReady: !classificationsPending,
    organizationNamesReady,
  }
}

export default function AtendimentosPage() {
  const filter = useClosedTicketsFilter()
  const list = usePagedList(closedTicketColumns, defaultClosedTicketColumn, 'desc', {
    pageSize: true,
  })
  const isMobile = useIsMobile()
  const [registering, setRegistering] = useState(false)
  const [panelOpen, setPanelOpen] = useState(false)
  const { data, error, isPlaceholderData, isError } = useClosedTickets(filter, list.request)
  const tickets = data?.items
  const { data: user } = useCurrentUser()
  const showsLegacyLaunch = !!user
  const canManageLegacyLaunch = user?.role === 'admin' || user?.role === 'supervisor'
  const columns = visibleColumns(filter.isAdmin, showsLegacyLaunch)
  const filterConfig: ColumnFilterConfig<
    ClosedTicketColumnKey,
    ClosedTicketFilterValues,
    ClosedTicketFilterLookups
  > = {
    columns,
    sortableColumns: sortableClosedTicketColumns(filter.isAdmin),
    labels: closedTicketColumnLabels,
    isActive: isFilterActive,
    tagText: filterTagText,
    empty: emptyFilterValues,
    clone: cloneFilterValues,
    defaultSort: { column: defaultClosedTicketColumn, direction: 'desc' },
    renderFields: (column, values, onChange) => (
      <ClosedTicketFilterFields column={column} values={values} onChange={onChange} />
    ),
  }

  return (
    <div className="flex h-[calc(100dvh-var(--header-height)-var(--realtime-note-height,0px))] flex-col overflow-clip [&>header]:shrink-0">
      <Topbar title="Atendimentos" />
      <PhoneRegistrationSheet
        key={registering ? 'open' : 'closed'}
        open={registering}
        onOpenChange={setRegistering}
      />
      <div className="flex min-h-0 w-full flex-1 flex-col gap-4 overflow-hidden px-4 pb-4 md:px-[30px] md:pb-[30px]">
        <LiveBlock />
        <ColumnFilterToolbar
          controls={{ config: filterConfig, useLookups: useClosedTicketLookups }}
          values={filter.values}
          query={filter.query}
          onQueryChange={filter.setQuery}
          searchLabel="Buscar chamados"
          searchPlaceholder="Protocolo, contato, telefone, órgão ou texto"
          isMobile={isMobile}
          onOpenPanel={() => setPanelOpen(true)}
          onClearFilter={filter.clearFilter}
          onClearAll={filter.clearAll}
          stackedTags
          action={
            <Button onClick={() => setRegistering(true)}>
              <Plus strokeWidth={1.7} aria-hidden />
              Registrar atendimento
            </Button>
          }
        />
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
        <Card className="min-h-40 flex-1 gap-0 py-0">
          {tickets &&
            (isMobile ? (
              tickets.length > 0 ? (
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
                <Empty>
                  <EmptyMedia>
                    <Inbox strokeWidth={1.7} aria-hidden />
                  </EmptyMedia>
                  <EmptyDescription>Nenhum chamado encontrado.</EmptyDescription>
                </Empty>
              )
            ) : (
              <Table aria-label="Atendimentos" containerClassName="min-h-0 flex-1 overflow-y-auto">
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
                  {tickets.length > 0 ? (
                    tickets.map((ticket) => (
                      <TicketRow
                        key={ticket.id}
                        ticket={ticket}
                        isAdmin={filter.isAdmin}
                        showsLegacyLaunch={showsLegacyLaunch}
                        canManageLegacyLaunch={canManageLegacyLaunch}
                        term={filter.query}
                      />
                    ))
                  ) : (
                    <TableEmptyRow colSpan={columns.length}>
                      Nenhum chamado encontrado.
                    </TableEmptyRow>
                  )}
                </TableBody>
              </Table>
            ))}
          {data && (
            <Pagination
              page={data.page}
              pageSize={list.pageSize ?? data.pageSize}
              total={data.total}
              noun={['chamado', 'chamados']}
              onPage={list.setPage}
              onPageSize={(size) => list.setPageSize(size)}
              disabled={isPlaceholderData || isError}
            />
          )}
        </Card>
      </div>
      {panelOpen && (
        <MobileColumnFilterPanel
          controls={{ config: filterConfig, useLookups: useClosedTicketLookups }}
          values={filter.values}
          list={list}
          onApply={filter.applyValues}
          onClose={() => setPanelOpen(false)}
        />
      )}
    </div>
  )
}
