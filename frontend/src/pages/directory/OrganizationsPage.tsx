import { zodResolver } from '@hookform/resolvers/zod'
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  CircleAlert,
  Landmark,
  ListFilter,
  Plus,
  X,
} from 'lucide-react'
import { useDeferredValue, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { ColumnFilterMenu, ColumnFilterTag } from '@/components/ColumnFilter'
import { FormDialog } from '@/components/FormDialog'
import { MunicipalityPicker } from '@/components/MunicipalityPicker'
import { OrganizationFilterFields } from '@/components/OrganizationFilterFields'
import { Pagination } from '@/components/Pagination'
import { SearchBox } from '@/components/SearchBox'
import { HistorySheet, useHistoryTarget } from '@/components/TicketHistory'
import { PageContent, Topbar } from '@/components/Topbar'
import { Alert, AlertDescription } from '@/components/ui/alert'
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
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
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
import { useIsMobile } from '@/hooks/use-mobile'
import { useCurrentUser } from '@/lib/auth'
import {
  cloneOrganizationFilterValues,
  defaultOrganizationColumn,
  emptyOrganizationFilterValues,
  isOrganizationFilterActive,
  type Organization,
  type OrganizationColumnKey,
  organizationColumnLabels,
  organizationColumns,
  organizationFilterTagText,
  type OrganizationFilterValues,
  type OrganizationsFilter,
  sortableOrganizationColumns,
  useLookupCnpj,
  useMunicipalities,
  useOrganizationMunicipalities,
  useOrganizations,
  useOrganizationsFilter,
  useSaveOrganization,
} from '@/lib/directory'
import { formatCnpj, isValidCnpj, normalizeCnpj, organizationLabel } from '@/lib/format'
import { type PagedList, sortParamsFor, usePagedList } from '@/lib/paging'
import { cn } from '@/lib/utils'

const invalidCnpjMessage = 'CNPJ inválido. Confira os 14 caracteres.'

const schema = z.object({
  name: z.string().trim().min(1, 'Informe o nome do órgão.'),
  municipality: z
    .object({ id: z.number(), name: z.string() })
    .nullable()
    .refine((value) => value !== null, 'Selecione o município do órgão.'),
  cnpj: z
    .string()
    .transform(normalizeCnpj)
    .refine((value) => value === '' || isValidCnpj(value), invalidCnpjMessage),
  legacyCode: z.string(),
})

type FormValues = z.input<typeof schema>

function OrganizationSheet({
  organization,
  open,
  onOpenChange,
}: {
  organization: Organization | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const save = useSaveOrganization()
  const lookup = useLookupCnpj()
  const { data: municipalities = [] } = useMunicipalities(open)
  const {
    register,
    control,
    handleSubmit,
    getValues,
    setValue,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<FormValues, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: organization?.name ?? '',
      municipality: organization?.municipality ?? null,
      cnpj: organization?.cnpj ? formatCnpj(organization.cnpj) : '',
      legacyCode: organization?.legacyCode ?? '',
    },
  })

  const onSubmit = handleSubmit((values) =>
    save.mutate(
      {
        id: organization?.id,
        name: values.name,
        cnpj: values.cnpj,
        municipalityId: values.municipality!.id,
        legacyCode: values.legacyCode,
      },
      {
        onSuccess: () => {
          toast.success('Órgão salvo')
          onOpenChange(false)
        },
      },
    ),
  )

  const onLookup = () => {
    const cnpj = normalizeCnpj(getValues('cnpj'))
    if (!isValidCnpj(cnpj)) {
      lookup.reset()
      setError('cnpj', { message: invalidCnpjMessage })
      return
    }
    clearErrors('cnpj')
    lookup.mutate(cnpj, {
      onSuccess: ({ name, municipality }) => {
        setValue('name', name)
        setValue('municipality', municipality)
        clearErrors('name')
        if (municipality) {
          clearErrors('municipality')
        }
      },
    })
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={organization ? 'Editar órgão' : 'Novo órgão'}
      submitLabel={organization ? 'Salvar' : 'Cadastrar órgão'}
      pending={save.isPending}
      error={save.error?.message}
      onSubmit={onSubmit}
    >
      <Field data-invalid={!!errors.cnpj}>
        <FieldLabel htmlFor="organization-cnpj">CNPJ</FieldLabel>
        <div className="flex gap-2">
          <Input
            id="organization-cnpj"
            className="mono-num uppercase"
            aria-invalid={!!errors.cnpj}
            {...register('cnpj', { onChange: () => lookup.reset() })}
          />
          <Button type="button" variant="outline" disabled={lookup.isPending} onClick={onLookup}>
            {lookup.isPending ? 'Consultando...' : 'Consultar'}
          </Button>
        </div>
        <FieldDescription>Opcional. Aceita o CNPJ numérico e o alfanumérico.</FieldDescription>
        <FieldError errors={[errors.cnpj]} />
      </Field>
      {lookup.isSuccess && lookup.data.municipality && (
        <p role="status" className="caption text-ink-soft">
          Nome e município sugeridos pela consulta. Confira os dados antes de salvar.
        </p>
      )}
      {(lookup.isError || (lookup.isSuccess && !lookup.data.municipality)) && (
        <Alert variant="warning">
          <CircleAlert strokeWidth={1.7} aria-hidden />
          <AlertDescription>
            {lookup.error?.message ??
              'Município não encontrado na lista. Selecione o município e confira o nome antes de salvar.'}
          </AlertDescription>
        </Alert>
      )}
      <Field data-invalid={!!errors.name}>
        <FieldLabel htmlFor="organization-name">Nome</FieldLabel>
        <Input id="organization-name" aria-invalid={!!errors.name} {...register('name')} />
        <FieldError errors={[errors.name]} />
      </Field>
      <Field data-invalid={!!errors.municipality}>
        <FieldLabel htmlFor="organization-municipality">Município</FieldLabel>
        <Controller
          control={control}
          name="municipality"
          render={({ field }) => (
            <MunicipalityPicker
              id="organization-municipality"
              municipalities={municipalities}
              value={field.value}
              onChange={field.onChange}
              invalid={!!errors.municipality}
            />
          )}
        />
        <FieldError errors={[errors.municipality]} />
      </Field>

      <Field data-invalid={!!errors.legacyCode}>
        <FieldLabel htmlFor="organization-legacy">Código no legado</FieldLabel>
        <Input
          id="organization-legacy"
          className="mono-num max-w-[220px]"
          aria-invalid={!!errors.legacyCode}
          {...register('legacyCode')}
        />
        <FieldDescription>
          Opcional. Código do órgão no legado; o robô preenche o campo Cliente.
        </FieldDescription>
        <FieldError errors={[errors.legacyCode]} />
      </Field>
    </FormDialog>
  )
}

