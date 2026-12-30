import {
  keepPreviousData,
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { api } from '@/lib/api'
import { closedTicketsKey, type LegacyLaunchRowState } from '@/lib/closed-tickets'
import {
  type ColumnFilterRules,
  columnFilterTagText,
  isColumnFilterActive,
  useColumnFilters,
} from '@/lib/column-filters'
import { ticketKey } from '@/lib/conversation'
import { normalizeSearch } from '@/lib/format'

export const legacyLaunchStateMeta: Record<
  LegacyLaunchRowState,
  { label: string; tone: 'neutral' | 'warning' | 'success' | 'danger' }
> = {
  notSent: { label: 'Não enviado', tone: 'neutral' },
  queued: { label: 'Na fila', tone: 'neutral' },
  sending: { label: 'Enviando', tone: 'warning' },
  launched: { label: 'Lançado', tone: 'success' },
  manual: { label: 'Lançado manualmente', tone: 'success' },
  failed: { label: 'Erro', tone: 'danger' },
  notApplicable: { label: 'Não se aplica', tone: 'neutral' },
}

export type LegacyLaunchError = {
  ticketId: number
  protocol: string
  contact: string
  organization: string
  closedBy: string
  reason: string
  kind: string
  attempts: number
  maxAttempts: number
}

export type LegacyLaunchPause = { reason: string; at: string; resumeAt: string | null }

export type LegacyLaunchStatus = {
  launched: number
  failed: number
  pending: number
  waitingRetry: number
  waitingRetryAttempt: number
  errors: LegacyLaunchError[]
  paused: LegacyLaunchPause | null
}

export type LegacyLaunchBatchCount = { since: string; count: number }
export type LegacyLaunchBatchResult = { since: string; created: number }

export type LegacyLaunchSettings = {
  automaticEnabled: boolean
  paused: boolean
  pausedReason: string | null
  pausedResumeAt: string | null
  consecutiveFailures: number
}

export type LegacyLaunchFilterUser = { id: number; name: string; active: boolean }

const legacyLaunchKey = ['legacy-launch']

const statusKey = [...legacyLaunchKey, 'status']

const failedCountKey = [...legacyLaunchKey, 'failed-count']

export function useLegacyFailedCount(enabled: boolean) {
  return useQuery({
    queryKey: failedCountKey,
    queryFn: () => api<{ failed: number }>('/legacy-launch/failed-count'),
    enabled,
    retry: false,
    refetchInterval: 30_000,
  })
}

// withUser appends the optional filter by who closed the ticket, the one the
// server applies on top of the profile scope.
const withUser = (path: string, userId: number | undefined) => {
  if (userId === undefined) {
    return path
  }
  return `${path}${path.includes('?') ? '&' : '?'}userId=${userId}`
}

export function useLegacyLaunchStatus(userId: number | undefined, enabled = true) {
  return useQuery({
    queryKey: [...statusKey, userId ?? 'all'],
    queryFn: () => api<LegacyLaunchStatus>(withUser('/legacy-launch/status', userId)),
    enabled,
    refetchInterval: 5000,
    retry: false,
    placeholderData: keepPreviousData,
  })
}

function invalidateLegacyLaunch(queryClient: QueryClient, ticketId: number) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: legacyLaunchKey }),
    queryClient.invalidateQueries({ queryKey: ticketKey(ticketId), exact: true }),
    queryClient.invalidateQueries({ queryKey: closedTicketsKey }),
  ])
}

const usersKey = [...legacyLaunchKey, 'users']

export function useLegacyLaunchFilterUsers(enabled: boolean) {
  return useQuery({
    queryKey: usersKey,
    queryFn: () => api<LegacyLaunchFilterUser[]>('/legacy-launch/users'),
    enabled,
    retry: false,
  })
}

const batchCountKey = (since: string, userId: number | undefined) => [
  ...legacyLaunchKey,
  'batch',
  since,
  userId ?? 'all',
]

export function useLegacyLaunchBatchCount(since: string, userId?: number, ready = true) {
  return useQuery({
    queryKey: batchCountKey(since, userId),
    queryFn: () =>
      api<LegacyLaunchBatchCount>(withUser(`/legacy-launch/batch?since=${since}`, userId)),
    enabled: since !== '' && ready,
    retry: false,
  })
}

export function useEnqueueLegacyLaunchBatch() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ since, userId }: { since: string; userId?: number }) =>
      api<LegacyLaunchBatchResult>('/legacy-launch/batch', {
        method: 'POST',
        body: { since, userId },
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: legacyLaunchKey }),
  })
}

export function useEnqueueLegacyLaunch() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (ticketId: number) =>
      api<void>(`/legacy-launch/${ticketId}/enqueue`, { method: 'POST' }),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: legacyLaunchKey }),
        queryClient.invalidateQueries({ queryKey: closedTicketsKey }),
      ]),
  })
}

