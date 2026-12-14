import {
  ArrowDown,
  ArrowUp,
  BookUser,
  ChevronDown,
  Download,
  ListFilter,
  Plus,
  X,
} from 'lucide-react'
import { type ReactNode, useDeferredValue, useState } from 'react'
import {
  ContactColumnFilterFields,
  ModuleFilterField,
  MunicipalityFilterField,
  OrganizationFilterField,
  SectorFilterField,
} from '@/components/ContactColumnFilterFields'
import { ColumnFilterMenu, ColumnFilterTag } from '@/components/ColumnFilter'
import { ContactAvatar } from '@/components/ContactAvatar'
import { ContactSheet } from '@/components/ContactSheet'
import { ImportContactsSheet } from '@/components/ImportContactsSheet'
import { NewConversationSheet } from '@/components/NewConversationSheet'
import { Pagination } from '@/components/Pagination'
import { SearchBox } from '@/components/SearchBox'
import { HistorySheet, useHistoryTarget } from '@/components/TicketHistory'
import { PageContent, Topbar } from '@/components/Topbar'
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useMinWidth } from '@/hooks/use-mobile'
import { useCurrentUser } from '@/lib/auth'
import {
  type Contact,
  type ContactFilterValues,
  type ContactListFilter,
  cloneContactFilterValues,
  contactColumns,
  defaultContactColumn,
  emptyContactFilterValues,
  useContactFilterLookups,
  useContactListFilter,
  useContacts,
} from '@/lib/directory'
import { formatCnpj, formatPhone } from '@/lib/format'
import { type PagedList, sortParamsFor, usePagedList } from '@/lib/paging'
import { cn } from '@/lib/utils'

const TABLE_BREAKPOINT = 1080

type ContactFilterName = 'setor' | 'modulo' | 'municipio' | 'orgao'
type ContactSortKey = 'nome' | 'orgao'

const sortChoices: { value: ContactSortKey; label: string }[] = [
  { value: 'nome', label: 'Contato' },
  { value: 'orgao', label: 'Órgão' },
]

const filterLabels: Record<ContactFilterName, string> = {
  setor: 'Setor',
  modulo: 'Módulo',
  municipio: 'Município',
  orgao: 'Órgão',
}

type ContactLookups = ReturnType<typeof useContactFilterLookups>

function activeFilterEntries(values: ContactFilterValues, lookups: ContactLookups) {
  const entries: { name: ContactFilterName; label: string; text: string }[] = []
  if (values.sectorIds.length > 0) {
    entries.push({
      name: 'setor',
      label: filterLabels.setor,
      text: values.sectorIds
        .map((id) => lookups.sectors.find((sector) => sector.id === id)?.name ?? `#${id}`)
        .join(', '),
    })
  }
  if (values.moduleIds.length > 0) {
    entries.push({
      name: 'modulo',
      label: filterLabels.modulo,
      text: values.moduleIds
        .map((id) => lookups.modules.find((module) => module.id === id)?.name ?? `#${id}`)
        .join(', '),
    })
  }
  if (values.municipalityIds.length > 0) {
    entries.push({
      name: 'municipio',
      label: filterLabels.municipio,
      text: values.municipalityIds
        .map(
          (id) =>
            lookups.municipalities.find((municipality) => municipality.id === id)?.name ?? `#${id}`,
        )
        .join(', '),
    })
  }
  if (values.organizationIds.length > 0) {
    entries.push({
      name: 'orgao',
      label: filterLabels.orgao,
      text: values.organizationIds
        .map((id) => lookups.organizationLabels[id] ?? `#${id}`)
        .join(', '),
    })
  }
  return entries
}

function ContactIdentity({ contact }: { contact: Contact }) {
  return (
    <div className="flex items-start gap-2.5">
      <ContactAvatar contact={contact} />
      <div className="min-w-0">
        <p className="body-strong break-words">{contact.name}</p>
        <p className="mono-num caption text-ink-faint">
          {contact.phone ? formatPhone(contact.phone) : 'Sem telefone'}
        </p>
      </div>
    </div>
  )
}

function ContactOrganization({ organization }: { organization: Contact['organization'] }) {
  if (!organization) {
    return <span className="text-ink-faint">Sem órgão</span>
  }
  return (
    <>
      <p className="break-words">{organization.name}</p>
      <p className="caption break-words text-ink-faint">
        {organization.municipality.name}
        {organization.cnpj && (
          <>
            {' · '}
            <span className="mono-num whitespace-nowrap">{formatCnpj(organization.cnpj)}</span>
          </>
        )}
      </p>
    </>
  )
}

