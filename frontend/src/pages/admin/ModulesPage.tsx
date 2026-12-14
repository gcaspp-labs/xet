import { zodResolver } from '@hookform/resolvers/zod'
import { Boxes, Plus } from 'lucide-react'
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
import { ModuleFilterFields } from '@/components/ModuleFilterFields'
import { PageContent, Topbar } from '@/components/Topbar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyMedia } from '@/components/ui/empty'
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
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
  cloneModuleFilterValues,
  defaultModuleColumn,
  emptyModuleFilterValues,
  filterAndSortModules,
  isModuleFilterActive,
  type Module,
  ModuleLegacySaveError,
  type ModuleColumnKey,
  moduleColumnLabels,
  moduleColumns,
  type ModuleFilterValues,
  moduleFilterTagText,
  sortableModuleColumns,
  useModules,
  useModulesFilter,
  useSaveModule,
  useSectors,
} from '@/lib/admin'
import { useCurrentUser } from '@/lib/auth'
import { usePagedList } from '@/lib/paging'

const schema = z.object({
  name: z.string().trim().min(1, 'Informe o nome do módulo.'),
  active: z.boolean(),
  legacySystem: z
    .string()
    .refine(
      (value) => value === '' || value.trim() !== '',
      'O Sistema no legado não pode ficar em branco.',
    ),
  legacySector: z
    .string()
    .refine(
      (value) => value === '' || value.trim() !== '',
      'O Setor no legado do módulo não pode ficar em branco.',
    ),
})

type FormValues = z.infer<typeof schema>

function ModuleSheet({
  sectorId,
  module,
  open,
  onOpenChange,
}: {
  sectorId: number
  module: Module | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const save = useSaveModule(sectorId)
  const [savedModule, setSavedModule] = useState<Module | null>(null)
  const current = module ?? savedModule
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: module?.name ?? '',
      active: module?.active ?? true,
      legacySystem: module?.legacySystem ?? '',
      legacySector: module?.legacySector ?? '',
    },
  })

  const onSubmit = handleSubmit((values) => {
    const legacy = {
      ...(values.legacySystem.trim() !== (current?.legacySystem ?? '')
        ? { legacySystem: values.legacySystem }
        : {}),
      ...(values.legacySector.trim() !== (current?.legacySector ?? '')
        ? { legacySector: values.legacySector }
        : {}),
    }
    save.mutate(
      {
        id: current?.id,
        name: values.name,
        active: values.active,
        ...legacy,
      },
      {
        onSuccess: () => {
          toast.success('Módulo salvo')
          onOpenChange(false)
        },
        onError: (error) => {
          if (error instanceof ModuleLegacySaveError) {
            setSavedModule(error.module)
          }
        },
      },
    )
  })

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={current ? 'Editar módulo' : 'Novo módulo'}
      submitLabel={current ? 'Salvar' : 'Cadastrar módulo'}
      pending={save.isPending}
      error={save.error?.message}
      onSubmit={onSubmit}
    >
      <Field data-invalid={!!errors.name}>
        <FieldLabel htmlFor="module-name">Nome</FieldLabel>
        <Input id="module-name" aria-invalid={!!errors.name} {...register('name')} />
        <FieldError errors={[errors.name]} />
      </Field>

      <Field data-invalid={!!errors.legacySystem}>
        <FieldLabel htmlFor="module-legacy">Sistema no legado</FieldLabel>
        <Input
          id="module-legacy"
          className="max-w-[260px]"
          aria-invalid={!!errors.legacySystem}
          {...register('legacySystem')}
        />
        <FieldDescription>
          Opcional. Item da lista Sistema do legado; o robô preenche o campo Sistema.
        </FieldDescription>
        <FieldError errors={[errors.legacySystem]} />
      </Field>
      <Field data-invalid={!!errors.legacySector}>
        <FieldLabel htmlFor="module-legacy-sector">Setor no legado</FieldLabel>
        <Input
          id="module-legacy-sector"
          className="max-w-[260px]"
          aria-invalid={!!errors.legacySector}
          {...register('legacySector')}
        />
        <FieldDescription>
          Opcional. Setor do módulo no legado; tem prioridade sobre o setor do chamado.
        </FieldDescription>
        <FieldError errors={[errors.legacySector]} />
      </Field>
      {current && (
        <Field orientation="horizontal">
          <Controller
            control={control}
            name="active"
            render={({ field }) => (
              <Switch id="module-active" checked={field.value} onCheckedChange={field.onChange} />
            )}
          />
          <FieldContent>
            <FieldLabel htmlFor="module-active">Ativo</FieldLabel>
            <FieldDescription>
              Módulos inativos não aparecem em novos encerramentos; os antigos continuam com eles.
            </FieldDescription>
          </FieldContent>
        </Field>
      )}
    </FormDialog>
  )
}

function ModuleLegacyLine({ module }: { module: Module }) {
  const parts = [
    module.legacySystem ? `Sistema ${module.legacySystem}` : null,
    module.legacySector ? `Setor ${module.legacySector}` : null,
  ].filter((part) => part !== null)
  if (parts.length === 0) {
    return null
  }
  return <p className="caption text-ink-soft">No legado: {parts.join(' · ')}</p>
}

