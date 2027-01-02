import { BookUser, Download, Plus } from 'lucide-react'
import { useDeferredValue, useState } from 'react'
import { toast } from 'sonner'
import {
  ContactColumnFilterFields,
  ContactFilterField,
} from '@/components/ContactColumnFilterFields'
import { ColumnFilterMenu } from '@/components/ColumnFilter'
import {
  type ColumnFilterConfig,
  ColumnFilterToolbar,
  MobileColumnFilterPanel,
} from '@/components/ColumnFilterControls'
import { ContactSheet } from '@/components/ContactSheet'
import { ContactAvatar } from '@/components/ContactAvatar'
import {
  ContactIdentity,
  ContactOrganization,
  ContactSectors,
  ContactText,
} from '@/components/ContactTableCells'
import { ImportContactsSheet } from '@/components/ImportContactsSheet'
import { NewConversationSheet } from '@/components/NewConversationSheet'
import { Pagination } from '@/components/Pagination'
import { TableEmptyRow } from '@/components/TableEmptyRow'
import { HistorySheet, useHistoryTarget } from '@/components/TicketHistory'
import { PageContent, Topbar } from '@/components/Topbar'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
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
  type ContactFilterColumn,
  type ContactFilterLookups,
  type ContactFilterValues,
  cloneContactFilterValues,
  contactColumnLabels,
  contactColumns,
  contactFilterColumns,
  contactFilterTagText,
  contactSortableColumns,
  defaultContactColumn,
  emptyContactFilterValues,
  isContactFilterActive,
  useContactFilterLookups,
  useContactListFilter,
  useContacts,
} from '@/lib/directory'
import { usePagedList } from '@/lib/paging'
import { useBeforeNewConversation } from '@/lib/tickets'

const TABLE_BREAKPOINT = 1080

type ContactActionHandlers = {
  onNew?: (contact: Contact) => void
  onHistory: (contact: Contact) => void
  onEdit: (contact: Contact) => void
  checkingNewId?: number | null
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
  const checking = actions.checkingNewId === contact.id
  return (
    <div className="flex flex-wrap items-center justify-end gap-1">
      {onNew && (
        <Button
          variant="outline"
          size="sm"
          aria-label={`Novo chamado para ${contact.name}`}
          aria-busy={checking || undefined}
          disabled={checking}
          onClick={() => onNew(contact)}
        >
          {checking && <Spinner />}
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
    <li className="flex min-w-0 items-start gap-2.5 border-b border-line-soft px-4 py-3 last:border-0">
      <ContactAvatar contact={contact} />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
          <div className="min-w-[10rem] flex-1">
            <ContactText contact={contact} />
          </div>
          <ContactActions contact={contact} actions={actions} />
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <ContactOrganization organization={contact.organization} />
          <ContactSectors contact={contact} />
        </div>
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
  const { data, isPending, paginationDisabled } = useContacts(
    deferredQuery,
    filter.values,
    list.request,
    { scopeQuery: filter.query },
  )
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
  const [checkingNewId, setCheckingNewId] = useState<number | null>(null)
  const beforeNewConversation = useBeforeNewConversation()
  const [panelOpen, setPanelOpen] = useState(false)
  const hasAnyFilter =
    contactFilterColumns.some((column) => isContactFilterActive(column, filter.values)) ||
    filter.query.trim() !== ''
  const filterConfig: ColumnFilterConfig<
    ContactFilterColumn,
    ContactFilterValues,
    ContactFilterLookups
  > = {
    columns: contactFilterColumns,
    sortableColumns: contactSortableColumns,
    labels: contactColumnLabels,
    isActive: isContactFilterActive,
    tagText: contactFilterTagText,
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

  const openNewConversation = async (contact: Contact) => {
    if (user && user.role !== 'admin' && startSectorId !== undefined) {
      setCheckingNewId(contact.id)
      try {
        const proceed = await beforeNewConversation(startSectorId, contact.id, user.id)
        if (!proceed) {
          return
        }
      } catch (err) {
        toast.error((err as Error).message)
        return
      } finally {
        setCheckingNewId(null)
      }
    }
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
        checkingNewId,
      }
  const hasContacts = contacts !== undefined && contacts.length > 0
  const view: 'table' | 'cards' | 'empty' =
    contacts && wide && (hasContacts || hasAnyFilter) ? 'table' : hasContacts ? 'cards' : 'empty'

  return (
    <>
      <Topbar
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
          controls={{ config: filterConfig, useLookups: useContactFilterLookups }}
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
          {view === 'table' && contacts && (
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
                {contacts.length > 0 ? (
                  contacts.map((contact) => (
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
                  ))
                ) : (
                  <TableEmptyRow colSpan={4}>Nenhum contato encontrado.</TableEmptyRow>
                )}
              </TableBody>
            </Table>
          )}
          {view === 'cards' && contacts && <ContactCards contacts={contacts} actions={actions} />}
          {view === 'empty' && !isPending && (
            <Empty>
              <EmptyMedia>
                <BookUser strokeWidth={1.7} aria-hidden />
              </EmptyMedia>
              <EmptyDescription>
                {hasAnyFilter ? 'Nenhum contato encontrado.' : 'Nenhum contato cadastrado.'}
              </EmptyDescription>
            </Empty>
          )}
          {data && (
            <Pagination
              page={data.page}
              pageSize={list.pageSize ?? data.pageSize}
              total={data.total}
              noun={['contato', 'contatos']}
              onPage={list.setPage}
              onPageSize={(size) => list.setPageSize(size)}
              disabled={paginationDisabled}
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
          controls={{ config: filterConfig, useLookups: useContactFilterLookups }}
          values={filter.values}
          list={list}
          onApply={filter.applyValues}
          onClose={() => setPanelOpen(false)}
        />
      )}
    </>
  )
}
