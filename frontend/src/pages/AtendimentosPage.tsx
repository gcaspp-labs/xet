import { ArrowDown, ArrowUp, ChevronDown, CircleAlert, Inbox, Plus } from 'lucide-react'
import { type ReactNode, useDeferredValue, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { LegacyLaunchNotice, LegacyLaunchStatus } from '@/components/LegacyLaunchStatus'
import { MergedIntoLink } from '@/components/MergedIntoLink'
import { Pagination } from '@/components/Pagination'
import { PhoneRegistrationSheet } from '@/components/PhoneRegistrationSheet'
import { MatchLine } from '@/components/SearchMatch'
import { SearchBox } from '@/components/SearchBox'
import { SortableTableHead } from '@/components/SortableTableHead'
import { Topbar } from '@/components/Topbar'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
} from '@/components/ui/autocomplete'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Empty, EmptyDescription, EmptyMedia } from '@/components/ui/empty'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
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
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useIsMobile } from '@/hooks/use-mobile'
import { useSectors } from '@/lib/admin'
import { useCurrentUser } from '@/lib/auth'
import { PhoneTag } from '@/components/TicketChannel'
import {
  type ChannelChoice,
  type ClosedTicket,
  type ClosedTicketSort,
  type ClosedTicketsFilter,
  closedTicketColumns,
  defaultClosedTicketColumn,
  type LegacyLaunchRowState,
  legacyLaunchRowStates,
  type PeriodChoice,
  useClosedTicketFilterOptions,
  useClosedTicketSubjects,
  useClosedTickets,
  useClosedTicketsFilter,
} from '@/lib/closed-tickets'
import { closureTypeLabels, formatPhone, organizationLabel } from '@/lib/format'
import { legacyLaunchStateMeta } from '@/lib/legacy-launch'
import { type PagedList, usePagedList } from '@/lib/paging'
import { cn } from '@/lib/utils'

const periodChoices: { value: PeriodChoice; label: string }[] = [
  { value: 'all', label: 'Todo o período' },
  { value: 'today', label: 'Hoje' },
  { value: '7d', label: '7 dias' },
  { value: '30d', label: '30 dias' },
  { value: 'custom', label: 'Datas' },
]

const all = 'all'
const lockedHint = 'Escolha um setor'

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

function FilterSelect({
  id,
  label,
  allLabel,
  options,
  value,
  disabled,
  onChange,
}: {
  id: string
  label: string
  allLabel: string
  options: { value: string; label: string }[]
  value: number | undefined
  disabled?: boolean
  onChange: (value: number | undefined) => void
}) {
  const items = [{ value: all, label: allLabel }, ...options]
  const selected = items.some((item) => item.value === value?.toString()) ? value!.toString() : all
  return (
    <Field className="w-full sm:w-[calc(190px*var(--text-scale))]">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select
        items={items}
        value={selected}
        disabled={disabled}
        onValueChange={(next) => next && onChange(next === all ? undefined : Number(next))}
      >
        <SelectTrigger id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  )
}

function ModuleField({
  filter,
  modules,
  disabled,
}: {
  filter: ClosedTicketsFilter
  modules: { name: string }[]
  disabled: boolean
}) {
  const names = [...new Set(modules.map((module) => module.name))]
  return (
    <Field className="w-full sm:w-[calc(190px*var(--text-scale))]">
      <FieldLabel htmlFor="atendimentos-modulo">Módulo</FieldLabel>
      <Autocomplete
        items={names}
        value={filter.module}
        disabled={disabled}
        onValueChange={(next) => filter.setModule(next)}
      >
        <AutocompleteInput
          id="atendimentos-modulo"
          placeholder={disabled ? lockedHint : 'Parte do módulo'}
        />
        <AutocompleteContent>
          <AutocompleteList>
            {(name: string) => (
              <AutocompleteItem key={name} value={name}>
                {name}
              </AutocompleteItem>
            )}
          </AutocompleteList>
        </AutocompleteContent>
      </Autocomplete>
    </Field>
  )
}

const channelChoices: { value: ChannelChoice; label: string }[] = [
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'avulso', label: 'Avulso' },
]

