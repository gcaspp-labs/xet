import { BookUser, Download, Plus } from 'lucide-react'
import { useDeferredValue, useState } from 'react'
import {
  ContactColumnFilterFields,
  ModuleFilterField,
  MunicipalityFilterField,
  OrganizationFilterField,
  SectorFilterField,
} from '@/components/ContactColumnFilterFields'
import { ColumnFilterMenu } from '@/components/ColumnFilter'
import {
  type ColumnFilterConfig,
  ColumnFilterToolbar,
  MobileColumnFilterPanel,
} from '@/components/ColumnFilterControls'
import { ContactAvatar } from '@/components/ContactAvatar'
import { ContactSheet } from '@/components/ContactSheet'
import { ImportContactsSheet } from '@/components/ImportContactsSheet'
import { NewConversationSheet } from '@/components/NewConversationSheet'
import { Pagination } from '@/components/Pagination'
import { HistorySheet, useHistoryTarget } from '@/components/TicketHistory'
import { PageContent, Topbar } from '@/components/Topbar'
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
import { useMinWidth } from '@/hooks/use-mobile'
import { useCurrentUser } from '@/lib/auth'
import {
  type Contact,
  type ContactFilterValues,
  cloneContactFilterValues,
  contactColumns,
  defaultContactColumn,
  emptyContactFilterValues,
  useContactFilterLookups,
  useContactListFilter,
  useContacts,
} from '@/lib/directory'
import { formatCnpj, formatPhone } from '@/lib/format'
import { usePagedList } from '@/lib/paging'

const TABLE_BREAKPOINT = 1080

type ContactFilterName = 'setor' | 'modulo' | 'municipio' | 'orgao'
type ContactFilterColumn = ContactFilterName | 'nome'

const contactFilterColumns: ContactFilterName[] = ['setor', 'modulo', 'municipio', 'orgao']
const contactSortableColumns: ContactFilterColumn[] = ['nome', 'orgao']

const contactColumnLabels: Record<ContactFilterColumn, string> = {
  nome: 'Contato',
  setor: 'Setor',
  modulo: 'Módulo',
  municipio: 'Município',
  orgao: 'Órgão',
}

type ContactLookups = ReturnType<typeof useContactFilterLookups>

function isContactFilterActive(column: ContactFilterColumn, values: ContactFilterValues) {
  switch (column) {
    case 'setor':
      return values.sectorIds.length > 0
    case 'modulo':
      return values.moduleIds.length > 0
    case 'municipio':
      return values.municipalityIds.length > 0
    case 'orgao':
      return values.organizationIds.length > 0
    case 'nome':
      return false
  }
}

function contactFilterTagText(
  column: ContactFilterColumn,
  values: ContactFilterValues,
  lookups: ContactLookups,
) {
  switch (column) {
    case 'setor':
      return lookups.sectorsReady
        ? values.sectorIds
            .map((id) => lookups.sectors.find((sector) => sector.id === id)?.name ?? `#${id}`)
            .join(', ')
        : null
    case 'modulo':
      return lookups.modulesReady
        ? values.moduleIds
            .map((id) => lookups.modules.find((module) => module.id === id)?.name ?? `#${id}`)
            .join(', ')
        : null
    case 'municipio':
      return lookups.municipalitiesReady
        ? values.municipalityIds
            .map(
              (id) =>
                lookups.municipalities.find((municipality) => municipality.id === id)?.name ??
                `#${id}`,
            )
            .join(', ')
        : null
    case 'orgao':
      return lookups.organizationLabelsReady
        ? values.organizationIds.map((id) => lookups.organizationLabels[id] ?? `#${id}`).join(', ')
        : null
    case 'nome':
      return ''
  }
}

function ContactFilterField({
  column,
  values,
  onChange,
}: {
  column: ContactFilterColumn
  values: ContactFilterValues
  onChange: (values: ContactFilterValues) => void
}) {
  switch (column) {
    case 'setor':
      return <SectorFilterField values={values} onChange={onChange} />
    case 'modulo':
      return <ModuleFilterField values={values} onChange={onChange} />
    case 'municipio':
      return <MunicipalityFilterField values={values} onChange={onChange} />
    case 'orgao':
      return <OrganizationFilterField values={values} onChange={onChange} />
    case 'nome':
      return null
  }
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
  const hasAnyFilter =
    contactFilterColumns.some((column) => isContactFilterActive(column, filter.values)) ||
    filter.query.trim() !== ''
  const filterConfig: ColumnFilterConfig<ContactFilterColumn, ContactFilterValues, ContactLookups> =
    {
      columns: contactFilterColumns,
      sortableColumns: contactSortableColumns,
      labels: contactColumnLabels,
      isActive: isContactFilterActive,
      tagText: contactFilterTagText,
      useLookups: useContactFilterLookups,
      empty: emptyContactFilterValues,
      clone: cloneContactFilterValues,
      defaultSort: { column: defaultContactColumn, direction: 'asc' },
      renderFields: (column, values, onChange) => (
        <ContactFilterField column={column} values={values} onChange={onChange} />
      ),
    }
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
        <ColumnFilterToolbar
          config={filterConfig}
          values={filter.values}
          query={filter.query}
          onQueryChange={filter.setQuery}
          searchLabel="Buscar contatos"
          searchPlaceholder="Nome, município, telefone ou CNPJ"
          isMobile={!wide}
          onOpenPanel={() => setPanelOpen(true)}
          onClearFilter={(column) => {
            if (column !== 'nome') {
              filter.clearFilter(column)
            }
          }}
          onClearAll={filter.clearAll}
        />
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
                      onApply={filter.applyValues}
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
                      onApply={filter.applyValues}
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
        <MobileColumnFilterPanel
          config={filterConfig}
          values={filter.values}
          list={list}
          onApply={filter.applyValues}
          onClose={() => setPanelOpen(false)}
        />
      )}
    </>
  )
}
