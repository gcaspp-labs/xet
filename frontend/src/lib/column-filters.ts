import { useQueryState } from '@/lib/paging'

export type ColumnFilterRule<Values, Lookups = undefined> = {
  isActive: (values: Values) => boolean
  clear: (values: Values) => Values
  text: (values: Values, lookups: Lookups) => string
}

export type ColumnFilterRules<Column extends string, Values, Lookups = undefined> = Record<
  Column,
  ColumnFilterRule<Values, Lookups>
>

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
}: {
  rules: ColumnFilterRules<Column, Values, Lookups>
  read: (params: URLSearchParams) => Values
  write: (values: Values) => Record<string, string | null>
}) {
  const { params, update } = useQueryState()
  const values = read(params)
  const query = params.get('busca') ?? ''
  const writeFilters = (
    next: Values,
    replace = false,
    extra: Record<string, string | null> = {},
  ) => {
    update({ ...write(next), ...extra, pagina: null }, replace)
  }
  return {
    values,
    query,
    setQuery: (value: string) => update({ busca: value === '' ? null : value, pagina: null }, true),
    applyValues: (next: Values, extra?: Record<string, string | null>) =>
      writeFilters(next, false, extra),
    applyColumn: (_column: Column, next: Values) => writeFilters(next),
    clearFilter: (column: Column) => writeFilters(rules[column].clear(values)),
    clearAll: () => {
      const cleared: Record<string, string | null> = { busca: null, pagina: null }
      for (const key of Object.keys(write(values))) {
        cleared[key] = null
      }
      update(cleared)
    },
  }
}
