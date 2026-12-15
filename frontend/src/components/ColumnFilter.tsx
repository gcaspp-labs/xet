import { ArrowDown, ArrowUp, Funnel, Search, X } from 'lucide-react'
import { type ReactNode, type UIEventHandler, useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/components/ui/popover'
import { Skeleton } from '@/components/ui/skeleton'
import { TableHead } from '@/components/ui/table'
import type { SortDirection } from '@/lib/paging'
import { cn } from '@/lib/utils'

export type FilterOption = { value: string; label: string }

export type PeriodFilterValue = {
  choice: 'all' | 'today' | '7d' | '30d' | 'custom'
  from: string
  to: string
}

export function ColumnFilterMenu<Draft>({
  label,
  columnKey,
  active,
  sorted = false,
  direction = 'asc',
  sortable = true,
  align = 'start',
  className,
  canClear = false,
  initialDraft,
  onApply,
  onClear,
  onSort,
  renderContent,
}: {
  label: string
  columnKey?: string
  active: boolean
  sorted?: boolean
  direction?: SortDirection
  sortable?: boolean
  align?: 'start' | 'center' | 'end'
  className?: string
  canClear?: boolean
  initialDraft?: () => Draft
  onApply?: (draft: Draft) => void
  onClear?: () => void
  onSort?: (direction: SortDirection) => void
  renderContent?: (draft: Draft, setDraft: (draft: Draft) => void) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<Draft>(() => initialDraft?.() as Draft)
  const DirectionIcon = direction === 'asc' ? ArrowUp : ArrowDown
  const filterable = renderContent !== undefined

  const handleOpen = (next: boolean) => {
    setOpen(next)
    if (next && initialDraft) {
      setDraft(initialDraft())
    }
  }

  const apply = () => {
    onApply?.(draft)
    setOpen(false)
  }

  const clear = () => {
    onClear?.()
    setOpen(false)
  }

  const trigger = (
    <button
      type="button"
      data-column={columnKey}
      data-filtered={active ? 'true' : 'false'}
      className={cn(
        'table-head -ml-2 inline-flex items-center gap-1 rounded-(--radius-7) px-2 py-1 outline-none transition-colors',
        active ? 'bg-accent-soft text-accent-strong' : 'text-ink-soft hover:bg-muted',
      )}
    >
      {label}
      {sortable && sorted && (
        <DirectionIcon strokeWidth={1.7} aria-hidden className="size-[13px] text-accent-strong" />
      )}
      {filterable && (
        <Funnel
          strokeWidth={1.7}
          aria-hidden
          className={cn('size-[13px]', active ? 'text-accent-strong' : 'text-ink-faint')}
        />
      )}
    </button>
  )

  return (
    <TableHead
      className={className}
      aria-sort={
        sortable
          ? sorted
            ? direction === 'asc'
              ? 'ascending'
              : 'descending'
            : 'none'
          : undefined
      }
    >
      <Popover open={open} onOpenChange={handleOpen}>
        <PopoverTrigger render={trigger} />
        {open && (
          <PopoverContent align={align} className="w-[calc(300px*var(--text-scale))] gap-0 p-0">
            <div className="shrink-0 border-b border-line-soft px-4 pt-3 pb-2">
              <PopoverTitle>{label}</PopoverTitle>
            </div>
            {filterable && (
              <div
                className="min-h-0 flex-1 overflow-y-auto px-4 py-3"
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' || event.defaultPrevented) {
                    return
                  }
                  const target = event.target as HTMLElement
                  if (
                    target.closest('input[type="date"], button, [role="checkbox"], [role="radio"]')
                  ) {
                    return
                  }
                  event.preventDefault()
                  apply()
                }}
              >
                {renderContent(draft, setDraft)}
              </div>
            )}
            {sortable && (
              <div className="shrink-0 border-t border-line-soft px-4 py-2">
                <SortOptions
                  sorted={sorted}
                  direction={direction}
                  onSort={(next) => onSort?.(next)}
                />
              </div>
            )}
            {filterable && (
              <div className="flex shrink-0 items-center justify-between gap-2 border-t border-line-soft px-4 py-2.5">
                <Button variant="ghost" size="sm" disabled={!canClear} onClick={clear}>
                  Limpar
                </Button>
                <Button size="sm" onClick={apply}>
                  Aplicar
                </Button>
              </div>
            )}
          </PopoverContent>
        )}
      </Popover>
    </TableHead>
  )
}