function ChannelFilter({
  value,
  onChange,
}: {
  value: ChannelChoice | undefined
  onChange: (value: ChannelChoice | undefined) => void
}) {
  const items = [{ value: all, label: 'Todos' }, ...channelChoices]
  return (
    <Field className="w-full sm:w-[calc(190px*var(--text-scale))]">
      <FieldLabel htmlFor="atendimentos-canal">Canal</FieldLabel>
      <Select
        items={items}
        value={value ?? all}
        onValueChange={(next) =>
          next && onChange(next === all ? undefined : (next as ChannelChoice))
        }
      >
        <SelectTrigger id="atendimentos-canal">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  )
}

function withStatus(option: { name: string; active: boolean }) {
  return option.active ? option.name : `${option.name} (inativo)`
}

function SubjectField({ filter }: { filter: ClosedTicketsFilter }) {
  const typed = useDeferredValue(filter.subject)
  const { data: suggestions = [] } = useClosedTicketSubjects(filter, typed)
  return (
    <Field className="w-full sm:w-[calc(220px*var(--text-scale))]">
      <FieldLabel htmlFor="atendimentos-assunto">Assunto</FieldLabel>
      <Autocomplete
        items={suggestions}
        filteredItems={suggestions}
        value={filter.subject}
        onValueChange={(next) => filter.setSubject(next)}
      >
        <AutocompleteInput id="atendimentos-assunto" placeholder="Parte do assunto" />
        <AutocompleteContent>
          <AutocompleteList>
            {(name: string) => (
              <AutocompleteItem key={name} value={name}>
                {name}
              </AutocompleteItem>
            )}
          </AutocompleteList>
        </AutocompleteContent>
      </Autocomplete>
    </Field>
  )
}

const legacyStatusTrigger =
  'flex w-full items-center justify-between gap-1.5 rounded-(--radius-7) border border-input bg-card px-[11px] py-2 text-[calc(13px*var(--text-scale))] text-foreground whitespace-nowrap transition-colors outline-none select-none focus:border-primary'

function LegacyStatusFilter({ filter }: { filter: ClosedTicketsFilter }) {
  const selected = filter.legacyStatus
  const summary =
    selected.length === 0
      ? 'Todos'
      : selected.length === 1
        ? legacyLaunchStateMeta[selected[0]].label
        : `${selected.length} status`
  const toggle = (state: LegacyLaunchRowState, checked: boolean) =>
    filter.setLegacyStatus(
      checked ? [...selected, state] : selected.filter((value) => value !== state),
    )
  return (
    <Field className="w-full sm:w-[calc(190px*var(--text-scale))]">
      <FieldLabel htmlFor="atendimentos-status-legado">Status no legado</FieldLabel>
      <Popover>
        <PopoverTrigger
          id="atendimentos-status-legado"
          type="button"
          className={legacyStatusTrigger}
          aria-label={`Status no legado: ${summary}`}
        >
          <span className="line-clamp-1 text-left">{summary}</span>
          <ChevronDown strokeWidth={1.7} aria-hidden className="size-4 text-muted-foreground" />
        </PopoverTrigger>
        <PopoverContent align="start" className="w-60 p-1">
          {legacyLaunchRowStates.map((state) => (
            <label
              key={state}
              className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-[calc(13px*var(--text-scale))] outline-none hover:bg-accent"
            >
              <Checkbox
                aria-label={legacyLaunchStateMeta[state].label}
                checked={selected.includes(state)}
                onCheckedChange={(checked) => toggle(state, checked === true)}
              />
              {legacyLaunchStateMeta[state].label}
            </label>
          ))}
        </PopoverContent>
      </Popover>
    </Field>
  )
}

