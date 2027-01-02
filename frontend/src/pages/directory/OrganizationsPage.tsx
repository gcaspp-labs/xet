import { zodResolver } from '@hookform/resolvers/zod'
import { CircleAlert, Landmark, Plus } from 'lucide-react'
import { useDeferredValue, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { ColumnFilterMenu } from '@/components/ColumnFilter'
import {
  type ColumnFilterConfig,
  ColumnFilterToolbar,
  MobileColumnFilterPanel,
} from '@/components/ColumnFilterControls'
import { FormDialog } from '@/components/FormDialog'
import { TableEmptyRow } from '@/components/TableEmptyRow'
import { MunicipalityPicker } from '@/components/MunicipalityPicker'
import { OrganizationFilterFields } from '@/components/OrganizationFilterFields'
import { Pagination } from '@/components/Pagination'
import { HistorySheet, useHistoryTarget } from '@/components/TicketHistory'
import { PageContent, Topbar } from '@/components/Topbar'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyMedia } from '@/components/ui/empty'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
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
  type OrganizationFilterLookups,
  type OrganizationFilterValues,
  sortableOrganizationColumns,
  useLookupCnpj,
  useMunicipalities,
  useOrganizationFilterLookups,
  useOrganizations,
  useOrganizationsFilter,
  useSaveOrganization,
} from '@/lib/directory'
import { formatCnpj, isValidCnpj, normalizeCnpj, organizationLabel } from '@/lib/format'
import { usePagedList } from '@/lib/paging'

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

export default function OrganizationsPage() {
  const { data: user } = useCurrentUser()
  const canEdit = user?.role === 'supervisor' || user?.role === 'admin'
  const filter = useOrganizationsFilter()
  const deferredQuery = useDeferredValue(filter.query)
  const list = usePagedList(organizationColumns, defaultOrganizationColumn, 'asc', {
    pageSize: true,
  })
  const { data, isPending, isPlaceholderData, isError } = useOrganizations(
    deferredQuery,
    filter.values,
    list.request,
  )
  const organizations = data?.items
  const isMobile = useIsMobile()
  const [panelOpen, setPanelOpen] = useState(false)
  const [editing, setEditing] = useState<Organization | null>(null)
  const [open, setOpen] = useState(false)
  const [sheetKey, setSheetKey] = useState(0)
  const history = useHistoryTarget()
  const columns = sortableOrganizationColumns
  const hasAnyFilter =
    columns.some((column) => isOrganizationFilterActive(column, filter.values)) ||
    filter.query.trim() !== ''
  const filterConfig: ColumnFilterConfig<
    OrganizationColumnKey,
    OrganizationFilterValues,
    OrganizationFilterLookups
  > = {
    columns,
    sortableColumns: columns,
    labels: organizationColumnLabels,
    isActive: isOrganizationFilterActive,
    tagText: organizationFilterTagText,
    empty: emptyOrganizationFilterValues,
    clone: cloneOrganizationFilterValues,
    defaultSort: { column: defaultOrganizationColumn, direction: 'asc' },
    renderFields: (column, values, onChange) => (
      <OrganizationFilterFields column={column} values={values} onChange={onChange} />
    ),
  }

  const openSheet = (organization: Organization | null) => {
    setEditing(organization)
    setSheetKey((key) => key + 1)
    setOpen(true)
  }

  return (
    <>
      <Topbar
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
        <ColumnFilterToolbar
          controls={{ config: filterConfig, useLookups: useOrganizationFilterLookups }}
          values={filter.values}
          query={filter.query}
          onQueryChange={filter.setQuery}
          searchLabel="Buscar órgãos"
          searchPlaceholder="Nome, município ou CNPJ"
          isMobile={isMobile}
          onOpenPanel={() => setPanelOpen(true)}
          onClearFilter={filter.clearFilter}
          onClearAll={filter.clearAll}
        />
        <Card className="gap-0 py-0">
          {organizations && (organizations.length > 0 || hasAnyFilter) ? (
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
                {organizations.length > 0 ? (
                  organizations.map((organization) => (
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
                  ))
                ) : (
                  <TableEmptyRow colSpan={columns.length + 1}>
                    Nenhum órgão encontrado.
                  </TableEmptyRow>
                )}
              </TableBody>
            </Table>
          ) : (
            !isPending && (
              <Empty>
                <EmptyMedia>
                  <Landmark strokeWidth={1.7} aria-hidden />
                </EmptyMedia>
                <EmptyDescription>Nenhum órgão cadastrado.</EmptyDescription>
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
              disabled={isPlaceholderData || isError}
            />
          )}
        </Card>
      </PageContent>
      <OrganizationSheet key={sheetKey} organization={editing} open={open} onOpenChange={setOpen} />
      <HistorySheet target={history.target} onClose={history.close} />
      {panelOpen && (
        <MobileColumnFilterPanel
          controls={{ config: filterConfig, useLookups: useOrganizationFilterLookups }}
          values={filter.values}
          list={list}
          onApply={filter.applyValues}
          onClose={() => setPanelOpen(false)}
        />
      )}
    </>
  )
}
