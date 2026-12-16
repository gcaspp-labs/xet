export type PageNumber = number | 'gap'

export function pageNumbers(current: number, total: number): PageNumber[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1)
  }
  const pages: PageNumber[] = [1]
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

// No celular a paginação mostra no máximo 3 números, com reticências no meio.
export function compactPageNumbers(current: number, total: number): PageNumber[] {
  if (total <= 3) {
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
