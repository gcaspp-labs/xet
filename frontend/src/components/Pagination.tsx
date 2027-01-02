import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useId } from 'react'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { compactPageNumbers, pageNumbers } from '@/lib/page-numbers'
import { type PageSize, pageSizes } from '@/lib/paging'
import { cn } from '@/lib/utils'

export function Pagination({
  page,
  pageSize,
  total,
  noun,
  onPage,
  onPageSize,
  label = 'Paginação',
  compact = false,
  disabled = false,
}: {
  page: number
  pageSize: number
  total: number
  noun: [string, string]
  onPage: (page: number) => void
  onPageSize?: (pageSize: PageSize) => void
  label?: string
  compact?: boolean
  disabled?: boolean
}) {
  const pageSizeId = useId()
  if (!onPageSize && total <= pageSize) {
    return null
  }
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const previousDisabled = disabled || page <= 1
  const nextDisabled = disabled || page >= totalPages
  const disabledClass = 'aria-disabled:pointer-events-none aria-disabled:opacity-50'
  const numbers = (list: (number | 'gap')[]) =>
    list.map((p, i) =>
      p === 'gap' ? (
        <span key={`gap-${i}`} className="px-1 text-ink-faint" aria-hidden>
          …
        </span>
      ) : (
        <Button
          key={p}
          variant={p === page ? 'default' : 'ghost'}
          size="sm"
          aria-label={`Página ${p}`}
          aria-current={p === page ? 'page' : undefined}
          className={cn('mono-num min-w-8', disabledClass)}
          disabled={disabled}
          focusableWhenDisabled={disabled}
          onClick={() => !disabled && onPage(p)}
        >
          {p}
        </Button>
      ),
    )
  return (
    <div
      className={cn(
        'flex shrink-0 flex-col gap-1.5 border-t border-line px-4 py-1.5',
        !compact && 'md:flex-row md:flex-wrap md:items-center md:justify-between md:gap-3 md:py-3',
      )}
    >
      <div className="flex flex-wrap items-center gap-4">
        <p className="caption text-ink-soft">
          Página <span className="mono-num">{page}</span> de{' '}
          <span className="mono-num">{totalPages}</span> · <span className="mono-num">{total}</span>{' '}
          {total === 1 ? noun[0] : noun[1]}
        </p>
        {onPageSize && (
          <div className="flex items-center gap-1.5">
            <label htmlFor={pageSizeId} className="caption text-ink-soft">
              Por página
            </label>
            <Select
              items={pageSizes.map((size) => ({ value: String(size), label: String(size) }))}
              value={String(pageSize)}
              disabled={disabled}
              onValueChange={(value) => !disabled && value && onPageSize(Number(value) as PageSize)}
            >
              <SelectTrigger
                id={pageSizeId}
                size="sm"
                aria-label="Por página"
                className="w-[calc(68px*var(--text-scale))]"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {pageSizes.map((size) => (
                  <SelectItem key={size} value={String(size)}>
                    {size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>
      <nav
        aria-label={label}
        className={cn('flex items-center gap-1 self-center', !compact && 'md:self-auto')}
      >
        <Button
          variant="outline"
          size="sm"
          className={disabledClass}
          disabled={previousDisabled}
          focusableWhenDisabled={previousDisabled}
          aria-label="Anterior"
          onClick={() => !previousDisabled && onPage(page - 1)}
        >
          <ChevronLeft strokeWidth={1.7} aria-hidden />
          {!compact && <span className="hidden md:inline">Anterior</span>}
        </Button>
        {!compact && (
          <span className="hidden items-center gap-1 md:flex">
            {numbers(pageNumbers(page, totalPages))}
          </span>
        )}
        <span className={cn('flex items-center gap-1', !compact && 'md:hidden')}>
          {numbers(compactPageNumbers(page, totalPages))}
        </span>
        <Button
          variant="outline"
          size="sm"
          className={disabledClass}
          disabled={nextDisabled}
          focusableWhenDisabled={nextDisabled}
          aria-label="Próxima"
          onClick={() => !nextDisabled && onPage(page + 1)}
        >
          {!compact && <span className="hidden md:inline">Próxima</span>}
          <ChevronRight strokeWidth={1.7} aria-hidden />
        </Button>
      </nav>
    </div>
  )
}
