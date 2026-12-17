import { zodResolver } from '@hookform/resolvers/zod'
import { ListChecks, Plus } from 'lucide-react'
import { type ChangeEvent, type FormEvent, useDeferredValue, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { ColumnFilterMenu } from '@/components/ColumnFilter'
import {
  type ColumnFilterConfig,
  ColumnFilterToolbar,
  MobileColumnFilterPanel,
} from '@/components/ColumnFilterControls'
import { ClassificationFilterFields } from '@/components/ClassificationFilterFields'
import { FormDialog } from '@/components/FormDialog'
import { Pagination } from '@/components/Pagination'
import { TableEmptyRow } from '@/components/TableEmptyRow'
import { PageContent, Topbar } from '@/components/Topbar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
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
import {
  type Classification,
  type ClassificationColumnKey,
  classificationColumnLabels,
  classificationColumns,
  type ClassificationFilterLookups,
  type ClassificationFilterValues,
  classificationFilterTagText,
  cloneClassificationFilterValues,
  defaultClassificationColumn,
  emptyClassificationFilterValues,
  isClassificationFilterActive,
  type Sector,
  sortableClassificationColumns,
  useClassificationFilterLookups,
  useClassifications,
  useClassificationsFilter,
  useDeleteClassification,
  useSaveClassification,
  useSectors,
  useSetClassificationActive,
} from '@/lib/admin'
import { useCurrentUser } from '@/lib/auth'
import { usePagedList } from '@/lib/paging'

const baseSchema = z.object({
  sectorId: z.string(),
  name: z.string().trim().min(1, 'Informe o nome da classificação.'),
  legacyClassification: z
    .string()
    .refine(
      (value) => value === '' || value.trim() !== '',
      'O De-para no 4R não pode ficar em branco.',
    ),
})

function schemaFor(creating: boolean, isAdmin: boolean) {
  return baseSchema.superRefine((values, ctx) => {
    if (creating && isAdmin && values.sectorId === '') {
      ctx.addIssue({ code: 'custom', path: ['sectorId'], message: 'Escolha o setor.' })
    }
  })
}

type FormValues = z.infer<typeof baseSchema>

function ClassificationSheet({
  classification,
  sectors,
  isAdmin,
  userSectorId,
  open,
  onOpenChange,
}: {
  classification: Classification | null
  sectors: Sector[]
  isAdmin: boolean
  userSectorId: number | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const save = useSaveClassification()
  const creating = classification === null
  const [legacyEdited, setLegacyEdited] = useState(false)
  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schemaFor(creating, isAdmin)),
    defaultValues: {
      sectorId: classification?.sectorId.toString() ?? '',
      name: classification?.name ?? '',
      legacyClassification: classification?.legacyClassification ?? '',
    },
  })
  const sectorItems = sectors.map((sector) => ({
    value: sector.id.toString(),
    label: sector.name,
  }))

  const onSubmit = handleSubmit((values) => {
    if (save.isPending) {
      return
    }
    save.mutate(
      {
        id: classification?.id,
        sectorId: classification
          ? undefined
          : isAdmin
            ? Number(values.sectorId)
            : (userSectorId ?? undefined),
        name: values.name,
        legacyClassification: values.legacyClassification,
      },
      {
        onSuccess: () => {
          toast.success('Classificação salva')
          onOpenChange(false)
        },
      },
    )
  })

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={classification ? 'Editar classificação' : 'Nova classificação'}
      submitLabel={classification ? 'Salvar' : 'Cadastrar classificação'}
      pending={save.isPending}
      error={save.error?.message}
      onSubmit={onSubmit}
    >
      {creating && isAdmin && (
        <Field data-invalid={!!errors.sectorId}>
          <FieldLabel htmlFor="classification-sector">Setor</FieldLabel>
          <Controller
            name="sectorId"
            control={control}
            render={({ field }) => (
              <Select
                items={sectorItems}
                value={field.value || null}
                onValueChange={(value) => field.onChange(value ?? '')}
              >
                <SelectTrigger id="classification-sector" aria-invalid={!!errors.sectorId}>
                  <SelectValue placeholder="Escolha o setor" />
                </SelectTrigger>
                <SelectContent>
                  {sectorItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          <FieldError errors={[errors.sectorId]} />
        </Field>
      )}
      <Field data-invalid={!!errors.name}>
        <FieldLabel htmlFor="classification-name">Nome</FieldLabel>
        <Input
          id="classification-name"
          aria-invalid={!!errors.name}
          {...register('name', {
            onChange: (event: ChangeEvent<HTMLInputElement>) => {
              if (creating && !legacyEdited) {
                setValue('legacyClassification', event.target.value)
              }
            },
          })}
        />
        <FieldError errors={[errors.name]} />
      </Field>
      <Field data-invalid={!!errors.legacyClassification}>
        <FieldLabel htmlFor="classification-legacy">De-para no 4R</FieldLabel>
        <Input
          id="classification-legacy"
          aria-invalid={!!errors.legacyClassification}
          {...register('legacyClassification', {
            onChange: () => setLegacyEdited(true),
          })}
        />
        <FieldDescription>
          Opcional. Classificação correspondente no 4R; o robô usa este texto no lançamento.
        </FieldDescription>
        <FieldError errors={[errors.legacyClassification]} />
      </Field>
    </FormDialog>
  )
}

function DeleteClassificationSheet({
  classification,
  open,
  onOpenChange,
}: {
  classification: Classification
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const remove = useDeleteClassification()

  const changeOpen = (next: boolean) => {
    if (!next) {
      remove.reset()
    }
    onOpenChange(next)
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (remove.isPending) {
      return
    }
    remove.mutate(classification.id, {
      onSuccess: () => {
        toast.success('Classificação apagada')
        changeOpen(false)
      },
    })
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={changeOpen}
      title="Apagar classificação"
      description={`A classificação "${classification.name}" sai da lista do setor. A exclusão não pode ser desfeita.`}
      submitLabel="Apagar classificação"
      pending={remove.isPending}
      error={remove.error?.message}
      onSubmit={submit}
    >
      {null}
    </FormDialog>
  )
}

export default function ClassificationsPage() {
  const { data: user } = useCurrentUser()
  const isAdmin = user?.role === 'admin'
  const { data: sectors = [] } = useSectors()
  const filter = useClassificationsFilter()
  const deferredQuery = useDeferredValue(filter.query)
  const list = usePagedList(classificationColumns, defaultClassificationColumn, 'asc', {
    pageSize: true,
  })
  const queryValues = isAdmin ? filter.values : { ...filter.values, sectors: [] }
  const { data, isPending } = useClassifications(
    { query: deferredQuery, ...queryValues },
    list.request,
  )
  const classifications = data?.items ?? []
  const isMobile = useIsMobile()
  const [panelOpen, setPanelOpen] = useState(false)
  const columns = isAdmin
    ? sortableClassificationColumns
    : sortableClassificationColumns.filter((column) => column !== 'setor')
  const hasAnyFilter =
    columns.some((column) => isClassificationFilterActive(column, filter.values)) ||
    filter.query.trim() !== ''
  const filterConfig: ColumnFilterConfig<
    ClassificationColumnKey,
    ClassificationFilterValues,
    ClassificationFilterLookups
  > = {
    columns,
    sortableColumns: columns,
    labels: classificationColumnLabels,
    isActive: isClassificationFilterActive,
    tagText: classificationFilterTagText,
    empty: emptyClassificationFilterValues,
    clone: cloneClassificationFilterValues,
    defaultSort: { column: defaultClassificationColumn, direction: 'asc' },
    renderFields: (column, values, onChange) => (
      <ClassificationFilterFields column={column} values={values} onChange={onChange} />
    ),
  }
  const [editing, setEditing] = useState<Classification | null>(null)
  const [open, setOpen] = useState(false)
  const [deleting, setDeleting] = useState<Classification | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [sheetKey, setSheetKey] = useState(0)
  const setActive = useSetClassificationActive()
  const canAdd = user?.role === 'supervisor' || (user?.role === 'admin' && sectors.length > 0)

  const openSheet = (classification: Classification | null) => {
    setEditing(classification)
    setSheetKey((key) => key + 1)
    setOpen(true)
  }

  const openDelete = (classification: Classification) => {
    setDeleting(classification)
    setDeleteOpen(true)
  }

  const toggleActive = (classification: Classification) => {
    setActive.mutate(
      { id: classification.id, active: !classification.active },
      {
        onSuccess: () =>
          toast.success(
            classification.active ? 'Classificação desativada' : 'Classificação reativada',
          ),
        onError: (error) => toast.error(error.message),
      },
    )
  }

  const actionButtons = (classification: Classification) => (
    <div className="flex flex-wrap justify-end gap-1 sm:flex-nowrap">
      <Button
        variant="ghost"
        size="sm"
        aria-label={`Editar ${classification.name}`}
        onClick={() => openSheet(classification)}
      >
        Editar
      </Button>
      <Button
        variant="ghost"
        size="sm"
        disabled={setActive.isPending}
        aria-label={`${classification.active ? 'Desativar' : 'Reativar'} ${classification.name}`}
        onClick={() => toggleActive(classification)}
      >
        {classification.active ? 'Desativar' : 'Reativar'}
      </Button>
      <Button
        variant="ghost"
        size="sm"
        aria-label={`Apagar ${classification.name}`}
        onClick={() => openDelete(classification)}
      >
        Apagar
      </Button>
    </div>
  )

  return (
    <>
      <Topbar
        title="Classificações"
        action={
          canAdd && (
            <Button onClick={() => openSheet(null)}>
              <Plus strokeWidth={1.7} aria-hidden />
              Nova classificação
            </Button>
          )
        }
      />
      <PageContent>
        <ColumnFilterToolbar
          controls={{ config: filterConfig, useLookups: useClassificationFilterLookups }}
          values={filter.values}
          query={filter.query}
          onQueryChange={filter.setQuery}
          searchLabel="Buscar classificações"
          searchPlaceholder="Nome ou de-para no 4R"
          isMobile={isMobile}
          onOpenPanel={() => setPanelOpen(true)}
          onClearFilter={filter.clearFilter}
          onClearAll={filter.clearAll}
        />
        <Card className="gap-0 py-0">
          {isMobile ? (
            classifications.length > 0 ? (
              <ul aria-label="Classificações">
                {classifications.map((classification) => (
                  <li
                    key={classification.id}
                    data-classification={classification.name}
                    className="flex flex-col gap-1 border-b border-line-soft px-4 py-3 last:border-0"
                  >
                    <div className="flex items-center gap-2">
                      <p className="body-strong min-w-0 flex-1 [overflow-wrap:anywhere]">
                        {classification.name}
                      </p>
                      <Badge tone={classification.active ? 'success' : 'neutral'}>
                        {classification.active ? 'Ativa' : 'Desativada'}
                      </Badge>
                    </div>
                    <p className="caption text-ink-soft [overflow-wrap:anywhere]">
                      De-para no 4R: {classification.legacyClassification ?? '—'}
                    </p>
                    {isAdmin && (
                      <p className="caption text-ink-soft">Setor: {classification.sectorName}</p>
                    )}
                    {actionButtons(classification)}
                  </li>
                ))}
              </ul>
            ) : !isPending ? (
              <Empty>
                <EmptyMedia>
                  <ListChecks strokeWidth={1.7} aria-hidden />
                </EmptyMedia>
                <EmptyDescription>
                  {hasAnyFilter
                    ? 'Nenhuma classificação encontrada.'
                    : 'Nenhuma classificação cadastrada.'}
                </EmptyDescription>
              </Empty>
            ) : null
          ) : classifications.length > 0 || (hasAnyFilter && !isPending) ? (
            <Table>
              <TableHeader>
                <TableRow>
                  {columns.map((column) => {
                    const active = isClassificationFilterActive(column, filter.values)
                    return (
                      <ColumnFilterMenu
                        key={column}
                        label={classificationColumnLabels[column]}
                        columnKey={column}
                        active={active}
                        sorted={list.column === column}
                        direction={list.direction}
                        canClear={active}
                        initialDraft={() => cloneClassificationFilterValues(filter.values)}
                        onApply={(draft) => filter.applyColumn(column, draft)}
                        onClear={() => filter.clearFilter(column)}
                        onSort={(direction) => list.setOrder(column, direction)}
                        renderContent={(draft, setDraft) => (
                          <ClassificationFilterFields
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
                {classifications.length > 0 ? (
                  classifications.map((classification) => (
                    <TableRow key={classification.id} data-classification={classification.name}>
                      <TableCell className="w-full max-w-0 whitespace-normal [overflow-wrap:anywhere]">
                        <div className="body-strong">{classification.name}</div>
                      </TableCell>
                      <TableCell className="whitespace-normal [overflow-wrap:anywhere]">
                        {classification.legacyClassification ?? (
                          <span className="text-ink-faint">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge tone={classification.active ? 'success' : 'neutral'}>
                          {classification.active ? 'Ativa' : 'Desativada'}
                        </Badge>
                      </TableCell>
                      {isAdmin && (
                        <TableCell className="whitespace-normal">
                          {classification.sectorName}
                        </TableCell>
                      )}
                      <TableCell className="whitespace-normal sm:whitespace-nowrap">
                        {actionButtons(classification)}
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableEmptyRow colSpan={columns.length + 1}>
                    Nenhuma classificação encontrada.
                  </TableEmptyRow>
                )}
              </TableBody>
            </Table>
          ) : (
            !isPending && (
              <Empty>
                <EmptyMedia>
                  <ListChecks strokeWidth={1.7} aria-hidden />
                </EmptyMedia>
                <EmptyDescription>Nenhuma classificação cadastrada.</EmptyDescription>
              </Empty>
            )
          )}
          {data && (
            <Pagination
              page={data.page}
              pageSize={list.pageSize ?? data.pageSize}
              total={data.total}
              noun={['classificação', 'classificações']}
              onPage={list.setPage}
              onPageSize={(size) => list.setPageSize(size)}
            />
          )}
        </Card>
      </PageContent>
      {panelOpen && (
        <MobileColumnFilterPanel
          controls={{ config: filterConfig, useLookups: useClassificationFilterLookups }}
          values={filter.values}
          list={list}
          onApply={filter.applyValues}
          onClose={() => setPanelOpen(false)}
        />
      )}
      <ClassificationSheet
        key={sheetKey}
        classification={editing}
        sectors={sectors}
        isAdmin={isAdmin}
        userSectorId={user?.sectorId ?? null}
        open={open}
        onOpenChange={setOpen}
      />
      {deleting && (
        <DeleteClassificationSheet
          key={deleting.id}
          classification={deleting}
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
        />
      )}
    </>
  )
}