function Filters({ filter, onRegister }: { filter: ClosedTicketsFilter; onRegister: () => void }) {
  const { data: sectors = [] } = useSectors()
  const { data: options } = useClosedTicketFilterOptions(filter)
  const locked = !filter.hasSector

  return (
    <div className="flex max-h-[45%] min-h-0 shrink-0 flex-col gap-(--space-12)">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-(--space-12)">
        <SearchBox
          value={filter.query}
          onChange={filter.setQuery}
          label="Buscar chamados"
          placeholder="Protocolo, contato, telefone, órgão ou texto"
        />
        <div className="flex flex-wrap items-center gap-(--space-12)">
          <ToggleGroup
            aria-label="Período"
            value={[filter.period]}
            onValueChange={(values: string[]) => {
              const [value] = values
              if (value) {
                filter.setPeriod(value as PeriodChoice)
              }
            }}
          >
            {periodChoices.map((choice) => (
              <ToggleGroupItem key={choice.value} value={choice.value}>
                {choice.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <Button onClick={onRegister}>
            <Plus strokeWidth={1.7} aria-hidden />
            Novo atendimento
          </Button>
        </div>
      </div>

      <div className="-m-1 flex min-h-0 flex-wrap items-end gap-(--space-12) overflow-y-auto p-1">
        {filter.period === 'custom' && (
          <>
            <Field className="w-full sm:w-[calc(160px*var(--text-scale))]">
              <FieldLabel htmlFor="atendimentos-de">Início</FieldLabel>
              <Input
                id="atendimentos-de"
                type="date"
                value={filter.from}
                onChange={(event) => filter.setDate('de', event.target.value)}
              />
            </Field>
            <Field className="w-full sm:w-[calc(160px*var(--text-scale))]">
              <FieldLabel htmlFor="atendimentos-ate">Fim</FieldLabel>
              <Input
                id="atendimentos-ate"
                type="date"
                value={filter.to}
                onChange={(event) => filter.setDate('ate', event.target.value)}
              />
            </Field>
          </>
        )}
        <ChannelFilter value={filter.channel} onChange={filter.setChannel} />
        {filter.isAdmin && (
          <FilterSelect
            id="atendimentos-setor"
            label="Setor"
            allLabel="Todos os setores"
            options={sectors.map((sector) => ({ value: String(sector.id), label: sector.name }))}
            value={filter.sectorId}
            onChange={filter.setSector}
          />
        )}
        <FilterSelect
          id="atendimentos-responsavel"
          label="Responsável"
          allLabel={locked ? lockedHint : 'Todos os responsáveis'}
          options={(options?.assignees ?? []).map((person) => ({
            value: String(person.id),
            label: withStatus(person),
          }))}
          value={filter.assigneeId}
          disabled={locked}
          onChange={filter.setAssignee}
        />
        <ModuleField filter={filter} modules={options?.modules ?? []} disabled={locked} />
        <SubjectField filter={filter} />
        <LegacyStatusFilter filter={filter} />
      </div>
    </div>
  )
}

function Faint({ children }: { children: ReactNode }) {
  return <span className="text-ink-faint">{children}</span>
}

function ticketOrganization(ticket: ClosedTicket) {
  return ticket.organizationName
    ? organizationLabel(ticket.organizationName, ticket.municipalityName)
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

const sortLabels: Record<ClosedTicketSort, string> = {
  protocol: 'Protocolo',
  date: 'Data',
  contact: 'Contato',
  organization: 'Órgão',
  sector: 'Setor',
  assignee: 'Responsável',
  subject: 'Assunto',
  situation: 'Situação',
}

const sortChoices = Object.entries(closedTicketColumns).map(([value, column]) => ({
  value,
  label: sortLabels[column],
}))

function MobileSort({
  list,
  isAdmin,
}: {
  list: Pick<PagedList, 'column' | 'direction' | 'setSort' | 'invertDirection'>
  isAdmin: boolean
}) {
  const items = sortChoices.filter((item) => isAdmin || item.value !== 'setor')
  const ascending = list.direction === 'asc'
  return (
    <div className="flex shrink-0 items-center gap-2 border-b border-line-soft px-4 py-2">
      <label htmlFor="atendimentos-ordem" className="caption shrink-0 text-ink-faint">
        Ordenar por
      </label>
      <Select
        items={items}
        value={list.column}
        onValueChange={(next) => next && list.setSort(next)}
      >
        <SelectTrigger id="atendimentos-ordem" size="sm" className="min-w-0 flex-1">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button
        type="button"
        variant="outline"
        size="icon"
        onClick={list.invertDirection}
        aria-label={
          ascending
            ? 'Ordem crescente, inverter para decrescente'
            : 'Ordem decrescente, inverter para crescente'
        }
        title={ascending ? 'Ordem crescente' : 'Ordem decrescente'}
      >
        {ascending ? (
          <ArrowUp strokeWidth={1.7} aria-hidden />
        ) : (
          <ArrowDown strokeWidth={1.7} aria-hidden />
        )}
      </Button>
    </div>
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

export default function AtendimentosPage() {
  const filter = useClosedTicketsFilter()
  const list = usePagedList(closedTicketColumns, defaultClosedTicketColumn, 'desc')
  const isMobile = useIsMobile()
  const [registering, setRegistering] = useState(false)
  const { data: sectors = [] } = useSectors()
  const { data, error, isPlaceholderData } = useClosedTickets(filter, list.request)
  const tickets = data?.items
  const served = data && !isPlaceholderData ? data.page : undefined
  const { correctPage } = list
  useEffect(() => {
    if (served !== undefined) {
      correctPage(served)
    }
  }, [served, correctPage])
  const { data: user } = useCurrentUser()
  const showsLegacyLaunch = !!user
  const canManageLegacyLaunch = user?.role === 'admin' || user?.role === 'supervisor'
  const sector = sectors.find(
    (item) => item.id === (filter.isAdmin ? filter.sectorId : user?.sectorId),
  )

  return (
    <div className="flex h-[calc(100dvh-var(--header-height)-var(--realtime-note-height,0px))] flex-col overflow-clip [&>header]:shrink-0">
      <Topbar
        breadcrumb={sector?.name ?? (filter.isAdmin ? 'Todos os setores' : undefined)}
        title="Atendimentos"
      />
      <div className="flex min-h-0 w-full flex-1 flex-col gap-4 overflow-hidden px-4 py-4 md:px-[30px] md:py-[30px]">
        <Filters filter={filter} onRegister={() => setRegistering(true)} />
        <PhoneRegistrationSheet
          key={registering ? 'open' : 'closed'}
          open={registering}
          onOpenChange={setRegistering}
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
        <Card className="min-h-0 flex-1 gap-0 py-0">
          {tickets && tickets.length > 0 ? (
            isMobile ? (
              <div className="flex min-h-0 flex-1 flex-col">
                <MobileSort list={list} isAdmin={filter.isAdmin} />
                <div className="min-h-0 flex-1 overflow-y-auto">
                  <TicketCards
                    tickets={tickets}
                    term={filter.query}
                    isAdmin={filter.isAdmin}
                    showsLegacyLaunch={showsLegacyLaunch}
                    canManageLegacyLaunch={canManageLegacyLaunch}
                  />
                </div>
              </div>
            ) : (
              <Table containerClassName="min-h-0 flex-1 overflow-y-auto">
                <TableHeader className="sticky top-0 z-10 in-data-[contrast=high]:bg-background">
                  <TableRow>
                    <SortableTableHead label="Protocolo" column="protocolo" list={list} />
                    <SortableTableHead label="Data" column="data" list={list} />
                    <SortableTableHead label="Contato" column="contato" list={list} />
                    <SortableTableHead label="Órgão" column="orgao" list={list} />
                    {filter.isAdmin && (
                      <SortableTableHead label="Setor" column="setor" list={list} />
                    )}
                    <SortableTableHead label="Responsável" column="responsavel" list={list} />
                    <SortableTableHead label="Assunto" column="assunto" list={list} />
                    <TableHead>Módulos</TableHead>
                    <SortableTableHead label="Situação" column="situacao" list={list} />
                    {showsLegacyLaunch && <TableHead>Status no legado</TableHead>}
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
              pageSize={data.pageSize}
              total={data.total}
              noun={['chamado', 'chamados']}
              onPage={list.setPage}
            />
          )}
        </Card>
      </div>
    </div>
  )
}
