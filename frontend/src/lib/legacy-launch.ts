import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { closedTicketsKey } from '@/lib/closed-tickets'
import { ticketKey } from '@/lib/conversation'

export type LegacyLaunchError = {
  ticketId: number
  protocol: string
  contact: string
  organization: string
  reason: string
  kind: string
  attempts: number
  maxAttempts: number
}

export type LegacyLaunchPause = { reason: string; at: string }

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
  consecutiveFailures: number
}

const legacyLaunchKey = ['legacy-launch']

const statusKey = [...legacyLaunchKey, 'status']

export function useLegacyLaunchStatus() {
  return useQuery({
    queryKey: statusKey,
    queryFn: () => api<LegacyLaunchStatus>('/legacy-launch/status'),
    refetchInterval: 5000,
    retry: false,
    placeholderData: keepPreviousData,
  })
}

const batchCountKey = (since: string) => [...legacyLaunchKey, 'batch', since]

export function useLegacyLaunchBatchCount(since: string) {
  return useQuery({
    queryKey: batchCountKey(since),
    queryFn: () => api<LegacyLaunchBatchCount>(`/legacy-launch/batch?since=${since}`),
    enabled: since !== '',
    retry: false,
  })
}

export function useEnqueueLegacyLaunchBatch() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ since }: { since: string }) =>
      api<LegacyLaunchBatchResult>('/legacy-launch/batch', { method: 'POST', body: { since } }),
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
    onSuccess: (_data, ticketId) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: legacyLaunchKey }),
        queryClient.invalidateQueries({ queryKey: ticketKey(ticketId), exact: true }),
        queryClient.invalidateQueries({ queryKey: closedTicketsKey }),
      ]),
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
    onSettled: (_data, _error, { ticketId }) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: legacyLaunchKey }),
        queryClient.invalidateQueries({ queryKey: ticketKey(ticketId), exact: true }),
        queryClient.invalidateQueries({ queryKey: closedTicketsKey }),
      ]),
  })
}

export function useUnmarkLegacyLaunchManual() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (ticketId: number) =>
      api<void>(`/legacy-launch/${ticketId}/manual`, { method: 'DELETE' }),
    onSettled: (_data, _error, ticketId) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: legacyLaunchKey }),
        queryClient.invalidateQueries({ queryKey: ticketKey(ticketId), exact: true }),
        queryClient.invalidateQueries({ queryKey: closedTicketsKey }),
      ]),
  })
}

const settingsKey = [...legacyLaunchKey, 'settings']

export const legacyLaunchSettingsQuery = {
  queryKey: settingsKey,
  queryFn: () => api<LegacyLaunchSettings>('/legacy-launch-settings'),
}

export function useLegacyLaunchSettings() {
  return useQuery({ ...legacyLaunchSettingsQuery, retry: false })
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
