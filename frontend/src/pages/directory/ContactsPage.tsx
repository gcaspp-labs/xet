import { ArrowDown, ArrowUp, BookUser, Download, Plus } from 'lucide-react'
import { useDeferredValue, useEffect, useState } from 'react'
import { ContactAvatar } from '@/components/ContactAvatar'
import { ContactFilters } from '@/components/ContactFilters'
import { ContactSheet } from '@/components/ContactSheet'
import { ImportContactsSheet } from '@/components/ImportContactsSheet'
import { NewConversationSheet } from '@/components/NewConversationSheet'
import { Pagination } from '@/components/Pagination'
import { SearchBox } from '@/components/SearchBox'
import { SortableTableHead } from '@/components/SortableTableHead'
import { HistorySheet, useHistoryTarget } from '@/components/TicketHistory'
import { PageContent, Topbar } from '@/components/Topbar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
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
  contactColumns,
  defaultContactColumn,
  useContactFilterInAddress,
  useContacts,
} from '@/lib/directory'
import { formatCnpj, formatPhone } from '@/lib/format'
import { usePagedList } from '@/lib/paging'

const TABLE_BREAKPOINT = 1080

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

function ContactActions({
  contact,
  onNew,
  onHistory,
  onEdit,
}: {
  contact: Contact
  onNew: () => void
  onHistory: () => void
  onEdit: () => void
}) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-1">
      <Button
        variant="outline"
        size="sm"
        aria-label={`Novo chamado para ${contact.name}`}
        onClick={onNew}
      >
        Novo chamado
      </Button>
      <Button
        variant="ghost"
        size="sm"
        aria-label={`Histórico de ${contact.name}`}
        onClick={onHistory}
      >
        Histórico
      </Button>
      <Button variant="ghost" size="sm" aria-label={`Editar ${contact.name}`} onClick={onEdit}>
        Editar
      </Button>
    </div>
  )
}

function ContactCard({
  contact,
  onNew,
  onHistory,
  onEdit,
}: {
  contact: Contact
  onNew: () => void
  onHistory: () => void
  onEdit: () => void
}) {
  return (
    <li className="flex flex-col gap-2 border-b border-line-soft px-4 py-3 last:border-0">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
        <div className="min-w-[10rem] flex-1">
          <ContactIdentity contact={contact} />
        </div>
        <ContactActions contact={contact} onNew={onNew} onHistory={onHistory} onEdit={onEdit} />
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
  onNew,
  onHistory,
  onEdit,
}: {
  contacts: Contact[]
  onNew: (contact: Contact) => void
  onHistory: (contact: Contact) => void
  onEdit: (contact: Contact) => void
}) {
  return (
    <ul aria-label="Contatos">
      {contacts.map((contact) => (
        <ContactCard
          key={contact.id}
          contact={contact}
          onNew={() => onNew(contact)}
          onHistory={() => onHistory(contact)}
          onEdit={() => onEdit(contact)}
        />
      ))}
    </ul>
  )
}

const sortChoices = [
  { value: 'nome', label: 'Contato' },
  { value: 'orgao', label: 'Órgão' },
]

function ContactSort({ list }: { list: ReturnType<typeof usePagedList> }) {
  const ascending = list.direction === 'asc'
  return (
    <div className="flex shrink-0 items-center gap-2 border-b border-line-soft px-4 py-2">
      <label htmlFor="contatos-ordem" className="caption shrink-0 text-ink-faint">
        Ordenar por
      </label>
      <Select
        items={sortChoices}
        value={list.column}
        onValueChange={(next) => next && list.setSort(next)}
      >
        <SelectTrigger id="contatos-ordem" size="sm" className="min-w-0 flex-1">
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

export default function ContactsPage() {
  const { query, setQuery, ...contactFilter } = useContactFilterInAddress()
  const deferredQuery = useDeferredValue(query)
  const list = usePagedList(contactColumns, defaultContactColumn)
  const { data, isPending, isPlaceholderData } = useContacts(
    deferredQuery,
    contactFilter.filter,
    list.request,
  )
  const contacts = data?.items
  const served = data && !isPlaceholderData ? data.page : undefined
  const { correctPage } = list
  useEffect(() => {
    if (served !== undefined) {
      correctPage(served)
    }
  }, [served, correctPage])
  const wide = useMinWidth(TABLE_BREAKPOINT)
  const { data: user } = useCurrentUser()
  const [editing, setEditing] = useState<Contact | null>(null)
  const [open, setOpen] = useState(false)
  const [sheetKey, setSheetKey] = useState(0)
  const history = useHistoryTarget()
  const [importOpen, setImportOpen] = useState(false)
  const [importKey, setImportKey] = useState(0)
  const [newContact, setNewContact] = useState<Contact | null>(null)
  const [newOpen, setNewOpen] = useState(false)
  const [newKey, setNewKey] = useState(0)
  const startSectorId =
    user === undefined || user === null
      ? undefined
      : user.role === 'admin'
        ? undefined
        : (user.sectorId ?? undefined)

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
        <SearchBox
          value={query}
          onChange={setQuery}
          label="Buscar contatos"
          placeholder="Nome, município, telefone ou CNPJ"
        />
        <ContactFilters {...contactFilter} />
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
                    <SortableTableHead label="Contato" column="nome" list={list} />
                    <SortableTableHead label="Órgão" column="orgao" list={list} />
                    <TableHead>Setores e módulos</TableHead>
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
                        <ContactActions
                          contact={contact}
                          onNew={() => openNewConversation(contact)}
                          onHistory={() =>
                            history.open({ kind: 'contact', id: contact.id, name: contact.name })
                          }
                          onEdit={() => openSheet(contact)}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <>
                <ContactSort list={list} />
                <ContactCards
                  contacts={contacts}
                  onNew={openNewConversation}
                  onHistory={(contact) =>
                    history.open({ kind: 'contact', id: contact.id, name: contact.name })
                  }
                  onEdit={openSheet}
                />
              </>
            )
          ) : (
            !isPending && (
              <Empty>
                <EmptyMedia>
                  <BookUser strokeWidth={1.7} aria-hidden />
                </EmptyMedia>
                <EmptyDescription>
                  {deferredQuery.trim() || Object.values(contactFilter.filter).some(Boolean)
                    ? 'Nenhum contato encontrado.'
                    : 'Nenhum contato cadastrado.'}
                </EmptyDescription>
              </Empty>
            )
          )}
          {data && (
            <Pagination
              page={data.page}
              pageSize={data.pageSize}
              total={data.total}
              noun={['contato', 'contatos']}
              onPage={list.setPage}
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
      {startSectorId !== undefined || user?.role === 'admin' ? (
        <NewConversationSheet
          key={`new-${newKey}`}
          initialContact={newContact}
          sectorId={startSectorId}
          open={newOpen}
          onOpenChange={setNewOpen}
        />
      ) : null}
    </>
  )
}
