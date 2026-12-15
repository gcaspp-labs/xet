import { ArrowDown, ArrowUp, ChevronDown, ListFilter, X } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { ColumnFilterTag, filterTagSkeletonClass } from '@/components/ColumnFilter'
import { SearchBox } from '@/components/SearchBox'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { type PagedList, sortParamsFor, type SortDirection } from '@/lib/paging'
import { cn } from '@/lib/utils'

export type ColumnFilterLookupsHook<Values, Lookups> = (values: Values) => Lookups

export type ColumnFilterConfig<Column extends string, Values, Lookups> = {
  columns: readonly Column[]
  sortableColumns: readonly Column[]
  labels: Record<Column, string>
  isActive: (column: Column, values: Values) => boolean
  tagText: (column: Column, values: Values, lookups: Lookups) => string | null
  empty: () => Values
  clone: (values: Values) => Values
  defaultSort?: { column: Column; direction: SortDirection }
  renderFields: (column: Column, values: Values, onChange: (values: Values) => void) => ReactNode
}

export type ColumnFilterControls<Column extends string, Values, Lookups> = {
  config: ColumnFilterConfig<Column, Values, Lookups>
  useLookups: ColumnFilterLookupsHook<Values, Lookups>
}

type ColumnFilterToolbarProps<Column extends string, Values, Lookups> = {
  controls: ColumnFilterControls<Column, Values, Lookups>
  values: Values
  query?: string
  isMobile: boolean
  onOpenPanel: () => void
  onClearFilter: (column: Column) => void
  onClearAll: () => void
  searchAutoFocus?: boolean
  searchClearable?: boolean
  stackedTags?: boolean
  action?: ReactNode
} & (
  | {
      onQueryChange?: undefined
      searchLabel?: undefined
      searchPlaceholder?: undefined
    }
  | {
      onQueryChange: (value: string) => void
      searchLabel: string
      searchPlaceholder: string
    }
)

export function ColumnFilterToolbar<Column extends string, Values, Lookups>(
  props: ColumnFilterToolbarProps<Column, Values, Lookups>,
) {
  const {
    controls,
    values,
    query = '',
    isMobile,
    onOpenPanel,
    onClearFilter,
    onClearAll,
    searchAutoFocus = false,
    searchClearable = false,
    stackedTags = false,
    action,
  } = props
  const { config, useLookups } = controls
  const { columns, labels, isActive, tagText } = config
  const lookups = useLookups(values)
  const activeCount = columns.filter((column) => isActive(column, values)).length
  const hasAnyFilter = activeCount > 0 || query.trim() !== ''
  const search =
    props.onQueryChange !== undefined
      ? {
          onChange: props.onQueryChange,
          label: props.searchLabel,
          placeholder: props.searchPlaceholder,
        }
      : undefined
  const tags = (
    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
      {columns
        .filter((column) => isActive(column, values))
        .map((column) => {
          const value = tagText(column, values, lookups)
          if (value === '') {
            return null
          }
          return (
            <ColumnFilterTag
              key={column}
              columnKey={column}
              label={labels[column]}
              value={value}
              onRemove={() => onClearFilter(column)}
            />
          )
        })}
      {hasAnyFilter && (
        <Button variant="ghost" size="sm" onClick={onClearAll}>
          <X strokeWidth={1.7} aria-hidden />
          Limpar filtros
        </Button>
      )}
    </div>
  )

  return (
    <div className="flex shrink-0 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
        {(search || isMobile) && (
          <div className={cn('flex items-center gap-2', isMobile ? 'w-full' : 'min-w-0 flex-1')}>
            {search && (
              <SearchBox
                value={query}
                onChange={search.onChange}
                label={search.label}
                placeholder={search.placeholder}
                autoFocus={searchAutoFocus}
                onClear={searchClearable && query !== '' ? () => search.onChange('') : undefined}
                className={cn(isMobile && 'min-w-0 max-w-none flex-1')}
              />
            )}
            {isMobile && (
              <Button
                variant="outline"
                onClick={onOpenPanel}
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
                    className="mono-num flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-2xs leading-none font-medium text-primary-foreground"
                  >
                    {activeCount}
                  </span>
                )}
              </Button>
            )}
          </div>
        )}
        {action && (
          <div className={cn('flex shrink-0 items-center gap-2', !isMobile && 'ml-auto')}>
            {action}
          </div>
        )}
        {!stackedTags && tags}
      </div>
      {stackedTags && tags}
    </div>
  )
}

export function MobileColumnFilterPanel<Column extends string, Values, Lookups>({
  controls,
  values,
  list,
  onApply,
  onClose,
}: {
  controls: ColumnFilterControls<Column, Values, Lookups>
  values: Values
  list?: Pick<PagedList, 'column' | 'direction'>
  onApply: (values: Values, sort: Record<string, string | null>) => void
  onClose: () => void
}) {
  const { config, useLookups } = controls
  const {
    columns,
    sortableColumns,
    labels,
    isActive,
    tagText,
    clone,
    empty,
    defaultSort,
    renderFields,
  } = config
  const [draft, setDraft] = useState<Values>(() => clone(values))
  const canSort = sortableColumns.length > 0 && defaultSort !== undefined
  const [order, setOrder] = useState<{ column: Column | null; direction: SortDirection }>(() => ({
    column: canSort
      ? list !== undefined && sortableColumns.includes(list.column as Column)
        ? (list.column as Column)
        : (defaultSort?.column ?? null)
      : null,
    direction: list?.direction ?? 'asc',
  }))
  const [expanded, setExpanded] = useState<Column | null>(null)
  const lookups = useLookups(draft)
  const activeCount = columns.filter((column) => isActive(column, draft)).length

  const apply = () => {
    onApply(
      draft,
      canSort && defaultSort && order.column
        ? sortParamsFor(defaultSort.column, defaultSort.direction, order.column, order.direction)
        : {},
    )
    onClose()
  }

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
          {canSort && order.column !== null && (
            <div className="flex flex-col gap-2 pb-3">
              <p className="overline text-ink-faint">Ordenar por</p>
              <div className="flex gap-2">
                <Select
                  items={sortableColumns.map((column) => ({
                    value: column,
                    label: labels[column],
                  }))}
                  value={order.column}
                  onValueChange={(value) =>
                    value && setOrder((current) => ({ ...current, column: value as Column }))
                  }
                >
                  <SelectTrigger className="min-w-0 flex-1" aria-label="Ordenar por">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {sortableColumns.map((column) => (
                      <SelectItem key={column} value={column}>
                        {labels[column]}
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
          )}
          <div className="flex flex-col">
            {columns.map((column) => {
              const open = expanded === column
              const active = isActive(column, draft)
              const summary = active ? tagText(column, draft, lookups) : ''
              const loading = summary === null
              const hasSummary = summary !== ''
              return (
                <div key={column} className="border-t border-line-soft">
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setExpanded(open ? null : column)}
                    className="flex w-full items-center gap-2 py-2.5 text-left outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                  >
                    <span className="body-sm min-w-0 flex-1">
                      <span className={cn('block', hasSummary ? 'text-ink' : 'text-ink-soft')}>
                        {labels[column]}
                      </span>
                      {loading ? (
                        <span className="caption block">
                          <Skeleton aria-hidden className={filterTagSkeletonClass} />
                        </span>
                      ) : summary ? (
                        <span className="caption block truncate text-accent-strong">{summary}</span>
                      ) : null}
                    </span>
                    {hasSummary && (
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
                      {renderFields(column, draft, (next) => setDraft(next))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setDraft(empty())}>
            Limpar filtros
          </Button>
          <Button onClick={apply}>Aplicar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
