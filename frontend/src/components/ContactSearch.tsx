import { BookUser, Plus } from 'lucide-react'
import { type KeyboardEvent, type Ref, useDeferredValue, useState } from 'react'
import { ColumnFilterMenu } from '@/components/ColumnFilter'
import {
  type ColumnFilterConfig,
  ColumnFilterToolbar,
  MobileColumnFilterPanel,
} from '@/components/ColumnFilterControls'
import { ContactAvatar } from '@/components/ContactAvatar'
import {
  ContactColumnFilterFields,
  ContactFilterField,
} from '@/components/ContactColumnFilterFields'
import {
  ContactIdentity,
  ContactOrganization,
  ContactSectors,
  ContactText,
} from '@/components/ContactTableCells'
import { Pagination } from '@/components/Pagination'
import { TableEmptyRow } from '@/components/TableEmptyRow'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHeader, TableRow } from '@/components/ui/table'
import { useIsMobile } from '@/hooks/use-mobile'
import { type User, useCurrentUser } from '@/lib/auth'
import {
  type Contact,
  type ContactFilterColumn,
  type ContactFilterLookups,
  type ContactFilterName,
  type ContactFilterValues,
  type ContactSort,
  clearContactFilter,
  cloneContactFilterValues,
  contactColumnLabels,
  contactColumns,
  contactFilterColumns,
  contactFilterTagText,
  contactSortableColumns,
  emptyContactFilterValues,
  isContactFilterActive,
  useContactFilterLookups,
  useContacts,
} from '@/lib/directory'
import { formatPhone, organizationLabel } from '@/lib/format'
import { type PageSize, type PageRequest, type SortDirection } from '@/lib/paging'
import { cn } from '@/lib/utils'

export function ContactSummary({ contact, soft = false }: { contact: Contact; soft?: boolean }) {
  return (
    <div className="flex min-w-0 items-start gap-2.5">
      <ContactAvatar contact={contact} />
      <div className="min-w-0 flex-1">
        <span className="body-strong block truncate">{contact.name}</span>
        <span className={`caption block truncate ${soft ? 'text-ink-soft' : 'text-ink-faint'}`}>
          {contact.phone ? (
            <span className="mono-num">{formatPhone(contact.phone)}</span>
          ) : (
            'Sem telefone'
          )}
          {' · '}
          {contact.organization
            ? organizationLabel(contact.organization.name, contact.organization.municipality.name)
            : 'Não cadastrado'}
        </span>
      </div>
    </div>
  )
}

type ContactSortColumn = 'nome' | 'orgao'

function initialFilterValues(user: User | null | undefined): ContactFilterValues {
  const initial = emptyContactFilterValues()
  if (user && user.role !== 'admin' && user.sectorId !== null) {
    initial.sectorIds = [user.sectorId]
  }
  return initial
}

const variants = {
  'new-conversation': { autoFocus: false, reachableOnly: false },
  'phone-registration': { autoFocus: false, reachableOnly: false },
  'send-contact': { autoFocus: true, reachableOnly: true },
} as const

export type ContactSearchVariant = keyof typeof variants

