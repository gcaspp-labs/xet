import { keepPreviousData, useQueries, useQuery } from '@tanstack/react-query'
import { api, isNotFound } from '@/lib/api'
import { useCurrentUser } from '@/lib/auth'
import { namesOrLoading } from '@/lib/column-filters'
import type { HistoryMatch } from '@/lib/conversation'
import { commaValues } from '@/lib/filter-helpers'
import { type ClosureKind, closureTypeLabels } from '@/lib/format'
import { liveQuery, ticketFilterNames } from '@/lib/live-filters'
import { legacyLaunchStateMeta } from '@/lib/legacy-launch'
import {
  type Page,
  pageParams,
  type PageRequest,
  positiveId,
  usePaginationDisabled,
  useQueryState,
} from '@/lib/paging'
import type { MergedInto } from '@/lib/tickets'

export type ClosureType = ClosureKind

export type TicketChannel = 'whatsapp' | 'phone'

type Ref = { id: number; name: string }

export type LegacyLaunchRowState =
  'notSent' | 'queued' | 'sending' | 'launched' | 'manual' | 'failed' | 'notApplicable'

export const legacyLaunchRowStates: LegacyLaunchRowState[] = [
  'notSent',
  'queued',
  'sending',
  'launched',
  'manual',
  'failed',
  'notApplicable',
]

export const situationKinds: ClosureKind[] = ['resolved', 'transferred', 'cancelled', 'merged']

export type ClosedTicketLegacyLaunch = {
  state: LegacyLaunchRowState
  legacyNumber: string | null
  launchedAt: string | null
  errorReason: string | null
  markedBy: { id: number; name: string } | null
  markedAt: string | null
  canRetry: boolean
}

export type ClosedTicket = {
  id: number
  protocol: string
  closureType: ClosureType | null
  channel: TicketChannel
  closedAt: string | null
  subject: string | null
  classification: Ref | null
  contact: {
    id: number
    name: string
    phone: string | null
    registered: boolean
    photoVersion: string | null
  }
  organizationName: string | null
  municipalityName: string | null
  sector: Ref
  assignee: Ref | null
  transferredTo: Ref | null
  mergedInto?: MergedInto | null
  modules: string[]
  match?: HistoryMatch | null
  legacyLaunch?: ClosedTicketLegacyLaunch | null
}

export type ClosedTicketSort =
  | 'protocol'
  | 'date'
  | 'contact'
  | 'organization'
  | 'sector'
  | 'assignee'
  | 'subject'
  | 'classification'
  | 'situation'

export const closedTicketColumns: Record<string, ClosedTicketSort> = {
  protocolo: 'protocol',
  data: 'date',
  contato: 'contact',
  orgao: 'organization',
  setor: 'sector',
  responsavel: 'assignee',
  assunto: 'subject',
  classificacao: 'classification',
  situacao: 'situation',
}

export const defaultClosedTicketColumn = 'data'

export type ClosedTicketColumnKey =
  | 'protocolo'
  | 'data'
  | 'contato'
  | 'orgao'
  | 'setor'
  | 'responsavel'
  | 'assunto'
  | 'classificacao'
  | 'modulos'
  | 'situacao'
  | 'legado'

export const closedTicketColumnLabels: Record<ClosedTicketColumnKey, string> = {
  protocolo: 'Protocolo',
  data: 'Data',
  contato: 'Contato',
  orgao: 'Órgão',
  setor: 'Setor',
  responsavel: 'Responsável',
  assunto: 'Assunto',
  classificacao: 'Classificação',
  modulos: 'Módulos',
  situacao: 'Situação',
  legado: 'Status no legado',
}

export type PeriodChoice = 'all' | 'today' | '7d' | '30d' | 'custom'

export type PeriodValue = { choice: PeriodChoice; from: string; to: string }

