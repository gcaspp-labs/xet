import { useCallback, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router'

export type Page<T> = { items: T[]; total: number; page: number; pageSize: number }

export type SortDirection = 'asc' | 'desc'

export const pageSizes = [10, 20, 50, 100] as const
export type PageSize = (typeof pageSizes)[number]
export const defaultPageSize: PageSize = 10

export function parsePageSize(raw: string | null): PageSize {
  const value = Number(raw)
  return pageSizes.includes(value as PageSize) ? (value as PageSize) : defaultPageSize
}

export type PageRequest<Sort extends string> = {
  page: number
  pageSize?: PageSize
  sort: Sort
  direction: SortDirection
}

export function pageParams<Sort extends string>(request: PageRequest<Sort>) {
  const params: Record<string, string> = {
    page: String(request.page),
    sort: request.sort,
    direction: request.direction,
  }
  if (request.pageSize !== undefined) {
    params.pageSize = String(request.pageSize)
  }
  return params
}

export function sortParamsFor(
  defaultColumn: string,
  defaultDirection: SortDirection,
  column: string,
  direction: SortDirection,
) {
  const first: SortDirection = column === defaultColumn ? defaultDirection : 'asc'
  return {
    ordem: column === defaultColumn ? null : column,
    direcao: direction === first ? null : direction,
  }
}

export function positiveId(raw: string | null) {
  return raw && /^[1-9]\d*$/.test(raw) ? Number(raw) : undefined
}

export function useQueryState() {
  const [params, setParams] = useSearchParams()
  const { state } = useLocation()
  const update = useCallback(
    (next: Record<string, string | string[] | null>, replace = false) => {
      setParams(
        () => {
          const copy = new URLSearchParams(window.location.search)
          for (const [key, value] of Object.entries(next)) {
            if (value === null) {
              copy.delete(key)
            } else if (Array.isArray(value)) {
              copy.delete(key)
              for (const item of value) {
                if (item !== '') {
                  copy.append(key, item)
                }
              }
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
  options: { pageSize?: boolean; paginated?: boolean } = {},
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
  const pageSize = options.pageSize ? parsePageSize(params.get('tamanho')) : undefined
  const sortParams = (nextColumn: string, nextDirection: SortDirection) => ({
    ...sortParamsFor(defaultColumn, defaultDirection, nextColumn, nextDirection),
    ...(options.paginated === false ? {} : { pagina: null }),
  })
  return {
    column,
    direction,
    page,
    pageSize,
    request: {
      page,
      ...(pageSize !== undefined ? { pageSize } : {}),
      sort: columns[column],
      direction,
    } as PageRequest<Sort>,
    setPage: (next: number) => update({ pagina: next === 1 ? null : String(next) }),
    setPageSize: (next: PageSize) =>
      update({ tamanho: next === defaultPageSize ? null : String(next), pagina: null }),
    setOrder: (nextColumn: string, nextDirection: SortDirection) => {
      if (!Object.hasOwn(columns, nextColumn)) {
        return
      }
      update(sortParams(nextColumn, nextDirection))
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

export function usePaginationDisabled(
  query: {
    data: unknown
    isPlaceholderData: boolean
    isError: boolean
    failureCount: number
  },
  queryScope: string,
  inputScope = queryScope,
) {
  const [resolved, setResolved] = useState({ scope: queryScope, valid: false })
  let current = resolved
  if (current.scope !== queryScope) {
    current = { scope: queryScope, valid: false }
  }
  if (
    query.data !== undefined &&
    !query.isPlaceholderData &&
    inputScope === queryScope &&
    !current.valid
  ) {
    current = { scope: queryScope, valid: true }
  }
  if (current !== resolved) {
    setResolved(current)
  }
  return (
    query.isError ||
    query.failureCount > 0 ||
    inputScope !== queryScope ||
    (query.isPlaceholderData && !current.valid)
  )
}
