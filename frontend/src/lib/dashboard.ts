import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { format } from 'date-fns'
import { useCallback, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { api } from '@/lib/api'
import { useCurrentUser } from '@/lib/auth'
import type { Organization } from '@/lib/directory'
import { positiveId } from '@/lib/paging'
import type { TicketSummary } from '@/lib/tickets'

export type DashboardNumber = { applicable: boolean; value: number | null }

type Ref = { id: number; name: string }

export type DashboardAssignee = {
  user: Ref
  sector: Ref
  inProgress: DashboardNumber
  started: DashboardNumber
  resolved: DashboardNumber
  transferred: DashboardNumber
  cancelled: DashboardNumber
  averageHandlingSeconds: DashboardNumber
}

export type Dashboard = {
  period: { from: string; to: string }
  sectorId: number | null
  numbers: {
    queued: DashboardNumber
    inProgress: DashboardNumber
    received: DashboardNumber
    started: DashboardNumber
    resolved: DashboardNumber
    transferred: DashboardNumber
    cancelled: DashboardNumber
    averageWaitSeconds: DashboardNumber
    averageHandlingSeconds: DashboardNumber
  }
  assignees: DashboardAssignee[]
}

export type DashboardAssigneeOption = { id: number; name: string; active: boolean }

export type DashboardVolumePoint = { at: string; arrived: number; left: number }

export type DashboardVolume = {
  applicable: boolean
  unit: 'day' | 'hour'
  points: DashboardVolumePoint[]
}

export type DashboardRingSlice = {
  kind: 'assignee' | 'unfinished' | 'others'
  user?: Ref
  sector?: Ref
  count: number
  percent: number
}

export type DashboardRing = { applicable: boolean; total: number; slices: DashboardRingSlice[] }

export type DashboardGraphs = {
  period: { from: string; to: string }
  sectorId: number | null
  volume: DashboardVolume
  ring: DashboardRing
}

export const dashboardKey = ['dashboard']
export const dashboardAssigneesKey = (sectorId: number) => [
  'sectors',
  sectorId,
  'dashboard-assignees',
]

export function useDashboard(search: string, enabled: boolean) {
  return useQuery({
    queryKey: [...dashboardKey, search],
    queryFn: () => api<Dashboard>(`/dashboard?${search}`),
    enabled,
    placeholderData: keepPreviousData,
  })
}

export function useDashboardGraphs(search: string, enabled: boolean) {
  return useQuery({
    queryKey: [...dashboardKey, 'graphs', search],
    queryFn: () => api<DashboardGraphs>(`/dashboard/graphs?${search}`),
    enabled,
    placeholderData: keepPreviousData,
  })
}

export type DashboardPendingTicket = {
  id: number
  protocol: string
  contact: { id: number; name: string }
  reason: string | null
  pendingAt: string | null
  organizationName: string | null
  municipalityName: string | null
  sector: Ref
}

export type DashboardPendingBoard = { count: number; tickets: DashboardPendingTicket[] }

export function useDashboardPending(sectorId: number | undefined) {
  const search = sectorId === undefined ? '' : `?sectorId=${sectorId}`
  return useQuery({
    queryKey: [...dashboardKey, 'pending', search],
    queryFn: () => api<DashboardPendingBoard>(`/dashboard/pending${search}`),
    placeholderData: keepPreviousData,
  })
}

export type DashboardLiveTicket = TicketSummary & { sector: Ref }

export type DashboardLiveLists = {
  queued: DashboardLiveTicket[]
  inProgress: DashboardLiveTicket[]
}

export function useDashboardTickets(search: string) {
  return useQuery({
    queryKey: [...dashboardKey, 'tickets', search],
    queryFn: () => api<DashboardLiveLists>(`/dashboard/tickets?${search}`),
  })
}

export function useDashboardAssignees(sectorId: number | undefined) {
  return useQuery({
    queryKey: dashboardAssigneesKey(sectorId ?? 0),
    queryFn: () => api<DashboardAssigneeOption[]>(`/sectors/${sectorId}/dashboard/assignees`),
    enabled: sectorId !== undefined,
  })
}

const namedPeriods = ['today', '7d', '30d'] as const
export type PeriodChoice = (typeof namedPeriods)[number] | 'custom'

const dashboardChannels = ['whatsapp', 'phone'] as const
export type DashboardChannel = (typeof dashboardChannels)[number]

export function useDashboardFilter() {
  const { data: user } = useCurrentUser()
  const [params, setParams] = useSearchParams()
  const isAdmin = user?.role === 'admin'

  const sectorId = isAdmin ? positiveId(params.get('sectorId')) : (user?.sectorId ?? undefined)
  const assigneeId = sectorId === undefined ? undefined : positiveId(params.get('assigneeId'))
  const moduleId = sectorId === undefined ? undefined : positiveId(params.get('moduleId'))
  const organizationId = positiveId(params.get('organizationId'))
  const organizationLabel = params.get('organization') ?? ''
  const channel = dashboardChannels.find((value) => value === params.get('channel'))

  const custom = params.has('from') || params.has('to')
  const from = params.get('from') ?? ''
  const to = params.get('to') ?? ''
  const named = namedPeriods.find((period) => period === params.get('period')) ?? 'today'
  const period: PeriodChoice = custom ? 'custom' : named
  const datesValid = !custom || (from !== '' && to !== '' && from <= to)

  const search = useMemo(() => {
    const query = new URLSearchParams()
    if (custom) {
      query.set('from', from)
      query.set('to', to)
    } else {
      query.set('period', named)
    }
    const filters = { sectorId, channel, assigneeId, moduleId, organizationId }
    for (const [name, value] of Object.entries(filters)) {
      if (value !== undefined) {
        query.set(name, String(value))
      }
    }
    return query.toString()
  }, [custom, from, to, named, sectorId, channel, assigneeId, moduleId, organizationId])

  const organization = useMemo(
    () =>
      organizationId === undefined
        ? null
        : ({
            id: organizationId,
            name: organizationLabel,
            cnpj: null,
            municipality: { id: 0, name: '' },
            legacyCode: null,
          } as Organization),
    [organizationId, organizationLabel],
  )

  const update = (change: (next: URLSearchParams) => void) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        change(next)
        next.delete('paginaFila')
        next.delete('paginaAtendimento')
        return next
      },
      { replace: true },
    )
  const setOrDelete = (next: URLSearchParams, name: string, value: string | undefined) => {
    if (value) {
      next.set(name, value)
    } else {
      next.delete(name)
    }
  }

  return {
    isAdmin,
    sectorId,
    assigneeId,
    moduleId,
    organization,
    channel,
    period,
    from,
    to,
    datesValid,
    search,
    setSector: (value: number | undefined) =>
      update((next) => {
        setOrDelete(next, 'sectorId', value?.toString())
        next.delete('assigneeId')
        next.delete('moduleId')
      }),
    setAssignee: (value: number | undefined) =>
      update((next) => setOrDelete(next, 'assigneeId', value?.toString())),
    setChannel: (value: DashboardChannel | undefined) =>
      update((next) => setOrDelete(next, 'channel', value)),
    setModule: (value: number | undefined) =>
      update((next) => setOrDelete(next, 'moduleId', value?.toString())),
    setOrganization: (value: Organization | null, label: string) =>
      update((next) => {
        setOrDelete(next, 'organizationId', value?.id.toString())
        setOrDelete(next, 'organization', value ? label : undefined)
      }),
    setPeriod: (value: PeriodChoice, shown: Dashboard['period'] | undefined) =>
      update((next) => {
        next.delete('period')
        next.delete('from')
        next.delete('to')
        if (value === 'custom') {
          const today = format(new Date(), 'yyyy-MM-dd')
          next.set('from', shown?.from ?? today)
          next.set('to', shown?.to ?? today)
        } else if (value !== 'today') {
          next.set('period', value)
        }
      }),
    setDate: (name: 'from' | 'to', value: string) => update((next) => next.set(name, value)),
  }
}

export type DashboardSection = 'now' | 'period'

const collapsedKeys: Record<DashboardSection, string> = {
  now: 'dashboard-now-collapsed',
  period: 'dashboard-period-collapsed',
}

function readCollapsed(section: DashboardSection) {
  try {
    return localStorage.getItem(collapsedKeys[section]) === 'on'
  } catch {
    return false
  }
}

const collapsedSections: Record<DashboardSection, boolean> = {
  now: readCollapsed('now'),
  period: readCollapsed('period'),
}

function writeCollapsed(section: DashboardSection, collapsed: boolean) {
  try {
    if (collapsed) {
      localStorage.setItem(collapsedKeys[section], 'on')
    } else {
      localStorage.removeItem(collapsedKeys[section])
    }
  } catch {}
}

export function useSectionCollapsed(section: DashboardSection) {
  const [collapsed, setCollapsed] = useState(collapsedSections[section])
  const toggle = useCallback(() => {
    const next = !collapsedSections[section]
    collapsedSections[section] = next
    writeCollapsed(section, next)
    setCollapsed(next)
  }, [section])
  return [collapsed, toggle] as const
}