export function ContactSearch({
  variant,
  onChoose,
  onRegister,
  selectedId,
  selectedRow,
}: {
  variant: ContactSearchVariant
  onChoose: (contact: Contact) => void
  onRegister?: () => void
  selectedId?: number
  selectedRow?: Ref<HTMLElement>
}) {
  const options = variants[variant]
  const { data: user } = useCurrentUser()
  const [chosenValues, setValues] = useState<ContactFilterValues | null>(null)
  const values = chosenValues ?? initialFilterValues(user)
  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query)
  const [sort, setSort] = useState<{ column: ContactSortColumn; direction: SortDirection }>({
    column: 'nome',
    direction: 'asc',
  })
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState<PageSize>(10)
  const [panelOpen, setPanelOpen] = useState(false)
  const isMobile = useIsMobile()
  const request: PageRequest<ContactSort> = {
    page,
    pageSize,
    sort: contactColumns[sort.column],
    direction: sort.direction,
  }
  const { data, isPending, isPlaceholderData, isError } = useContacts(
    deferredQuery,
    values,
    request,
    { reachable: options.reachableOnly },
  )
  const contacts = data?.items ?? []
  const orgaoActive = values.municipalityIds.length > 0 || values.organizationIds.length > 0
  const setoresActive = values.sectorIds.length > 0 || values.moduleIds.length > 0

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
    defaultSort: { column: 'nome', direction: 'asc' },
    renderFields: (column, draft, onChange) => (
      <ContactFilterField column={column} values={draft} onChange={onChange} />
    ),
  }

  const applyValues = (next: ContactFilterValues) => {
    setValues(next)
    setPage(1)
  }

  const clearColumn = (column: 'orgao' | 'setores') => {
    setValues(
      column === 'setores'
        ? { ...values, sectorIds: [], moduleIds: [] }
        : { ...values, municipalityIds: [], organizationIds: [] },
    )
    setPage(1)
  }

  const clearFilter = (name: ContactFilterName) => {
    setValues(clearContactFilter(name, values))
    setPage(1)
  }

  const clearAll = () => {
    setValues(emptyContactFilterValues())
    setQuery('')
    setPage(1)
  }

  const changeQuery = (value: string) => {
    setQuery(value)
    setPage(1)
  }

  const changeSort = (column: ContactSortColumn, direction: SortDirection) => {
    setSort({ column, direction })
    setPage(1)
  }

  const applyPanel = (next: ContactFilterValues, extra: Record<string, string | null>) => {
    setValues(next)
    setSort({
      column: extra.ordem === 'orgao' ? 'orgao' : 'nome',
      direction: extra.direcao === 'desc' ? 'desc' : 'asc',
    })
    setPage(1)
  }

  const selectOnKey = (event: KeyboardEvent<HTMLElement>, contact: Contact) => {
    if (!contact.phone) {
      return
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onChoose(contact)
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <ColumnFilterToolbar
        controls={{ config: filterConfig, useLookups: useContactFilterLookups }}
        values={values}
        query={query}
        onQueryChange={changeQuery}
        searchLabel="Buscar contato"
        searchPlaceholder="Nome, município, telefone ou CNPJ"
        isMobile={isMobile}
        onOpenPanel={() => setPanelOpen(true)}
        onClearFilter={(column) => {
          if (column !== 'nome') {
            clearFilter(column)
          }
        }}
        onClearAll={clearAll}
        searchAutoFocus={options.autoFocus}
        searchClearable
        stackedTags
        action={
          onRegister ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="shrink-0"
              onClick={onRegister}
            >
              <Plus strokeWidth={1.7} aria-hidden />
              Novo contato
            </Button>
          ) : undefined
        }
      />
      <Card className="min-h-0 gap-0 overflow-hidden py-0">
        {isMobile ? (
          contacts.length > 0 ? (
            <ul aria-label="Contatos" className="max-h-[min(46vh,400px)] overflow-y-auto">
              {contacts.map((contact) => {
                const disabled = !contact.phone
                return (
                  <li key={contact.id} className="border-b border-line-soft last:border-0">
                    <button
                      ref={
                        contact.id === selectedId
                          ? (selectedRow as Ref<HTMLButtonElement> | undefined)
                          : undefined
                      }
                      type="button"
                      disabled={disabled}
                      onClick={() => onChoose(contact)}
                      className="flex w-full min-w-0 items-start gap-2.5 px-4 py-3 text-left transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
                    >
                      <ContactAvatar contact={contact} />
                      <div className="flex min-w-0 flex-1 flex-col gap-2">
                        <ContactText contact={contact} />
                        <div className="flex min-w-0 flex-col gap-1">
                          <ContactOrganization organization={contact.organization} />
                          <ContactSectors contact={contact} />
                        </div>
                      </div>
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            !isPending && (
              <div className="flex flex-col items-center justify-center gap-2 py-10">
                <BookUser
                  strokeWidth={1.7}
                  aria-hidden
                  className="size-[30px] text-ink-faint opacity-50"
                />
                <p className="caption text-ink-faint">Nenhum contato encontrado.</p>
              </div>
            )
          )
        ) : (
          <Table containerClassName="max-h-[min(46vh,400px)] overflow-auto" className="table-fixed">
            <colgroup>
              <col className="w-[35%]" />
              <col className="w-[31%]" />
              <col className="w-[34%]" />
            </colgroup>
            <TableHeader className="sticky top-0 z-10">
              <TableRow>
                <ColumnFilterMenu
                  label="Contato"
                  columnKey="nome"
                  active={false}
                  sorted={sort.column === 'nome'}
                  direction={sort.direction}
                  onSort={(direction) => changeSort('nome', direction)}
                />
                <ColumnFilterMenu
                  label="Órgão"
                  columnKey="orgao"
                  active={orgaoActive}
                  sorted={sort.column === 'orgao'}
                  direction={sort.direction}
                  canClear={orgaoActive}
                  initialDraft={() => cloneContactFilterValues(values)}
                  onApply={applyValues}
                  onClear={() => clearColumn('orgao')}
                  onSort={(direction) => changeSort('orgao', direction)}
                  renderContent={(draft, setDraft) => (
                    <ContactColumnFilterFields column="orgao" values={draft} onChange={setDraft} />
                  )}
                />
                <ColumnFilterMenu
                  label="Setores e módulos"
                  columnKey="setores"
                  active={setoresActive}
                  sortable={false}
                  canClear={setoresActive}
                  initialDraft={() => cloneContactFilterValues(values)}
                  onApply={applyValues}
                  onClear={() => clearColumn('setores')}
                  renderContent={(draft, setDraft) => (
                    <ContactColumnFilterFields
                      column="setores"
                      values={draft}
                      onChange={setDraft}
                    />
                  )}
                />
              </TableRow>
            </TableHeader>
            <TableBody>
              {contacts.length > 0
                ? contacts.map((contact) => {
                    const disabled = !contact.phone
                    return (
                      <TableRow
                        key={contact.id}
                        ref={
                          contact.id === selectedId
                            ? (selectedRow as Ref<HTMLTableRowElement> | undefined)
                            : undefined
                        }
                        tabIndex={disabled ? -1 : 0}
                        aria-disabled={disabled || undefined}
                        onClick={() => {
                          if (!disabled) {
                            onChoose(contact)
                          }
                        }}
                        onKeyDown={(event) => selectOnKey(event, contact)}
                        className={cn(
                          'align-top outline-none',
                          disabled
                            ? 'cursor-not-allowed opacity-50 hover:bg-transparent'
                            : 'cursor-pointer focus-visible:bg-muted',
                        )}
                      >
                        <TableCell className="whitespace-normal px-3 py-2.5 align-top">
                          <ContactIdentity contact={contact} />
                        </TableCell>
                        <TableCell className="whitespace-normal px-3 py-2.5 align-top">
                          <ContactOrganization organization={contact.organization} />
                        </TableCell>
                        <TableCell className="whitespace-normal px-3 py-2.5 align-top">
                          <ContactSectors contact={contact} />
                        </TableCell>
                      </TableRow>
                    )
                  })
                : !isPending && (
                    <TableEmptyRow colSpan={3}>Nenhum contato encontrado.</TableEmptyRow>
                  )}
            </TableBody>
          </Table>
        )}
        {data && (
          <Pagination
            page={data.page}
            pageSize={pageSize}
            total={data.total}
            noun={['contato', 'contatos']}
            onPage={setPage}
            onPageSize={(size) => {
              setPageSize(size)
              setPage(1)
            }}
            disabled={isPlaceholderData || isError}
          />
        )}
      </Card>
      {panelOpen && (
        <MobileColumnFilterPanel
          controls={{ config: filterConfig, useLookups: useContactFilterLookups }}
          values={values}
          list={sort}
          onApply={applyPanel}
          onClose={() => setPanelOpen(false)}
        />
      )}
    </div>
  )
}