export type ClosedTicketFilterValues = {
  protocol: string
  contact: string
  period: PeriodValue
  organizationIds: number[]
  sectorIds: number[]
  assigneeIds: number[]
  modules: string[]
  subjects: string[]
  classificationIds: number[]
  unclassified: boolean
  situations: ClosureKind[]
  legacyStatus: LegacyLaunchRowState[]
}

const periodParams: Record<Exclude<PeriodChoice, 'all'>, string> = {
  today: 'hoje',
  '7d': '7d',
  '30d': '30d',
  custom: 'datas',
}

export const closedTicketsKey = ['closed-tickets']

export type ClosedTicketFilterOptions = {
  assignees: { id: number; name: string; active: boolean }[]
  modules: { id: number; name: string; active: boolean }[]
}

export type ClosedTicketClassificationOption = {
  id: number
  name: string
  active: boolean
}

function classificationParam(
  values: Pick<ClosedTicketFilterValues, 'classificationIds' | 'unclassified'>,
) {
  if (values.classificationIds.length === 0 && !values.unclassified) {
    return null
  }
  return [...values.classificationIds.map(String), ...(values.unclassified ? ['none'] : [])].join(
    ',',
  )
}

function repeatedValues(params: URLSearchParams, name: string) {
  return params
    .getAll(name)
    .map((value) => value.trim())
    .filter((value) => value !== '')
}

function idValues(params: URLSearchParams, name: string) {
  const ids = commaValues(params, name)
    .map((raw) => positiveId(raw))
    .filter((id): id is number => id !== undefined)
  return [...new Set(ids)]
}

export function emptyFilterValues(): ClosedTicketFilterValues {
  return {
    protocol: '',
    contact: '',
    period: { choice: 'all', from: '', to: '' },
    organizationIds: [],
    sectorIds: [],
    assigneeIds: [],
    modules: [],
    subjects: [],
    classificationIds: [],
    unclassified: false,
    situations: [],
    legacyStatus: [],
  }
}

export function cloneFilterValues(values: ClosedTicketFilterValues): ClosedTicketFilterValues {
  return {
    ...values,
    period: { ...values.period },
    organizationIds: [...values.organizationIds],
    sectorIds: [...values.sectorIds],
    assigneeIds: [...values.assigneeIds],
    modules: [...values.modules],
    subjects: [...values.subjects],
    classificationIds: [...values.classificationIds],
    situations: [...values.situations],
    legacyStatus: [...values.legacyStatus],
  }
}

export type ClosedTicketFilterScope = {
  sectorIds: number[]
  isAdmin: boolean
}

export type ClosedTicketFilterLookups = {
  sectors: { id: number; name: string }[]
  assignees: { id: number; name: string }[]
  classifications: ClosedTicketClassificationOption[]
  organizationNames: Record<number, string>
  sectorsReady: boolean
  assigneesReady: boolean
  classificationsReady: boolean
  organizationNamesReady: boolean
}

const lookupName = (list: { id: number; name: string }[], id: number) =>
  list.find((item) => item.id === id)?.name

type FilterColumn = {
  isActive: (values: ClosedTicketFilterValues) => boolean
  clear: (values: ClosedTicketFilterValues) => ClosedTicketFilterValues
  text: (values: ClosedTicketFilterValues, lookups: ClosedTicketFilterLookups) => string | null
}