function MobileOrganizationFilterPanel({
  filter,
  list,
  onClose,
}: {
  filter: OrganizationsFilter
  list: PagedList
  onClose: () => void
}) {
  const columns = sortableOrganizationColumns
  const [draft, setDraft] = useState<OrganizationFilterValues>(() =>
    cloneOrganizationFilterValues(filter.values),
  )
  const [order, setOrder] = useState<{ column: OrganizationColumnKey; direction: 'asc' | 'desc' }>(
    () => ({
      column: columns.includes(list.column as OrganizationColumnKey)
        ? (list.column as OrganizationColumnKey)
        : 'nome',
      direction: list.direction,
    }),
  )
  const [expanded, setExpanded] = useState<OrganizationColumnKey | null>(null)
  const { data: municipalities = [] } = useOrganizationMunicipalities()
  const activeCount = columns.filter((column) => isOrganizationFilterActive(column, draft)).length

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
                items={columns.map((column) => ({
                  value: column,
                  label: organizationColumnLabels[column],
                }))}
                value={order.column}
                onValueChange={(value) =>
                  value &&
                  setOrder((current) => ({ ...current, column: value as OrganizationColumnKey }))
                }
              >
                <SelectTrigger className="min-w-0 flex-1" aria-label="Ordenar por">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {columns.map((column) => (
                    <SelectItem key={column} value={column}>
                      {organizationColumnLabels[column]}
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
              const summary = isOrganizationFilterActive(column, draft)
                ? organizationFilterTagText(column, draft, municipalities)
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
                        {organizationColumnLabels[column]}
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
                      <OrganizationFilterFields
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
          <Button variant="ghost" onClick={() => setDraft(emptyOrganizationFilterValues())}>
            Limpar filtros
          </Button>
          <Button
            onClick={() => {
              filter.applyValues(
                draft,
                sortParamsFor(defaultOrganizationColumn, 'asc', order.column, order.direction),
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

export default function OrganizationsPage() {
  const { data: user } = useCurrentUser()
  const canEdit = user?.role === 'supervisor' || user?.role === 'admin'
  const filter = useOrganizationsFilter()
  const deferredQuery = useDeferredValue(filter.query)
  const list = usePagedList(organizationColumns, defaultOrganizationColumn, 'asc', {
    pageSize: true,
  })
  const { data, isPending } = useOrganizations(deferredQuery, filter.filter, list.request)
  const organizations = data?.items
  const isMobile = useIsMobile()
  const [panelOpen, setPanelOpen] = useState(false)
  const { data: municipalities = [] } = useOrganizationMunicipalities()
  const [editing, setEditing] = useState<Organization | null>(null)
  const [open, setOpen] = useState(false)
  const [sheetKey, setSheetKey] = useState(0)
  const history = useHistoryTarget()
  const columns = sortableOrganizationColumns
  const activeCount = columns.filter((column) =>
    isOrganizationFilterActive(column, filter.values),
  ).length
  const hasAnyFilter = activeCount > 0 || filter.query.trim() !== ''

  const openSheet = (organization: Organization | null) => {
    setEditing(organization)
    setSheetKey((key) => key + 1)
    setOpen(true)
  }

  return (
    <>
      <Topbar
        breadcrumb="Cadastro"
        title="Órgãos"
        action={
          canEdit && (
            <Button onClick={() => openSheet(null)}>
              <Plus strokeWidth={1.7} aria-hidden />
              Novo órgão
            </Button>
          )
        }
      />
      <PageContent>
        <div className="flex shrink-0 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
            <div className={cn('flex items-center gap-2', isMobile && 'w-full')}>
              <SearchBox
                value={filter.query}
                onChange={filter.setQuery}
                label="Buscar órgãos"
                placeholder="Nome, município ou CNPJ"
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
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              {columns
                .filter((column) => isOrganizationFilterActive(column, filter.values))
                .map((column) => {
                  const value = organizationFilterTagText(column, filter.values, municipalities)
                  if (!value) {
                    return null
                  }
                  return (
                    <ColumnFilterTag
                      key={column}
                      columnKey={column}
                      label={organizationColumnLabels[column]}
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
        <Card className="gap-0 py-0">
          {organizations && organizations.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  {columns.map((column) => {
                    const active = isOrganizationFilterActive(column, filter.values)
                    return (
                      <ColumnFilterMenu
                        key={column}
                        label={organizationColumnLabels[column]}
                        columnKey={column}
                        active={active}
                        sorted={list.column === column}
                        direction={list.direction}
                        canClear={active}
                        initialDraft={() => cloneOrganizationFilterValues(filter.values)}
                        onApply={(draft) => filter.applyColumn(column, draft)}
                        onClear={() => filter.clearFilter(column)}
                        onSort={(direction) => list.setOrder(column, direction)}
                        renderContent={(draft, setDraft) => (
                          <OrganizationFilterFields
                            column={column}
                            values={draft}
                            onChange={setDraft}
                          />
                        )}
                      />
                    )
                  })}
                  <TableHead className="w-0">
                    <span className="sr-only">Ações</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {organizations.map((organization) => (
                  <TableRow key={organization.id}>
                    <TableCell>
                      <p className="body-strong">{organization.name}</p>
                      {organization.legacyCode && (
                        <p className="caption text-ink-soft mono-num">
                          No legado: {organization.legacyCode}
                        </p>
                      )}
                    </TableCell>
                    <TableCell>{organization.municipality.name}</TableCell>
                    <TableCell className="mono-num">
                      {organization.cnpj ? formatCnpj(organization.cnpj) : '—'}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Histórico de ${organization.name}`}
                        onClick={() =>
                          history.open({
                            kind: 'organization',
                            id: organization.id,
                            name: organizationLabel(
                              organization.name,
                              organization.municipality.name,
                            ),
                          })
                        }
                      >
                        Histórico
                      </Button>
                      {canEdit && (
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Editar ${organization.name}`}
                          onClick={() => openSheet(organization)}
                        >
                          Editar
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            !isPending && (
              <Empty>
                <EmptyMedia>
                  <Landmark strokeWidth={1.7} aria-hidden />
                </EmptyMedia>
                <EmptyDescription>
                  {hasAnyFilter ? 'Nenhum órgão encontrado.' : 'Nenhum órgão cadastrado.'}
                </EmptyDescription>
              </Empty>
            )
          )}
          {data && (
            <Pagination
              page={data.page}
              pageSize={list.pageSize ?? data.pageSize}
              total={data.total}
              noun={['órgão', 'órgãos']}
              onPage={list.setPage}
              onPageSize={(size) => list.setPageSize(size)}
            />
          )}
        </Card>
      </PageContent>
      <OrganizationSheet key={sheetKey} organization={editing} open={open} onOpenChange={setOpen} />
      <HistorySheet target={history.target} onClose={history.close} />
      {panelOpen && (
        <MobileOrganizationFilterPanel
          filter={filter}
          list={list}
          onClose={() => setPanelOpen(false)}
        />
      )}
    </>
  )
}