function ContactSectors({ contact }: { contact: Contact }) {
  if (contact.sectors.length === 0) {
    return <span className="text-ink-faint">Sem setor</span>
  }
  return (
    <ul className="flex flex-col gap-1">
      {contact.sectors.map((sector) => {
        const module = contact.modules.find((item) => item.sectorId === sector.id)
        return (
          <li key={sector.id} className="flex flex-wrap items-center gap-2">
            {sector.name}
            {module && <Badge variant="tag">{module.name}</Badge>}
          </li>
        )
      })}
    </ul>
  )
}

type ContactActionHandlers = {
  onNew?: (contact: Contact) => void
  onHistory: (contact: Contact) => void
  onEdit: (contact: Contact) => void
}

function ContactActions({
  contact,
  actions,
}: {
  contact: Contact
  actions: ContactActionHandlers | null
}) {
  if (!actions) {
    return null
  }
  const { onNew } = actions
  return (
    <div className="flex flex-wrap items-center justify-end gap-1">
      {onNew && (
        <Button
          variant="outline"
          size="sm"
          aria-label={`Novo chamado para ${contact.name}`}
          onClick={() => onNew(contact)}
        >
          Novo chamado
        </Button>
      )}
      <Button
        variant="ghost"
        size="sm"
        aria-label={`Histórico de ${contact.name}`}
        onClick={() => actions.onHistory(contact)}
      >
        Histórico
      </Button>
      <Button
        variant="ghost"
        size="sm"
        aria-label={`Editar ${contact.name}`}
        onClick={() => actions.onEdit(contact)}
      >
        Editar
      </Button>
    </div>
  )
}

function ContactCard({
  contact,
  actions,
}: {
  contact: Contact
  actions: ContactActionHandlers | null
}) {
  return (
    <li className="flex flex-col gap-2 border-b border-line-soft px-4 py-3 last:border-0">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
        <div className="min-w-[10rem] flex-1">
          <ContactIdentity contact={contact} />
        </div>
        <ContactActions contact={contact} actions={actions} />
      </div>
      <div className="flex min-w-0 flex-col gap-1 pl-[42px]">
        <ContactOrganization organization={contact.organization} />
        <ContactSectors contact={contact} />
      </div>
    </li>
  )
}

function ContactCards({
  contacts,
  actions,
}: {
  contacts: Contact[]
  actions: ContactActionHandlers | null
}) {
  return (
    <ul aria-label="Contatos">
      {contacts.map((contact) => (
        <ContactCard key={contact.id} contact={contact} actions={actions} />
      ))}
    </ul>
  )
}

const panelFilterFields: Record<
  ContactFilterName,
  (props: {
    values: ContactFilterValues
    onChange: (values: ContactFilterValues) => void
  }) => ReactNode
> = {
  setor: (props) => <SectorFilterField {...props} />,
  modulo: (props) => <ModuleFilterField {...props} />,
  municipio: (props) => <MunicipalityFilterField {...props} />,
  orgao: (props) => <OrganizationFilterField {...props} />,
}

const panelFilterOrder: ContactFilterName[] = ['setor', 'modulo', 'municipio', 'orgao']