const filterColumns: Record<ClosedTicketColumnKey, FilterColumn> = {
  protocolo: {
    isActive: (values) => values.protocol.trim() !== '',
    clear: (values) => ({ ...values, protocol: '' }),
    text: (values) => values.protocol.trim(),
  },
  contato: {
    isActive: (values) => values.contact.trim() !== '',
    clear: (values) => ({ ...values, contact: '' }),
    text: (values) => values.contact.trim(),
  },
  data: {
    isActive: (values) => values.period.choice !== 'all',
    clear: (values) => ({ ...values, period: { choice: 'all', from: '', to: '' } }),
    text: (values) => periodSummary(values.period),
  },
  orgao: {
    isActive: (values) => values.organizationIds.length > 0,
    clear: (values) => ({ ...values, organizationIds: [] }),
    text: (values, lookups) =>
      namesOrLoading(
        values.organizationIds,
        lookups.organizationNamesReady,
        (id) => lookups.organizationNames[id],
      ),
  },
  setor: {
    isActive: (values) => values.sectorIds.length > 0,
    clear: (values) => ({ ...values, sectorIds: [], assigneeIds: [], modules: [] }),
    text: (values, lookups) =>
      namesOrLoading(values.sectorIds, lookups.sectorsReady, (id) =>
        lookupName(lookups.sectors, id),
      ),
  },
  responsavel: {
    isActive: (values) => values.assigneeIds.length > 0,
    clear: (values) => ({ ...values, assigneeIds: [] }),
    text: (values, lookups) =>
      namesOrLoading(values.assigneeIds, lookups.assigneesReady, (id) =>
        lookupName(lookups.assignees, id),
      ),
  },
  assunto: {
    isActive: (values) => values.subjects.length > 0,
    clear: (values) => ({ ...values, subjects: [] }),
    text: (values) => values.subjects.join(', '),
  },
  classificacao: {
    isActive: (values) => values.classificationIds.length > 0 || values.unclassified,
    clear: (values) => ({ ...values, classificationIds: [], unclassified: false }),
    text: (values, lookups) => {
      const names: string[] = []
      if (values.classificationIds.length > 0) {
        if (!lookups.classificationsReady) {
          return null
        }
        for (const id of values.classificationIds) {
          names.push(lookups.classifications.find((item) => item.id === id)?.name ?? `#${id}`)
        }
      }
      if (values.unclassified) {
        names.push('Sem classificação')
      }
      return names.join(', ')
    },
  },
  modulos: {
    isActive: (values) => values.modules.length > 0,
    clear: (values) => ({ ...values, modules: [] }),
    text: (values) => values.modules.join(', '),
  },
  situacao: {
    isActive: (values) => values.situations.length > 0,
    clear: (values) => ({ ...values, situations: [] }),
    text: (values) => values.situations.map(situationLabel).join(', '),
  },
  legado: {
    isActive: (values) => values.legacyStatus.length > 0,
    clear: (values) => ({ ...values, legacyStatus: [] }),
    text: (values) =>
      values.legacyStatus.map((state) => legacyLaunchStateMeta[state].label).join(', '),
  },
}

export function isFilterActive(
  column: ClosedTicketColumnKey,
  values: ClosedTicketFilterValues,
): boolean {
  return filterColumns[column].isActive(values)
}

export function filterTagText(
  column: ClosedTicketColumnKey,
  values: ClosedTicketFilterValues,
  lookups: ClosedTicketFilterLookups,
) {
  return filterColumns[column].text(values, lookups)
}

export function sortableClosedTicketColumns(isAdmin: boolean): ClosedTicketColumnKey[] {
  return (Object.keys(closedTicketColumns) as ClosedTicketColumnKey[]).filter(
    (column) => isAdmin || column !== 'setor',
  )
}

export function periodSummary(period: PeriodValue) {
  if (period.choice === 'all') {
    return ''
  }
  if (period.choice === 'today') {
    return 'Hoje'
  }
  if (period.choice === '7d') {
    return 'Últimos 7 dias'
  }
  if (period.choice === '30d') {
    return 'Últimos 30 dias'
  }
  const format = (value: string) => {
    const [year, month, day] = value.split('-')
    return year && month && day ? `${day}/${month}/${year}` : ''
  }
  const from = period.from ? format(period.from) : 'início'
  const to = period.to ? format(period.to) : 'hoje'
  return `${from} a ${to}`
}

export function situationLabel(kind: ClosureKind) {
  return closureTypeLabels[kind]
}