function SortOptions({
  sorted,
  direction,
  onSort,
}: {
  sorted: boolean
  direction: SortDirection
  onSort: (direction: SortDirection) => void
}) {
  return (
    <div className="flex flex-col gap-1">
      <p className="overline mb-1 text-ink-faint">Ordenar</p>
      {(['asc', 'desc'] as const).map((item) => {
        const checked = sorted && direction === item
        const Icon = item === 'asc' ? ArrowUp : ArrowDown
        return (
          <button
            key={item}
            type="button"
            role="radio"
            aria-checked={checked}
            onClick={() => onSort(item)}
            className={cn(
              'flex items-center gap-2 rounded-(--radius-7) px-1.5 py-1.5 text-left outline-none hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring',
              checked ? 'text-ink' : 'text-ink-soft',
            )}
          >
            <span
              aria-hidden
              className={cn(
                'flex size-4 shrink-0 items-center justify-center rounded-full border',
                checked ? 'border-primary' : 'border-input',
              )}
            >
              {checked && <span className="size-2 rounded-full bg-primary" />}
            </span>
            <Icon strokeWidth={1.7} aria-hidden className="size-[14px]" />
            <span className="body-sm">{item === 'asc' ? 'Crescente' : 'Decrescente'}</span>
          </button>
        )
      })}
    </div>
  )
}

export function FilterCheckRow({
  checked,
  disabled,
  onToggle,
  children,
}: {
  checked: boolean
  disabled?: boolean
  onToggle: () => void
  children: ReactNode
}) {
  return (
    <label className="flex w-full cursor-pointer items-center gap-2 rounded-(--radius-7) px-1.5 py-1.5 text-left hover:bg-muted has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-ring has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50">
      <Checkbox checked={checked} disabled={disabled} onCheckedChange={() => onToggle()} />
      <span
        className="body-sm min-w-0 flex-1 truncate"
        title={typeof children === 'string' ? children : undefined}
      >
        {children}
      </span>
    </label>
  )
}

export function TextFilterContent({
  placeholder,
  value,
  onChange,
  autoFocus = false,
}: {
  placeholder: string
  value: string
  onChange: (value: string) => void
  autoFocus?: boolean
}) {
  const id = useId()
  return (
    <div className="flex flex-col gap-2">
      <Field>
        <FieldLabel htmlFor={id}>Contém</FieldLabel>
        <Input
          id={id}
          autoFocus={autoFocus}
          value={value}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
        />
      </Field>
      <p className="caption text-ink-faint">
        Sem diferenciar maiúsculas nem acentos. Enter aplica.
      </p>
    </div>
  )
}

export function PeriodFilterContent({
  value,
  onChange,
}: {
  value: PeriodFilterValue
  onChange: (value: PeriodFilterValue) => void
}) {
  const fromId = useId()
  const toId = useId()
  const choices: { value: PeriodFilterValue['choice']; label: string }[] = [
    { value: 'all', label: 'Todo o período' },
    { value: 'today', label: 'Hoje' },
    { value: '7d', label: '7 dias' },
    { value: '30d', label: '30 dias' },
    { value: 'custom', label: 'Datas' },
  ]
  return (
    <div className="flex flex-col gap-2">
      <div role="radiogroup" aria-label="Período" className="flex flex-col">
        {choices.map((choice) => {
          const checked = value.choice === choice.value
          return (
            <button
              key={choice.value}
              type="button"
              role="radio"
              aria-checked={checked}
              onClick={() => onChange({ ...value, choice: choice.value })}
              className="flex items-center gap-2 rounded-(--radius-7) px-1.5 py-1.5 text-left outline-none hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
            >
              <span
                aria-hidden
                className={cn(
                  'flex size-4 shrink-0 items-center justify-center rounded-full border',
                  checked ? 'border-primary' : 'border-input',
                )}
              >
                {checked && <span className="size-2 rounded-full bg-primary" />}
              </span>
              <span className="body-sm">{choice.label}</span>
            </button>
          )
        })}
      </div>
      {value.choice === 'custom' && (
        <div className="flex gap-2">
          <Field className="flex-1">
            <FieldLabel htmlFor={fromId}>De</FieldLabel>
            <Input
              id={fromId}
              type="date"
              value={value.from}
              onChange={(event) => onChange({ ...value, from: event.target.value })}
            />
          </Field>
          <Field className="flex-1">
            <FieldLabel htmlFor={toId}>Até</FieldLabel>
            <Input
              id={toId}
              type="date"
              value={value.to}
              onChange={(event) => onChange({ ...value, to: event.target.value })}
            />
          </Field>
        </div>
      )}
      <p className="caption text-ink-faint">Horário de Brasília.</p>
    </div>
  )
}

