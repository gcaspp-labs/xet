import { zodResolver } from '@hookform/resolvers/zod'
import { Building2, Plus } from 'lucide-react'
import { useDeferredValue, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { ColumnFilterMenu } from '@/components/ColumnFilter'
import {
  type ColumnFilterConfig,
  ColumnFilterToolbar,
  MobileColumnFilterPanel,
} from '@/components/ColumnFilterControls'
import { FormDialog } from '@/components/FormDialog'
import { SectorFilterFields } from '@/components/SectorFilterFields'
import { TableEmptyRow } from '@/components/TableEmptyRow'
import { PageContent, Topbar } from '@/components/Topbar'
import { Badge } from '@/components/ui/badge'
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
import {
  cloneSectorFilterValues,
  defaultSectorColumn,
  emptySectorFilterValues,
  filterAndSortSectors,
  isSectorFilterActive,
  type Sector,
  type SectorColumnKey,
  sectorColumnLabels,
  sectorColumns,
  type SectorFilterValues,
  sectorFilterTagText,
  sortableSectorColumns,
  useSaveSector,
  useSaveSectorLegacy,
  useSectors,
  useSectorsFilter,
} from '@/lib/admin'
import { useCurrentUser } from '@/lib/auth'
import { noLookups } from '@/lib/column-filters'
import { connectionLabels, formatPhone } from '@/lib/format'
import { usePagedList } from '@/lib/paging'

const schema = z.object({
  name: z.string().trim().min(1, 'Informe o nome do setor.'),
  email: z
    .string()
    .trim()
    .refine((value) => value === '' || z.email().safeParse(value).success, {
      error: 'Informe um e-mail válido.',
    }),
  legacySector: z.string(),
})

type FormValues = z.input<typeof schema>

function SectorSheet({
  sector,
  canEditAll,
  open,
  onOpenChange,
}: {
  sector: Sector | null
  canEditAll: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const save = useSaveSector()
  const saveLegacy = useSaveSectorLegacy()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: sector?.name ?? '',
      email: sector?.email ?? '',
      legacySector: sector?.legacySector ?? '',
    },
  })

  const onSubmit = handleSubmit((values) => {
    const onSuccess = () => {
      toast.success('Setor salvo')
      onOpenChange(false)
    }
    if (!canEditAll && sector) {
      saveLegacy.mutate({ id: sector.id, legacySector: values.legacySector }, { onSuccess })
      return
    }
    save.mutate({ id: sector?.id, ...values }, { onSuccess })
  })

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={sector ? 'Editar setor' : 'Novo setor'}
      submitLabel={sector ? 'Salvar' : 'Cadastrar setor'}
      pending={canEditAll ? save.isPending : saveLegacy.isPending}
      error={canEditAll ? save.error?.message : saveLegacy.error?.message}
      onSubmit={onSubmit}
    >
      <Field data-invalid={!!errors.name}>
        <FieldLabel htmlFor="sector-name">Nome</FieldLabel>
        <Input
          id="sector-name"
          aria-invalid={!!errors.name}
          disabled={!canEditAll}
          {...register('name')}
        />
        {!canEditAll && (
          <FieldDescription>Só o administrador altera o nome do setor.</FieldDescription>
        )}
        <FieldError errors={[errors.name]} />
      </Field>
      <Field data-invalid={!!errors.email}>
        <FieldLabel htmlFor="sector-email">E-mail</FieldLabel>
        <Input
          id="sector-email"
          type="email"
          aria-invalid={!!errors.email}
          disabled={!canEditAll}
          {...register('email')}
        />
        <FieldDescription>Opcional. E-mail universal do setor.</FieldDescription>
        <FieldError errors={[errors.email]} />
      </Field>

      <Field data-invalid={!!errors.legacySector}>
        <FieldLabel htmlFor="sector-legacy">Setor no legado</FieldLabel>
        <Input
          id="sector-legacy"
          className="max-w-[260px]"
          aria-invalid={!!errors.legacySector}
          {...register('legacySector')}
        />
        <FieldDescription>
          Opcional. Setor correspondente no legado; o robô preenche o campo Setor.
        </FieldDescription>
        <FieldError errors={[errors.legacySector]} />
      </Field>
    </FormDialog>
  )
}