function periodUpdates(period: PeriodValue) {
  if (period.choice === 'all') {
    return { periodo: null, de: null, ate: null }
  }
  if (period.choice === 'custom') {
    return {
      periodo: periodParams.custom,
      de: period.from || null,
      ate: period.to || null,
    }
  }
  return { periodo: periodParams[period.choice], de: null, ate: null }
}

export function useClosedTicketsFilter() {
  const { data: user } = useCurrentUser()
  const { params, update } = useQueryState()
  const isAdmin = user?.role === 'admin'

  const fromUrl = (): ClosedTicketFilterValues => {
    const periodParam = params.get('periodo')
    const periodChoice = Object.entries(periodParams).find(
      ([, value]) => value === periodParam,
    )?.[0] as Exclude<PeriodChoice, 'all'> | undefined
    const period: PeriodValue = {
      choice: periodChoice ?? 'all',
      from: periodChoice === 'custom' ? (params.get('de') ?? '') : '',
      to: periodChoice === 'custom' ? (params.get('ate') ?? '') : '',
    }
    const sectorIds = isAdmin ? idValues(params, 'setor') : []
    const hasSector = isAdmin ? sectorIds.length > 0 : user !== undefined
    const requestedSituations = commaValues(params, 'situacao')
    const requestedLegacy = commaValues(params, 'status-legado')
    const requestedClassifications = commaValues(params, 'classificacao')
    return {
      protocol: params.get('protocolo') ?? '',
      contact: params.get('contato') ?? '',
      period,
      organizationIds: idValues(params, 'orgao'),
      sectorIds,
      assigneeIds: hasSector ? idValues(params, 'responsavel') : [],
      modules: hasSector ? repeatedValues(params, 'modulo') : [],
      subjects: repeatedValues(params, 'assunto'),
      classificationIds: requestedClassifications
        .map((raw) => positiveId(raw))
        .filter((id): id is number => id !== undefined),
      unclassified: requestedClassifications.includes('none'),
      situations: situationKinds.filter((kind) => requestedSituations.includes(kind)),
      legacyStatus: legacyLaunchRowStates.filter((state) => requestedLegacy.includes(state)),
    }
  }

  const values = fromUrl()
  const query = params.get('busca') ?? ''
  const datesValid =
    !values.period.from || !values.period.to || values.period.from <= values.period.to

  const search = new URLSearchParams(
    liveQuery(
      {
        sectorIds: values.sectorIds,
        assigneeIds: values.assigneeIds,
        organizationIds: values.organizationIds,
      },
      ticketFilterNames,
    ),
  )
  if (query.trim()) {
    search.set('q', query.trim())
  }
  if (values.protocol.trim()) {
    search.set('protocol', values.protocol.trim())
  }
  if (values.contact.trim()) {
    search.set('contact', values.contact.trim())
  }
  if (values.period.choice === 'custom') {
    if (values.period.from) {
      search.set('from', values.period.from)
    }
    if (values.period.to) {
      search.set('to', values.period.to)
    }
  } else if (values.period.choice !== 'all') {
    search.set('period', values.period.choice)
  }
  for (const name of values.modules) {
    search.append('module', name)
  }
  for (const name of values.subjects) {
    search.append('subject', name)
  }
  const classification = classificationParam(values)
  if (classification !== null) {
    search.set('classificationId', classification)
  }
  for (const kind of values.situations) {
    search.append('situation', kind)
  }
  for (const state of values.legacyStatus) {
    search.append('legacyStatus', state)
  }

  const writeFilters = (
    next: ClosedTicketFilterValues,
    replace = false,
    extra: Record<string, string | null> = {},
  ) => {
    const sectorIds = isAdmin ? next.sectorIds : []
    const hasSector = isAdmin ? sectorIds.length > 0 : user !== undefined
    const assigneeIds = hasSector ? next.assigneeIds : []
    const modules = hasSector ? next.modules : []
    update(
      {
        protocolo: next.protocol.trim() || null,
        contato: next.contact.trim() || null,
        ...periodUpdates(next.period),
        orgao: next.organizationIds.length > 0 ? next.organizationIds.join(',') : null,
        setor: isAdmin ? (sectorIds.length > 0 ? sectorIds.join(',') : null) : null,
        responsavel: assigneeIds.length > 0 ? assigneeIds.join(',') : null,
        modulo: modules.length > 0 ? modules : null,
        assunto: next.subjects.length > 0 ? next.subjects : null,
        classificacao: classificationParam(next),
        situacao:
          next.situations.length > 0
            ? situationKinds.filter((kind) => next.situations.includes(kind)).join(',')
            : null,
        'status-legado':
          next.legacyStatus.length > 0
            ? legacyLaunchRowStates.filter((state) => next.legacyStatus.includes(state)).join(',')
            : null,
        ...extra,
        pagina: null,
      },
      replace,
    )
  }

  return {
    isAdmin,
    hasSector: isAdmin ? values.sectorIds.length > 0 : user !== undefined,
    values,
    query,
    datesValid,
    search,
    setQuery: (value: string) => update({ busca: value === '' ? null : value, pagina: null }, true),
    setProtocol: (value: string) => writeFilters({ ...values, protocol: value }),
    setContact: (value: string) => writeFilters({ ...values, contact: value }),
    applyValues: (next: ClosedTicketFilterValues, extra?: Record<string, string | null>) =>
      writeFilters(next, false, extra),
    applyColumn: (column: ClosedTicketColumnKey, next: ClosedTicketFilterValues) => {
      if (column === 'setor') {
        writeFilters({ ...next, assigneeIds: [], modules: [] })
        return
      }
      writeFilters(next)
    },
    setPeriod: (choice: PeriodChoice) =>
      writeFilters({
        ...values,
        period: {
          choice,
          from: choice === 'custom' ? values.period.from : '',
          to: choice === 'custom' ? values.period.to : '',
        },
      }),
    setDate: (name: 'from' | 'to', value: string) =>
      writeFilters({
        ...values,
        period: { ...values.period, choice: 'custom', [name]: value },
      }),
    clearFilter: (column: ClosedTicketColumnKey) =>
      writeFilters(filterColumns[column].clear(values)),
    clearAll: () => {
      update({
        busca: null,
        protocolo: null,
        contato: null,
        periodo: null,
        de: null,
        ate: null,
        orgao: null,
        setor: null,
        responsavel: null,
        modulo: null,
        assunto: null,
        classificacao: null,
        situacao: null,
        'status-legado': null,
        pagina: null,
      })
    },
  }
}