export default function ModulesPage() {
  const { data: user } = useCurrentUser()
  const { data: sectors = [] } = useSectors()
  const [chosen, setChosen] = useState<number | null>(null)
  const sectorId = user?.sectorId ?? chosen ?? sectors[0]?.id
  const sector = sectors.find((s) => s.id === sectorId)
  const filter = useModulesFilter()
  const deferredQuery = useDeferredValue(filter.query)
  const list = usePagedList(moduleColumns, defaultModuleColumn, 'asc')
  const { data: modules, isPending } = useModules(sectorId)
  const visible = modules
    ? filterAndSortModules(modules, deferredQuery, filter.values, list.request.sort, list.direction)
    : undefined
  const isMobile = useIsMobile()
  const [panelOpen, setPanelOpen] = useState(false)
  const [editing, setEditing] = useState<Module | null>(null)
  const [open, setOpen] = useState(false)
  const [sheetKey, setSheetKey] = useState(0)
  const sectorItems = sectors.map((s) => ({ value: s.id.toString(), label: s.name }))
  const columns = sortableModuleColumns
  const hasAnyFilter =
    columns.some((column) => isModuleFilterActive(column, filter.values)) ||
    filter.query.trim() !== ''
  const filterConfig: ColumnFilterConfig<ModuleColumnKey, ModuleFilterValues, undefined> = {
    columns,
    sortableColumns: columns,
    labels: moduleColumnLabels,
    isActive: isModuleFilterActive,
    tagText: (column, values) => moduleFilterTagText(column, values),
    useLookups: () => undefined,
    empty: emptyModuleFilterValues,
    clone: cloneModuleFilterValues,
    defaultSort: { column: defaultModuleColumn, direction: 'asc' },
    renderFields: (column, values, onChange) => (
      <ModuleFilterFields column={column} values={values} onChange={onChange} />
    ),
  }

  const openSheet = (module: Module | null) => {
    setEditing(module)
    setSheetKey((key) => key + 1)
    setOpen(true)
  }

  return (
    <>
      <Topbar
        breadcrumb={sector ? `Cadastro · ${sector.name}` : 'Cadastro'}
        title="Módulos"
        action={
          sectorId !== undefined && (
            <Button onClick={() => openSheet(null)}>
              <Plus strokeWidth={1.7} aria-hidden />
              Novo módulo
            </Button>
          )
        }
      />
      <PageContent>
        {user?.role === 'admin' && sectors.length > 0 && (
          <Field className="max-w-[260px]">
            <FieldLabel htmlFor="modules-sector">Setor</FieldLabel>
            <Select
              items={sectorItems}
              value={sectorId?.toString() ?? null}
              onValueChange={(value) => value && setChosen(Number(value))}
            >
              <SelectTrigger id="modules-sector">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {sectorItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        )}
        {sectorId !== undefined && (
          <ColumnFilterToolbar
            config={filterConfig}
            values={filter.values}
            query={filter.query}
            onQueryChange={filter.setQuery}
            searchLabel="Buscar módulos"
            searchPlaceholder="Nome do módulo"
            isMobile={isMobile}
            onOpenPanel={() => setPanelOpen(true)}
            onClearFilter={filter.clearFilter}
            onClearAll={filter.clearAll}
          />
        )}
        <Card className="gap-0 py-0">
          {modules && modules.length > 0 ? (
            <>
              <Table className="table-fixed">
                <TableHeader>
                  <TableRow>
                    {columns.map((column) => {
                      const active = isModuleFilterActive(column, filter.values)
                      return (
                        <ColumnFilterMenu
                          key={column}
                          label={moduleColumnLabels[column]}
                          columnKey={column}
                          active={active}
                          sorted={list.column === column}
                          direction={list.direction}
                          canClear={active}
                          className={column === 'situacao' ? 'w-28' : undefined}
                          initialDraft={() => cloneModuleFilterValues(filter.values)}
                          onApply={(draft) => filter.applyColumn(column, draft)}
                          onClear={() => filter.clearFilter(column)}
                          onSort={(direction) => list.setOrder(column, direction)}
                          renderContent={(draft, setDraft) => (
                            <ModuleFilterFields
                              column={column}
                              values={draft}
                              onChange={setDraft}
                            />
                          )}
                        />
                      )
                    })}
                    <TableHead className="w-20">
                      <span className="sr-only">Ações</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                {visible && visible.length > 0 && (
                  <TableBody>
                    {visible.map((module) => (
                      <TableRow key={module.id}>
                        <TableCell className="whitespace-normal">
                          <p className="body-strong">{module.name}</p>

                          <ModuleLegacyLine module={module} />
                        </TableCell>
                        <TableCell>
                          <Badge tone={module.active ? 'success' : 'neutral'}>
                            {module.active ? 'Ativo' : 'Inativo'}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Editar ${module.name}`}
                            onClick={() => openSheet(module)}
                          >
                            Editar
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                )}
              </Table>
              {visible && visible.length === 0 && (
                <Empty>
                  <EmptyMedia>
                    <Boxes strokeWidth={1.7} aria-hidden />
                  </EmptyMedia>
                  <EmptyDescription>Nenhum módulo encontrado.</EmptyDescription>
                </Empty>
              )}
            </>
          ) : (
            (sectorId === undefined || !isPending) && (
              <Empty>
                <EmptyMedia>
                  <Boxes strokeWidth={1.7} aria-hidden />
                </EmptyMedia>
                <EmptyDescription>
                  {sectorId === undefined
                    ? 'Cadastre um setor para gerenciar módulos.'
                    : hasAnyFilter
                      ? 'Nenhum módulo encontrado.'
                      : 'Nenhum módulo cadastrado.'}
                </EmptyDescription>
              </Empty>
            )
          )}
        </Card>
      </PageContent>
      {sectorId !== undefined && (
        <ModuleSheet
          key={sheetKey}
          sectorId={sectorId}
          module={editing}
          open={open}
          onOpenChange={setOpen}
        />
      )}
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
