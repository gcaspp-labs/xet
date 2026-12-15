import { useQueryState } from '@/lib/paging'

export const noLookups = (): undefined => undefined

export type ColumnFilterRule<Values, Lookups = undefined> = {
  isActive: (values: Values) => boolean
  clear: (values: Values) => Values
  text: (values: Values, lookups: Lookups) => string | null
}

export type ColumnFilterRules<Column extends string, Values, Lookups = undefined> = Record<
  Column,
  ColumnFilterRule<Values, Lookups>
>

export function namesOrLoading<Id extends string | number>(
  ids: readonly Id[],
  ready: boolean,
  lookup: (id: Id) => string | undefined,
): string | null {
  if (!ready) {
    return null
  }
  return ids
    .map((id) => lookup(id) ?? `#${id}`)
    .filter((name) => name !== '')
    .join(', ')
}

export function isColumnFilterActive<Column extends string, Values, Lookups>(
  rules: ColumnFilterRules<Column, Values, Lookups>,
  column: Column,
  values: Values,
) {
  return rules[column].isActive(values)
}

export function columnFilterTagText<Column extends string, Values, Lookups>(
  rules: ColumnFilterRules<Column, Values, Lookups>,
  column: Column,
  values: Values,
  lookups: Lookups,
) {
  return rules[column].text(values, lookups)
}

export function useColumnFilters<Column extends string, Values, Lookups = undefined>({
  rules,
  read,
  write,
  paginated = true,
}: {
  rules: ColumnFilterRules<Column, Values, Lookups>
  read: (params: URLSearchParams) => Values
  write: (values: Values) => Record<string, string | null>
  paginated?: boolean
}) {
  const { params, update } = useQueryState()
  const values = read(params)
  const query = params.get('busca') ?? ''
  const pageParam: Record<string, null> = paginated ? { pagina: null } : {}
  const writeFilters = (
    next: Values,
    replace = false,
    extra: Record<string, string | null> = {},
  ) => {
    update({ ...write(next), ...extra, ...pageParam }, replace)
  }
  return {
    values,
    query,
    setQuery: (value: string) => update({ busca: value === '' ? null : value, ...pageParam }, true),
    applyValues: (next: Values, extra?: Record<string, string | null>) =>
      writeFilters(next, false, extra),
    applyColumn: (_column: Column, next: Values) => writeFilters(next),
    clearFilter: (column: Column) => writeFilters(rules[column].clear(values)),
    clearAll: () => {
      const cleared: Record<string, string | null> = { busca: null, ...pageParam }
      for (const key of Object.keys(write(values))) {
        cleared[key] = null
      }
      update(cleared)
    },
  }
}
