import { useCallback } from 'react'
import { useLocation, useSearchParams } from 'react-router'

export type Page<T> = { items: T[]; total: number; page: number; pageSize: number }

export type SortDirection = 'asc' | 'desc'

export type PageRequest<Sort extends string> = {
  page: number
  sort: Sort
  direction: SortDirection
}

export function pageParams<Sort extends string>(request: PageRequest<Sort>) {
  return {
    page: String(request.page),
    sort: request.sort,
    direction: request.direction,
  }
}

export function positiveId(raw: string | null) {
  return raw && /^[1-9]\d*$/.test(raw) ? Number(raw) : undefined
}

export function useQueryState() {
  const [params, setParams] = useSearchParams()
  const { state } = useLocation()
  const update = useCallback(
    (next: Record<string, string | null>, replace = false) => {
      setParams(
        () => {
          const copy = new URLSearchParams(window.location.search)
          for (const [key, value] of Object.entries(next)) {
            if (value === null) {
              copy.delete(key)
            } else {
              copy.set(key, value)
            }
          }
          return copy
        },
        { replace, state },
      )
    },
    [setParams, state],
  )
  return { params, update }
}

export function usePagedList<Sort extends string>(
  columns: Record<string, Sort>,
  defaultColumn: string,
  defaultDirection: SortDirection = 'asc',
) {
  const { params, update } = useQueryState()
  const chosen = params.get('ordem') ?? defaultColumn
  const known = Object.hasOwn(columns, chosen)
  const column = known ? chosen : defaultColumn
  const firstDirection = (of: string): SortDirection =>
    of === defaultColumn ? defaultDirection : 'asc'
  const asked = params.get('direcao')
  const direction: SortDirection = !known
    ? defaultDirection
    : asked === 'asc' || asked === 'desc'
      ? asked
      : firstDirection(column)
  const page = Math.max(1, Math.trunc(Number(params.get('pagina'))) || 1)
  const sortParams = (nextColumn: string, nextDirection: SortDirection) => ({
    ordem: nextColumn === defaultColumn ? null : nextColumn,
    direcao: nextDirection === firstDirection(nextColumn) ? null : nextDirection,
    pagina: null,
  })
  return {
    column,
    direction,
    page,
    request: { page, sort: columns[column], direction } as PageRequest<Sort>,
    setPage: (next: number) => update({ pagina: next === 1 ? null : String(next) }),
    correctPage: (served: number) => {
      if (served !== page) {
        update({ pagina: served === 1 ? null : String(served) }, true)
      }
    },
    toggleSort: (next: string) => {
      const nextDirection: SortDirection =
        column === next ? (direction === 'asc' ? 'desc' : 'asc') : 'asc'
      update(sortParams(next, nextDirection))
    },
    setSort: (next: string) => {
      if (!Object.hasOwn(columns, next) || next === column) {
        return
      }
      update(sortParams(next, 'asc'))
    },
    invertDirection: () => {
      update(sortParams(column, direction === 'asc' ? 'desc' : 'asc'))
    },
  }
}

export type PagedList = ReturnType<typeof usePagedList>
