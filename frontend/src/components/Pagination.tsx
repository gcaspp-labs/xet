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
import { type PageSize, pageSizes } from '@/lib/paging'

function pageNumbers(current: number, total: number): (number | 'gap')[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1)
  }
  const pages: (number | 'gap')[] = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  if (start > 2) {
    pages.push('gap')
  }
  for (let p = start; p <= end; p++) {
    pages.push(p)
  }
  if (end < total - 1) {
    pages.push('gap')
  }
  pages.push(total)
  return pages
}

function compactPageNumbers(current: number, total: number): (number | 'gap')[] {
  if (total <= 4) {
    return Array.from({ length: total }, (_, i) => i + 1)
  }
  if (current <= 2) {
    return [1, 2, 'gap', total]
  }
  if (current >= total - 1) {
    return [1, 'gap', total - 1, total]
  }
  return [1, 'gap', current, 'gap', total]
}

export function Pagination({
  page,
  pageSize,
  total,
  noun,
  onPage,
  onPageSize,
  label = 'Paginação',
}: {
  page: number
  pageSize: number
  total: number
  noun: [string, string]
  onPage: (page: number) => void
  onPageSize?: (pageSize: PageSize) => void
  label?: string
}) {
  const pageSizeId = useId()
  if (!onPageSize && total <= pageSize) {
    return null
  }
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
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
          className="mono-num min-w-8"
          onClick={() => onPage(p)}
        >
          {p}
        </Button>
      ),
    )
  return (
    <div className="flex shrink-0 flex-col gap-1.5 border-t border-line px-4 py-1.5 md:flex-row md:flex-wrap md:items-center md:justify-between md:gap-3 md:py-3">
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
              onValueChange={(value) => value && onPageSize(Number(value) as PageSize)}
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
      <nav aria-label={label} className="flex items-center gap-1 self-center md:self-auto">
        <Button
          variant="outline"
          size="sm"
          disabled={page <= 1}
          aria-label="Anterior"
          onClick={() => onPage(page - 1)}
        >
          <ChevronLeft strokeWidth={1.7} aria-hidden />
          <span className="hidden md:inline">Anterior</span>
        </Button>
        <span className="hidden items-center gap-1 md:flex">
          {numbers(pageNumbers(page, totalPages))}
        </span>
        <span className="flex items-center gap-1 md:hidden">
          {numbers(compactPageNumbers(page, totalPages))}
        </span>
        <Button
          variant="outline"
          size="sm"
          disabled={page >= totalPages}
          aria-label="Próxima"
          onClick={() => onPage(page + 1)}
        >
          <span className="hidden md:inline">Próxima</span>
          <ChevronRight strokeWidth={1.7} aria-hidden />
        </Button>
      </nav>
    </div>
  )
}