export function ListFilterContent({
  label,
  options,
  selected,
  onToggle,
  search,
  onSearch,
  loading = false,
  locked = false,
  lockedHint,
  emptyLabel = 'Nenhum valor encontrado.',
  hint,
  onScroll,
}: {
  label: string
  options: FilterOption[]
  selected: string[]
  onToggle: (value: string) => void
  search: string
  onSearch: (value: string) => void
  loading?: boolean
  locked?: boolean
  lockedHint?: string
  emptyLabel?: string
  hint?: string
  onScroll?: UIEventHandler<HTMLDivElement>
}) {
  return (
    <div className="flex min-h-0 flex-col gap-2">
      <div className="relative">
        <Search
          strokeWidth={1.7}
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-[11px] size-[15px] -translate-y-1/2 text-ink-faint"
        />
        <Input
          type="search"
          aria-label={`Buscar valor de ${label}`}
          placeholder="Buscar valor"
          value={search}
          disabled={locked}
          onChange={(event) => onSearch(event.target.value)}
          className="pl-[32px] [&::-webkit-search-cancel-button]:appearance-none"
        />
      </div>
      <div className="-mx-1 max-h-72 min-h-0 flex-1 overflow-y-auto px-1" onScroll={onScroll}>
        {locked ? (
          <p className="caption px-1.5 py-2 text-ink-faint">{lockedHint}</p>
        ) : loading && options.length === 0 ? (
          <p className="caption px-1.5 py-2 text-ink-faint">Carregando…</p>
        ) : options.length === 0 ? (
          <p className="caption px-1.5 py-2 text-ink-faint">{emptyLabel}</p>
        ) : (
          options.map((option) => (
            <FilterCheckRow
              key={option.value}
              checked={selected.includes(option.value)}
              onToggle={() => onToggle(option.value)}
            >
              {option.label}
            </FilterCheckRow>
          ))
        )}
      </div>
      {!locked && (
        <p className="caption text-ink-faint">
          {hint ?? 'Marque um ou mais valores. Enter aplica.'}
        </p>
      )}
    </div>
  )
}

export const filterTagSkeletonClass =
  'h-[calc(12px*var(--text-scale)*1.5)] w-16 shrink-0 rounded-(--radius-6)'

export function ColumnFilterTag({
  columnKey,
  label,
  value,
  onRemove,
}: {
  columnKey?: string
  label: string
  value: string | null
  onRemove: () => void
}) {
  return (
    <span
      data-filter-tag={columnKey}
      data-loading={value === null ? 'true' : undefined}
      className="inline-flex max-w-full items-center gap-1 rounded-(--radius-pill) border border-line bg-card py-0.5 pr-1 pl-2 caption"
    >
      <span className="flex min-w-0 items-center">
        <span className="shrink-0 whitespace-pre text-ink-soft">{label}: </span>
        {value === null ? (
          <Skeleton aria-hidden className={filterTagSkeletonClass} />
        ) : (
          <span className="truncate">{value}</span>
        )}
      </span>
      <button
        type="button"
        aria-label={`Remover filtro ${label}`}
        title={`Remover filtro ${label}`}
        onClick={onRemove}
        className="flex size-4 shrink-0 items-center justify-center rounded-full text-ink-faint outline-none hover:bg-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
      >
        <X strokeWidth={1.7} aria-hidden className="size-3" />
      </button>
    </span>
  )
}