export default function SectorsPage() {
  const { data: user } = useCurrentUser()
  const canEditAll = user?.role === 'admin'
  const filter = useSectorsFilter()
  const deferredQuery = useDeferredValue(filter.query)
  const list = usePagedList(sectorColumns, defaultSectorColumn, 'asc', { paginated: false })
  const { data: sectors, isPending } = useSectors()
  const visible = sectors
    ? filterAndSortSectors(sectors, deferredQuery, filter.values, list.request.sort, list.direction)
    : undefined
  const isMobile = useIsMobile()
  const [panelOpen, setPanelOpen] = useState(false)
  const [editing, setEditing] = useState<Sector | null>(null)
  const [open, setOpen] = useState(false)
  const [sheetKey, setSheetKey] = useState(0)
  const columns = sortableSectorColumns
  const hasAnyFilter =
    columns.some((column) => isSectorFilterActive(column, filter.values)) ||
    filter.query.trim() !== ''
  const filterConfig: ColumnFilterConfig<SectorColumnKey, SectorFilterValues, undefined> = {
    columns,
    sortableColumns: columns,
    labels: sectorColumnLabels,
    isActive: isSectorFilterActive,
    tagText: (column, values) => sectorFilterTagText(column, values),
    empty: emptySectorFilterValues,
    clone: cloneSectorFilterValues,
    defaultSort: { column: defaultSectorColumn, direction: 'asc' },
    renderFields: (column, values, onChange) => (
      <SectorFilterFields column={column} values={values} onChange={onChange} />
    ),
  }

  const openSheet = (sector: Sector | null) => {
    setEditing(sector)
    setSheetKey((key) => key + 1)
    setOpen(true)
  }

  return (
    <>
      <Topbar
        breadcrumb="Cadastro"
        title="Setores"
        action={
          canEditAll && (
            <Button onClick={() => openSheet(null)}>
              <Plus strokeWidth={1.7} aria-hidden />
              Novo setor
            </Button>
          )
        }
      />
      <PageContent>
        <ColumnFilterToolbar
          controls={{ config: filterConfig, useLookups: noLookups }}
          values={filter.values}
          query={filter.query}
          onQueryChange={filter.setQuery}
          searchLabel="Buscar setores"
          searchPlaceholder="Nome, e-mail ou número"
          isMobile={isMobile}
          onOpenPanel={() => setPanelOpen(true)}
          onClearFilter={filter.clearFilter}
          onClearAll={filter.clearAll}
        />
        <Card className="gap-0 py-0">
          {visible && (visible.length > 0 || hasAnyFilter) ? (
            <Table>
              <TableHeader>
                <TableRow>
                  {columns.map((column) => {
                    const active = isSectorFilterActive(column, filter.values)
                    return (
                      <ColumnFilterMenu
                        key={column}
                        label={sectorColumnLabels[column]}
                        columnKey={column}
                        active={active}
                        sorted={list.column === column}
                        direction={list.direction}
                        canClear={active}
                        initialDraft={() => cloneSectorFilterValues(filter.values)}
                        onApply={(draft) => filter.applyColumn(column, draft)}
                        onClear={() => filter.clearFilter(column)}
                        onSort={(direction) => list.setOrder(column, direction)}
                        renderContent={(draft, setDraft) => (
                          <SectorFilterFields column={column} values={draft} onChange={setDraft} />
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
                {visible.length > 0 ? (
                  visible.map((sector) => {
                    const connection = connectionLabels[sector.connectionStatus]
                    return (
                      <TableRow key={sector.id}>
                        <TableCell>
                          <p className="body-strong">{sector.name}</p>
                          {sector.legacySector && (
                            <p className="caption text-ink-soft">
                              No legado: {sector.legacySector}
                            </p>
                          )}
                        </TableCell>
                        <TableCell
                          className={
                            sector.email
                              ? 'min-w-40 whitespace-normal wrap-anywhere'
                              : 'text-muted-foreground'
                          }
                        >
                          {sector.email ?? '—'}
                        </TableCell>
                        <TableCell className={sector.phone ? 'mono-num' : 'text-muted-foreground'}>
                          {sector.phone ? formatPhone(sector.phone) : 'Não conectado'}
                        </TableCell>
                        <TableCell>
                          <Badge tone={connection.tone}>{connection.label}</Badge>
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Editar ${sector.name}`}
                            onClick={() => openSheet(sector)}
                          >
                            Editar
                          </Button>
                        </TableCell>
                      </TableRow>
                    )
                  })
                ) : (
                  <TableEmptyRow colSpan={columns.length + 1}>
                    Nenhum setor encontrado.
                  </TableEmptyRow>
                )}
              </TableBody>
            </Table>
          ) : (
            !isPending && (
              <Empty>
                <EmptyMedia>
                  <Building2 strokeWidth={1.7} aria-hidden />
                </EmptyMedia>
                <EmptyDescription>Nenhum setor cadastrado.</EmptyDescription>
              </Empty>
            )
          )}
        </Card>
      </PageContent>
      <SectorSheet
        key={sheetKey}
        sector={editing}
        canEditAll={canEditAll}
        open={open}
        onOpenChange={setOpen}
      />
      {panelOpen && (
        <MobileColumnFilterPanel
          controls={{ config: filterConfig, useLookups: noLookups }}
          values={filter.values}
          list={list}
          onApply={filter.applyValues}
          onClose={() => setPanelOpen(false)}
        />
      )}
    </>
  )
}