export type ClosedTicketsFilter = ReturnType<typeof useClosedTicketsFilter>

export function useClosedTickets(
  filter: ClosedTicketsFilter,
  request: PageRequest<ClosedTicketSort>,
) {
  const query = new URLSearchParams(filter.search)
  for (const [name, value] of Object.entries(pageParams(request))) {
    query.set(name, value)
  }
  const scope = new URLSearchParams(filter.search)
  scope.set('sort', request.sort)
  scope.set('direction', request.direction)
  if (request.pageSize !== undefined) {
    scope.set('pageSize', String(request.pageSize))
  }
  const result = useQuery({
    queryKey: [...closedTicketsKey, 'list', query.toString()],
    queryFn: () => api<Page<ClosedTicket>>(`/closed-tickets?${query.toString()}`),
    enabled: filter.datesValid,
    placeholderData: keepPreviousData,
  })
  return { ...result, paginationDisabled: usePaginationDisabled(result, scope.toString()) }
}

function mergeOptions(pages: ClosedTicketFilterOptions[]): ClosedTicketFilterOptions {
  const assignees = new Map<number, ClosedTicketFilterOptions['assignees'][number]>()
  const modules = new Map<string, ClosedTicketFilterOptions['modules'][number]>()
  for (const page of pages) {
    for (const assignee of page.assignees) {
      assignees.set(assignee.id, assignee)
    }
    for (const module of page.modules) {
      modules.set(module.name, module)
    }
  }
  return {
    assignees: [...assignees.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    modules: [...modules.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
  }
}

export function useClosedTicketFilterOptions(scope: ClosedTicketFilterScope) {
  const { sectorIds, isAdmin } = scope
  const ids = isAdmin ? sectorIds : []
  return useQuery({
    queryKey: [...closedTicketsKey, 'filters', isAdmin ? ids.join(',') : 'own'],
    queryFn: async () => {
      if (!isAdmin) {
        return api<ClosedTicketFilterOptions>('/closed-tickets/filters')
      }
      const pages = await Promise.all(
        ids.map((id) => api<ClosedTicketFilterOptions>(`/closed-tickets/filters?sectorId=${id}`)),
      )
      return mergeOptions(pages)
    },
    enabled: !isAdmin || ids.length > 0,
  })
}

function subjectsPath(sectorId: number | undefined, text: string) {
  const query = new URLSearchParams()
  if (sectorId !== undefined) {
    query.set('sectorId', String(sectorId))
  }
  if (text.trim()) {
    query.set('q', text.trim())
  }
  const search = query.toString()
  return search === '' ? '/closed-tickets/subjects' : `/closed-tickets/subjects?${search}`
}

export function useClosedTicketSubjects(scope: ClosedTicketFilterScope, text: string) {
  const { sectorIds, isAdmin } = scope
  const ids = isAdmin ? sectorIds : []
  const paths =
    isAdmin && ids.length > 0
      ? ids.map((id) => subjectsPath(id, text))
      : [subjectsPath(undefined, text)]
  const key = paths.join('|')
  return useQuery({
    queryKey: [...closedTicketsKey, 'subjects', key],
    queryFn: async () => {
      const lists = await Promise.all(paths.map((path) => api<string[]>(path)))
      const unique = [...new Set(lists.flat())]
      unique.sort((a, b) => a.localeCompare(b, 'pt-BR'))
      return unique
    },
    placeholderData: keepPreviousData,
  })
}

function classificationsPath(sectorId: number | undefined) {
  return sectorId === undefined
    ? '/closed-tickets/classifications'
    : `/closed-tickets/classifications?sectorId=${sectorId}`
}

export function useClosedTicketClassifications(scope: ClosedTicketFilterScope) {
  const { sectorIds, isAdmin } = scope
  const ids = isAdmin ? sectorIds : []
  const paths =
    isAdmin && ids.length > 0
      ? ids.map((id) => classificationsPath(id))
      : [classificationsPath(undefined)]
  const key = paths.join('|')
  return useQuery({
    queryKey: [...closedTicketsKey, 'classifications', key],
    queryFn: async () => {
      const lists = await Promise.all(
        paths.map((path) => api<ClosedTicketClassificationOption[]>(path)),
      )
      const byId = new Map<number, ClosedTicketClassificationOption>()
      for (const item of lists.flat()) {
        byId.set(item.id, item)
      }
      return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    },
    placeholderData: keepPreviousData,
  })
}

export function useOrganizationNames(ids: number[]) {
  const results = useQueries({
    queries: ids.map((id) => ({
      queryKey: ['organizations', 'detail', id],
      queryFn: () => api<{ id: number; name: string }>(`/organizations/${id}`),
      staleTime: Infinity,
      retry: (failureCount: number, error: Error) => !isNotFound(error) && failureCount < 3,
    })),
  })
  const names: Record<number, string> = {}
  ids.forEach((id, index) => {
    const data = results[index]?.data
    if (data) {
      names[id] = data.name
    }
  })
  return { names, ready: !results.some((result) => result.isPending) }
}