function MobileFilterPanel({
  filter,
  list,
  onClose,
}: {
  filter: ContactListFilter
  list: PagedList
  onClose: () => void
}) {
  const [draft, setDraft] = useState<ContactFilterValues>(() =>
    cloneContactFilterValues(filter.values),
  )
  const [order, setOrder] = useState<{ column: ContactSortKey; direction: 'asc' | 'desc' }>(() => ({
    column: list.column === 'orgao' ? 'orgao' : 'nome',
    direction: list.direction,
  }))
  const [expanded, setExpanded] = useState<ContactFilterName | null>(null)
  const lookups = useContactFilterLookups(draft)
  const activeEntries = activeFilterEntries(draft, lookups)
  const activeCount = activeEntries.length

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
                items={sortChoices}
                value={order.column}
                onValueChange={(value) =>
                  value && setOrder((current) => ({ ...current, column: value as ContactSortKey }))
                }
              >
                <SelectTrigger className="min-w-0 flex-1" aria-label="Ordenar por">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {sortChoices.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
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
            {panelFilterOrder.map((name) => {
              const open = expanded === name
              const entry = activeEntries.find((item) => item.name === name)
              return (
                <div key={name} className="border-t border-line-soft">
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setExpanded(open ? null : name)}
                    className="flex w-full items-center gap-2 py-2.5 text-left outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                  >
                    <span className="body-sm min-w-0 flex-1">
                      <span className={cn('block', entry ? 'text-ink' : 'text-ink-soft')}>
                        {filterLabels[name]}
                      </span>
                      {entry && (
                        <span className="caption block truncate text-accent-strong">
                          {entry.text}
                        </span>
                      )}
                    </span>
                    {entry && (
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
                      {panelFilterFields[name]({ values: draft, onChange: setDraft })}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setDraft(emptyContactFilterValues())}>
            Limpar filtros
          </Button>
          <Button
            onClick={() => {
              filter.applyValues(
                draft,
                sortParamsFor(defaultContactColumn, 'asc', order.column, order.direction),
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

export default function ContactsPage() {
  const filter = useContactListFilter()
  const deferredQuery = useDeferredValue(filter.query)
  const list = usePagedList(contactColumns, defaultContactColumn, 'asc', { pageSize: true })
  const { data, isPending } = useContacts(deferredQuery, filter.values, list.request)
  const contacts = data?.items
  const wide = useMinWidth(TABLE_BREAKPOINT)
  const { data: user, isPending: userPending } = useCurrentUser()
  const [editing, setEditing] = useState<Contact | null>(null)
  const [open, setOpen] = useState(false)
  const [sheetKey, setSheetKey] = useState(0)
  const history = useHistoryTarget()
  const [importOpen, setImportOpen] = useState(false)
  const [importKey, setImportKey] = useState(0)
  const [newContact, setNewContact] = useState<Contact | null>(null)
  const [newOpen, setNewOpen] = useState(false)
  const [newKey, setNewKey] = useState(0)
  const [panelOpen, setPanelOpen] = useState(false)
  const lookups = useContactFilterLookups(filter.values)
  const activeEntries = activeFilterEntries(filter.values, lookups)
  const activeCount = activeEntries.length
  const hasAnyFilter = activeCount > 0 || filter.query.trim() !== ''
  const orgaoActive =
    filter.values.municipalityIds.length > 0 || filter.values.organizationIds.length > 0
  const setoresActive = filter.values.sectorIds.length > 0 || filter.values.moduleIds.length > 0
  const startSectorId = user?.role === 'admin' ? undefined : (user?.sectorId ?? undefined)
  const canStartConversation = user?.role === 'admin' || startSectorId !== undefined

  const openSheet = (contact: Contact | null) => {
    setEditing(contact)
    setSheetKey((key) => key + 1)
    setOpen(true)
  }

  const openNewConversation = (contact: Contact) => {
    setNewContact(contact)
    setNewKey((key) => key + 1)
    setNewOpen(true)
  }

  const openHistory = (contact: Contact) => {
    history.open({ kind: 'contact', id: contact.id, name: contact.name })
  }

  const actions: ContactActionHandlers | null = userPending
    ? null
    : {
        onNew: canStartConversation ? openNewConversation : undefined,
        onHistory: openHistory,
        onEdit: openSheet,
      }

  return (
    <>
      <Topbar
        breadcrumb="Helpdesk"
        title="Contatos"
        action={
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setImportKey((key) => key + 1)
                setImportOpen(true)
              }}
            >
              <Download strokeWidth={1.7} aria-hidden />
              Importar contatos
            </Button>
            <Button onClick={() => openSheet(null)}>
              <Plus strokeWidth={1.7} aria-hidden />
              Novo contato
            </Button>
          </div>
        }
      />
      <PageContent>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
          <div className={cn('flex items-center gap-2', !wide && 'w-full')}>
            <SearchBox
              value={filter.query}
              onChange={filter.setQuery}
              label="Buscar contatos"
              placeholder="Nome, município, telefone ou CNPJ"
              className={cn(!wide && 'min-w-0 flex-1 max-w-none')}
            />
            {!wide && (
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
            {activeEntries.map((entry) => (
              <ColumnFilterTag
                key={entry.name}
                columnKey={entry.name}
                label={entry.label}
                value={entry.text}
                onRemove={() => filter.clearFilter(entry.name)}
              />
            ))}
            {hasAnyFilter && (
              <Button variant="ghost" size="sm" onClick={filter.clearAll}>
                <X strokeWidth={1.7} aria-hidden />
                Limpar filtros
              </Button>
            )}
          </div>
        </div>
        <Card className="gap-0 py-0">
          {contacts && contacts.length > 0 ? (
            wide ? (
              <Table className="table-fixed">
                <colgroup>
                  <col className="w-[26%]" />
                  <col className="w-[26%]" />
                  <col className="w-[23%]" />
                  <col className="w-[25%]" />
                </colgroup>
                <TableHeader>
                  <TableRow>
                    <ColumnFilterMenu
                      label="Contato"
                      columnKey="nome"
                      active={false}
                      sorted={list.column === 'nome'}
                      direction={list.direction}
                      onSort={(direction) => list.setOrder('nome', direction)}
                    />
                    <ColumnFilterMenu
                      label="Órgão"
                      columnKey="orgao"
                      active={orgaoActive}
                      sorted={list.column === 'orgao'}
                      direction={list.direction}
                      canClear={orgaoActive}
                      initialDraft={() => cloneContactFilterValues(filter.values)}
                      onApply={(draft) => filter.applyColumn('orgao', draft)}
                      onClear={() => filter.clearColumn('orgao')}
                      onSort={(direction) => list.setOrder('orgao', direction)}
                      renderContent={(draft, setDraft) => (
                        <ContactColumnFilterFields
                          column="orgao"
                          values={draft}
                          onChange={setDraft}
                        />
                      )}
                    />
                    <ColumnFilterMenu
                      label="Setores e módulos"
                      columnKey="setores"
                      active={setoresActive}
                      sortable={false}
                      canClear={setoresActive}
                      initialDraft={() => cloneContactFilterValues(filter.values)}
                      onApply={(draft) => filter.applyColumn('setores', draft)}
                      onClear={() => filter.clearColumn('setores')}
                      renderContent={(draft, setDraft) => (
                        <ContactColumnFilterFields
                          column="setores"
                          values={draft}
                          onChange={setDraft}
                        />
                      )}
                    />
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {contacts.map((contact) => (
                    <TableRow key={contact.id}>
                      <TableCell className="whitespace-normal px-3 py-3 align-top">
                        <ContactIdentity contact={contact} />
                      </TableCell>
                      <TableCell className="whitespace-normal px-3 py-3 align-top">
                        <ContactOrganization organization={contact.organization} />
                      </TableCell>
                      <TableCell className="whitespace-normal px-3 py-3 align-top">
                        <ContactSectors contact={contact} />
                      </TableCell>
                      <TableCell className="whitespace-normal px-3 py-3 align-top">
                        <ContactActions contact={contact} actions={actions} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <ContactCards contacts={contacts} actions={actions} />
            )
          ) : (
            !isPending && (
              <Empty>
                <EmptyMedia>
                  <BookUser strokeWidth={1.7} aria-hidden />
                </EmptyMedia>
                <EmptyDescription>
                  {hasAnyFilter ? 'Nenhum contato encontrado.' : 'Nenhum contato cadastrado.'}
                </EmptyDescription>
              </Empty>
            )
          )}
          {data && (
            <Pagination
              page={data.page}
              pageSize={list.pageSize ?? data.pageSize}
              total={data.total}
              noun={['contato', 'contatos']}
              onPage={list.setPage}
              onPageSize={(size) => list.setPageSize(size)}
            />
          )}
        </Card>
      </PageContent>
      <ContactSheet key={sheetKey} contact={editing} open={open} onOpenChange={setOpen} />
      <ImportContactsSheet
        key={`import-${importKey}`}
        open={importOpen}
        onOpenChange={setImportOpen}
      />
      <HistorySheet target={history.target} onClose={history.close} />
      {canStartConversation ? (
        <NewConversationSheet
          key={`new-${newKey}`}
          initialContact={newContact}
          sectorId={startSectorId}
          open={newOpen}
          onOpenChange={setNewOpen}
        />
      ) : null}
      {panelOpen && (
        <MobileFilterPanel filter={filter} list={list} onClose={() => setPanelOpen(false)} />
      )}
    </>
  )
}
