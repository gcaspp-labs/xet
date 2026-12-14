import { normalizeSearch } from '@/lib/format'

export function matchesLabel(label: string, search: string) {
  return normalizeSearch(label).includes(normalizeSearch(search.trim()))
}

export function toggleValue<T>(list: T[], value: T) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value]
}

export function commaValues(params: URLSearchParams, name: string) {
  return params
    .getAll(name)
    .flatMap((value) => value.split(','))
    .map((value) => value.trim())
    .filter((value) => value !== '')
}
