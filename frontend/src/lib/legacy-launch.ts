import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'

// Tela Configurações › Sistema legado (spec #410, lote fase 1), sobre a API da #419.
// Os grupos do andamento somam todos os lançamentos: waitingRetry são os erros
// passageiros, que ainda voltam sozinhos; failed é o que espera o Tentar de novo.
export type LegacyLaunchError = {
  ticketId: number
  protocol: string
  contact: string
  organization: string
  reason: string
  // mapping_missing é o erro de de-para, que nunca chega ao robô: a tela mostra
  // "—" nas tentativas. unavailable e unknown_result mostram "Xª de maxAttempts"
  // enquanto voltam sozinhos.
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
  // Maior tentativa entre os lançamentos que ainda voltam sozinhos, para a
  // legenda "Xª de 5". Quem já gastou a 5ª espera o Tentar de novo e não conta.
  waitingRetryAttempt: number
  errors: LegacyLaunchError[]
  paused: LegacyLaunchPause | null
}

export type LegacyLaunchBatchCount = { since: string; count: number }
export type LegacyLaunchBatchResult = { since: string; created: number }

const legacyLaunchKey = ['legacy-launch']

// O andamento se atualiza sozinho enquanto a tela estiver aberta: uma pergunta a
// cada 5 segundos, sem tela de carregamento entre uma e outra.
const statusKey = [...legacyLaunchKey, 'status']

export function useLegacyLaunchStatus() {
  return useQuery({
    queryKey: statusKey,
    queryFn: () => api<LegacyLaunchStatus>('/legacy-launch/status'),
    refetchInterval: 5000,
    // O aviso de rede aparece na hora, sem as três tentativas automáticas.
    retry: false,
    placeholderData: keepPreviousData,
  })
}

const batchCountKey = (since: string) => [...legacyLaunchKey, 'batch', since]

// Quantos chamados o lote pegaria com a data escolhida, para a tela mostrar antes
// de confirmar. Sem data, não pergunta nada.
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

// Tentar de novo: o chamado volta para A lançar e o robô é acordado.
export function useRetryLegacyLaunch() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (ticketId: number) =>
      api<void>(`/legacy-launch/${ticketId}/retry`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: legacyLaunchKey }),
  })
}
