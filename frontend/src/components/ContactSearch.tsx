import { BookUser, ListFilter, Plus } from 'lucide-react'
import { type KeyboardEvent, type Ref, useDeferredValue, useState } from 'react'
import { ColumnFilterMenu, ColumnFilterTag } from '@/components/ColumnFilter'
import { type ColumnFilterConfig, MobileColumnFilterPanel } from '@/components/ColumnFilterControls'
import { ContactAvatar } from '@/components/ContactAvatar'
import {
  ContactColumnFilterFields,
  ContactFilterField,
} from '@/components/ContactColumnFilterFields'
import {
  ContactIdentity,
  ContactOrganization,
  ContactSectors,
} from '@/components/ContactTableCells'
import { Pagination } from '@/components/Pagination'
import { SearchBox } from '@/components/SearchBox'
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

export function ContactSummary({ contact }: { contact: Contact }) {
  return (
    <div className="flex min-w-0 items-start gap-2.5">
      <ContactAvatar contact={contact} />
      <div className="min-w-0 flex-1">
        <span className="body-strong block truncate">{contact.name}</span>
        <span className="caption block truncate text-ink-faint">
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
  const { data, isPending } = useContacts(deferredQuery, values, request, {
    reachable: options.reachableOnly,
  })
  const contacts = data?.items ?? []
  const lookups = useContactFilterLookups(values)
  const hasAnyFilter =
    contactFilterColumns.some((column) => isContactFilterActive(column, values)) ||
    query.trim() !== ''
  const orgaoActive = values.municipalityIds.length > 0 || values.organizationIds.length > 0
  const setoresActive = values.sectorIds.length > 0 || values.moduleIds.length > 0
  const activeCount = contactFilterColumns.filter((column) =>
    isContactFilterActive(column, values),
  ).length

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
    useLookups: useContactFilterLookups,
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
    if (name === 'setor') setValues({ ...values, sectorIds: [] })
    else if (name === 'modulo') setValues({ ...values, moduleIds: [] })
    else if (name === 'municipio') setValues({ ...values, municipalityIds: [] })
    else setValues({ ...values, organizationIds: [] })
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
      <div className="flex items-center gap-2">
        <div className={cn('flex min-w-0 items-center gap-2', isMobile ? 'w-full' : 'flex-1')}>
          <SearchBox
            value={query}
            onChange={changeQuery}
            label="Buscar contato"
            placeholder="Nome, município, telefone ou CNPJ"
            autoFocus={options.autoFocus}
            onClear={query !== '' ? () => changeQuery('') : undefined}
            className={cn(isMobile && 'min-w-0 max-w-none flex-1')}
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
        {onRegister && !isMobile && (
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
        )}
      </div>
      {onRegister && isMobile && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="self-start"
          onClick={onRegister}
        >
          <Plus strokeWidth={1.7} aria-hidden />
          Novo contato
        </Button>
      )}
      {hasAnyFilter && (
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {contactFilterColumns
            .filter((column) => isContactFilterActive(column, values))
            .map((column) => {
              const value = contactFilterTagText(column, values, lookups)
              if (!value) {
                return null
              }
              return (
                <ColumnFilterTag
                  key={column}
                  columnKey={column}
                  label={contactColumnLabels[column]}
                  value={value}
                  onRemove={() => clearFilter(column)}
                />
              )
            })}
          <Button variant="ghost" size="sm" onClick={clearAll}>
            Limpar filtros
          </Button>
        </div>
      )}
      <Card className="min-h-0 gap-0 overflow-hidden py-0">
        {contacts.length > 0 ? (
          isMobile ? (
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
                      className="flex w-full flex-col gap-2 px-4 py-3 text-left transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
                    >
                      <ContactIdentity contact={contact} />
                      <div className="flex min-w-0 flex-col gap-1 pl-[42px]">
                        <ContactOrganization organization={contact.organization} />
                        <ContactSectors contact={contact} />
                      </div>
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <Table
              containerClassName="max-h-[min(46vh,400px)] overflow-auto"
              className="table-fixed"
            >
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
                {contacts.map((contact) => {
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
                })}
              </TableBody>
            </Table>
          )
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
          />
        )}
      </Card>
      {panelOpen && (
        <MobileColumnFilterPanel
          config={filterConfig}
          values={values}
          list={sort}
          onApply={applyPanel}
          onClose={() => setPanelOpen(false)}
        />
      )}
    </div>
  )
}