export function useRetryLegacyLaunch() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (ticketId: number) =>
      api<void>(`/legacy-launch/${ticketId}/retry`, { method: 'POST' }),
    onSuccess: (_data, ticketId) => invalidateLegacyLaunch(queryClient, ticketId),
  })
}

export function useMarkLegacyLaunchManual() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ ticketId, legacyNumber }: { ticketId: number; legacyNumber?: string }) =>
      api<void>(`/legacy-launch/${ticketId}/manual`, {
        method: 'POST',
        body: legacyNumber === undefined ? {} : { legacyNumber },
      }),
    onSettled: (_data, _error, { ticketId }) => invalidateLegacyLaunch(queryClient, ticketId),
  })
}

export function useUnmarkLegacyLaunchManual() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (ticketId: number) =>
      api<void>(`/legacy-launch/${ticketId}/manual`, { method: 'DELETE' }),
    onSettled: (_data, _error, ticketId) => invalidateLegacyLaunch(queryClient, ticketId),
  })
}

const settingsKey = [...legacyLaunchKey, 'settings']

export const legacyLaunchSettingsQuery = {
  queryKey: settingsKey,
  queryFn: () => api<LegacyLaunchSettings>('/legacy-launch-settings'),
}

export function useLegacyLaunchSettings(enabled = true) {
  return useQuery({ ...legacyLaunchSettingsQuery, enabled, retry: false })
}

export function useUpdateLegacyLaunchSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { automaticEnabled?: boolean; resume?: boolean }) =>
      api<LegacyLaunchSettings>('/legacy-launch-settings', { method: 'PUT', body: input }),
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: settingsKey })
      const previous = queryClient.getQueryData<LegacyLaunchSettings>(settingsKey)
      if (previous && input.automaticEnabled !== undefined) {
        queryClient.setQueryData(settingsKey, {
          ...previous,
          automaticEnabled: input.automaticEnabled,
        })
      }
      return { previous }
    },
    onError: (_error, _input, context) => {
      if (context?.previous) {
        queryClient.setQueryData(settingsKey, context.previous)
      }
    },
    onSuccess: (settings) => {
      queryClient.setQueryData(settingsKey, settings)
      queryClient.invalidateQueries({ queryKey: statusKey })
    },
  })
}

export type LegacyLaunchErrorColumnKey = 'protocolo' | 'contato'

export const legacyLaunchErrorFilterColumns: LegacyLaunchErrorColumnKey[] = ['protocolo', 'contato']

export const legacyLaunchErrorColumnLabels: Record<LegacyLaunchErrorColumnKey, string> = {
  protocolo: 'Protocolo',
  contato: 'Contato',
}

export type LegacyLaunchErrorFilterValues = { protocol: string; contact: string }

export function emptyLegacyLaunchErrorFilterValues(): LegacyLaunchErrorFilterValues {
  return { protocol: '', contact: '' }
}

export function cloneLegacyLaunchErrorFilterValues(
  values: LegacyLaunchErrorFilterValues,
): LegacyLaunchErrorFilterValues {
  return { ...values }
}

const legacyLaunchErrorFilterRules: ColumnFilterRules<
  LegacyLaunchErrorColumnKey,
  LegacyLaunchErrorFilterValues
> = {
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
}

export function isLegacyLaunchErrorFilterActive(
  column: LegacyLaunchErrorColumnKey,
  values: LegacyLaunchErrorFilterValues,
) {
  return isColumnFilterActive(legacyLaunchErrorFilterRules, column, values)
}

export function legacyLaunchErrorFilterTagText(
  column: LegacyLaunchErrorColumnKey,
  values: LegacyLaunchErrorFilterValues,
) {
  return columnFilterTagText(legacyLaunchErrorFilterRules, column, values, undefined)
}

function legacyLaunchErrorValuesFromUrl(params: URLSearchParams): LegacyLaunchErrorFilterValues {
  return {
    protocol: params.get('protocolo') ?? '',
    contact: params.get('contato') ?? '',
  }
}

function legacyLaunchErrorValuesToUrl(
  values: LegacyLaunchErrorFilterValues,
): Record<string, string | null> {
  return {
    protocolo: values.protocol.trim() || null,
    contato: values.contact.trim() || null,
  }
}

export function useLegacyLaunchErrorFilters() {
  return useColumnFilters<LegacyLaunchErrorColumnKey, LegacyLaunchErrorFilterValues>({
    rules: legacyLaunchErrorFilterRules,
    read: legacyLaunchErrorValuesFromUrl,
    write: legacyLaunchErrorValuesToUrl,
  })
}

export function filterLegacyLaunchErrors(
  errors: LegacyLaunchError[],
  values: LegacyLaunchErrorFilterValues,
): LegacyLaunchError[] {
  const protocol = normalizeSearch(values.protocol.trim())
  const contact = normalizeSearch(values.contact.trim())
  return errors.filter((item) => {
    if (protocol !== '' && !normalizeSearch(item.protocol).includes(protocol)) {
      return false
    }
    if (contact !== '' && !normalizeSearch(item.contact).includes(contact)) {
      return false
    }
    return true
  })
}
