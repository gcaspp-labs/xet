import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Sector } from '@/lib/admin'
import { api } from '@/lib/api'

export type Connection = {
  status: Sector['connectionStatus']
  lastConnectedAt: string | null
  phone: string | null
  linked: boolean
  connectionError: string | null
  pairing: boolean
  warning?: string
}

export const connectionKey = (sectorId: number) => ['sectors', sectorId, 'connection']

export function useConnection(sectorId: number | undefined) {
  return useQuery({
    queryKey: connectionKey(sectorId ?? 0),
    queryFn: () => api<Connection>(`/sectors/${sectorId}/connection`),
    enabled: sectorId !== undefined,
  })
}

export function useConnect(sectorId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => api<Connection>(`/sectors/${sectorId}/connection`, { method: 'POST' }),
    onSuccess: (connection) => {
      queryClient.setQueryData(connectionKey(sectorId), connection)
      return queryClient.invalidateQueries({ queryKey: ['sectors'], exact: true })
    },
  })
}

export function useDisconnect(sectorId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => api<Connection>(`/sectors/${sectorId}/connection`, { method: 'DELETE' }),
    onSuccess: (connection) => {
      queryClient.setQueryData(connectionKey(sectorId), connection)
      return queryClient.invalidateQueries({ queryKey: ['sectors'], exact: true })
    },
  })
}

export function qrCodeUrl(sectorId: number, version: number) {
  return `/api/sectors/${sectorId}/connection/qr.png?v=${version}`
}
