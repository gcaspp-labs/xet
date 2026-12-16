export type LiveFilters = {
  sectorIds: number[]
  assigneeIds: number[]
  organizationIds: number[]
}

export type LiveFilterName = keyof LiveFilters

const queryNames: Record<LiveFilterName, string> = {
  sectorIds: 'sectorId',
  assigneeIds: 'assigneeId',
  organizationIds: 'organizationId',
}

export const ticketFilterNames: LiveFilterName[] = ['sectorIds', 'assigneeIds', 'organizationIds']
export const pendingFilterNames: LiveFilterName[] = ['sectorIds']

export function orderedIds(ids: number[]) {
  return [...new Set(ids)].sort((a, b) => a - b)
}

export function liveQuery(filters: LiveFilters, names: LiveFilterName[]) {
  const query = new URLSearchParams()
  for (const name of names) {
    for (const id of orderedIds(filters[name])) {
      query.append(queryNames[name], String(id))
    }
  }
  return query.toString()
}

export function liveFilterKey(filters: LiveFilters, names: LiveFilterName[]) {
  return names.map((name) => [queryNames[name], orderedIds(filters[name])])
}
