import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { api } from '@/lib/api'
import { useCurrentUser } from '@/lib/auth'
import type { HistoryMatch } from '@/lib/conversation'
import { type ClosureKind } from '@/lib/format'
import { type Page, pageParams, type PageRequest, positiveId, useQueryState } from '@/lib/paging'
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

export type ClosedTicketLegacyLaunch = {
  state: LegacyLaunchRowState
  legacyNumber: string | null
  launchedAt: string | null
  errorReason: string | null
  markedBy: { id: number; name: string } | null
  markedAt: string | null
}

export type ClosedTicket = {
  id: number
  protocol: string
  closureType: ClosureType | null
  channel: TicketChannel
  closedAt: string | null
  subject: string | null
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
  'protocol' | 'date' | 'contact' | 'organization' | 'sector' | 'assignee' | 'subject' | 'situation'

export const closedTicketColumns: Record<string, ClosedTicketSort> = {
  protocolo: 'protocol',
  data: 'date',
  contato: 'contact',
  orgao: 'organization',
  setor: 'sector',
  responsavel: 'assignee',
  assunto: 'subject',
  situacao: 'situation',
}

export const defaultClosedTicketColumn = 'data'

export type ChannelChoice = 'whatsapp' | 'avulso'
const channelParams: Record<ChannelChoice, TicketChannel> = {
  whatsapp: 'whatsapp',
  avulso: 'phone',
}
const legacyChannelParams: Record<string, ChannelChoice> = { telefone: 'avulso' }

export type PeriodChoice = 'all' | 'today' | '7d' | '30d' | 'custom'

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

export function useClosedTicketsFilter() {
  const { data: user } = useCurrentUser()
  const { params, update } = useQueryState()
  const isAdmin = user?.role === 'admin'

  const sectorId = isAdmin ? positiveId(params.get('setor')) : undefined
  const hasSector = isAdmin ? sectorId !== undefined : user !== undefined
  const assigneeId = hasSector ? positiveId(params.get('responsavel')) : undefined
  const module = hasSector ? (params.get('modulo') ?? '') : ''
  const query = params.get('busca') ?? ''
  const subject = params.get('assunto') ?? ''
  const legacyStatusParam = params.get('status-legado') ?? ''
  const legacyStatus = useMemo(
    () =>
      legacyStatusParam
        .split(',')
        .filter((state): state is LegacyLaunchRowState =>
          legacyLaunchRowStates.includes(state as LegacyLaunchRowState),
        ),
    [legacyStatusParam],
  )

  const canalParam = params.get('canal') ?? ''
  const channel =
    (Object.keys(channelParams) as ChannelChoice[]).find((value) => value === canalParam) ??
    (Object.hasOwn(legacyChannelParams, canalParam) ? legacyChannelParams[canalParam] : undefined)

  const periodParam = params.get('periodo')
  const period: PeriodChoice =
    (Object.entries(periodParams).find(([, value]) => value === periodParam)?.[0] as
      Exclude<PeriodChoice, 'all'> | undefined) ?? 'all'
  const from = period === 'custom' ? (params.get('de') ?? '') : ''
  const to = period === 'custom' ? (params.get('ate') ?? '') : ''
  const datesValid = !from || !to || from <= to

  const search = useMemo(() => {
    const next = new URLSearchParams()
    if (query.trim()) {
      next.set('q', query.trim())
    }
    if (channel !== undefined) {
      next.set('channel', channelParams[channel])
    }
    if (period === 'custom') {
      if (from) {
        next.set('from', from)
      }
      if (to) {
        next.set('to', to)
      }
    } else if (period !== 'all') {
      next.set('period', period)
    }
    if (sectorId !== undefined) {
      next.set('sectorId', String(sectorId))
    }
    if (assigneeId !== undefined) {
      next.set('assigneeId', String(assigneeId))
    }
    if (module.trim()) {
      next.set('module', module.trim())
    }
    if (subject.trim()) {
      next.set('subject', subject.trim())
    }
    if (legacyStatus.length > 0) {
      next.set('legacyStatus', legacyStatus.join(','))
    }
    return next
  }, [
    query,
    period,
    from,
    to,
    sectorId,
    channel,
    assigneeId,
    module,
    subject,
    legacyStatus,
  ])

  return {
    isAdmin,
    hasSector,
    sectorId,
    assigneeId,
    module,
    query,
    subject,
    legacyStatus,
    channel,
    period,
    from,
    to,
    datesValid,
    search,
    setQuery: (value: string) => update({ busca: value === '' ? null : value, pagina: null }, true),
    setSubject: (value: string) =>
      update({ assunto: value === '' ? null : value, pagina: null }, true),
    setLegacyStatus: (states: LegacyLaunchRowState[]) =>
      update({
        'status-legado':
          states.length === 0
            ? null
            : legacyLaunchRowStates.filter((state) => states.includes(state)).join(','),
        pagina: null,
      }),
    setSector: (value: number | undefined) =>
      update({
        setor: value === undefined ? null : String(value),
        responsavel: null,
        modulo: null,
        pagina: null,
      }),
    setAssignee: (value: number | undefined) =>
      update({ responsavel: value === undefined ? null : String(value), pagina: null }),
    setChannel: (value: ChannelChoice | undefined) =>
      update({ canal: value === undefined ? null : value, pagina: null }),
    setModule: (value: string) =>
      update({ modulo: value === '' ? null : value, pagina: null }, true),
    setPeriod: (value: PeriodChoice) =>
      update({
        periodo: value === 'all' ? null : periodParams[value],
        de: null,
        ate: null,
        pagina: null,
      }),
    setDate: (name: 'de' | 'ate', value: string) =>
      update({ [name]: value === '' ? null : value, pagina: null }),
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
  return useQuery({
    queryKey: [...closedTicketsKey, 'list', query.toString()],
    queryFn: () => api<Page<ClosedTicket>>(`/closed-tickets?${query.toString()}`),
    enabled: filter.datesValid,
    placeholderData: keepPreviousData,
  })
}

export function useClosedTicketFilterOptions(filter: ClosedTicketsFilter) {
  return useQuery({
    queryKey: [...closedTicketsKey, 'filters', filter.sectorId ?? 'own'],
    queryFn: () =>
      api<ClosedTicketFilterOptions>(
        `/closed-tickets/filters${filter.sectorId === undefined ? '' : `?sectorId=${filter.sectorId}`}`,
      ),
    enabled: filter.hasSector,
  })
}

export function useClosedTicketSubjects(filter: ClosedTicketsFilter, text: string) {
  const query = new URLSearchParams()
  if (filter.sectorId !== undefined) {
    query.set('sectorId', String(filter.sectorId))
  }
  if (text.trim()) {
    query.set('q', text.trim())
  }
  return useQuery({
    queryKey: [...closedTicketsKey, 'subjects', query.toString()],
    queryFn: () => api<string[]>(`/closed-tickets/subjects?${query.toString()}`),
    placeholderData: keepPreviousData,
  })
}
