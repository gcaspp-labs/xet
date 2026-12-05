import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { ticketKey } from '@/lib/conversation'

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

// A chave do lançamento automático e a pausa por falhas seguidas. A chave e a
// pausa são separadas: mudar a chave não mexe na pausa, e só "Retomar
// lançamentos" (resume) limpa a pausa e a contagem.
export type LegacyLaunchSettings = {
  automaticEnabled: boolean
  paused: boolean
  pausedReason: string | null
  consecutiveFailures: number
}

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

// Tentar de novo: o chamado volta para A lançar e o robô é acordado. Na ficha
// do atendimento (#421) a situação vem no detalhe do chamado, que também é
// atualizado.
export function useRetryLegacyLaunch() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (ticketId: number) =>
      api<void>(`/legacy-launch/${ticketId}/retry`, { method: 'POST' }),
    onSuccess: (_data, ticketId) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: legacyLaunchKey }),
        queryClient.invalidateQueries({ queryKey: ticketKey(ticketId), exact: true }),
      ]),
  })
}

const settingsKey = [...legacyLaunchKey, 'settings']

// A mesma consulta da chave e da pausa é usada pela tela e pelo sino do
// administrador (#422): o item de pausa precisa do mesmo estado, sem uma cópia.
export const legacyLaunchSettingsQuery = {
  queryKey: settingsKey,
  queryFn: () => api<LegacyLaunchSettings>('/legacy-launch-settings'),
}

// A chave do automático e a pausa. A tela mostra o estado real da chave mesmo
// durante a pausa: as duas coisas são separadas.
export function useLegacyLaunchSettings() {
  return useQuery({ ...legacyLaunchSettingsQuery, retry: false })
}

// Liga e desliga a chave na hora; com resume, limpa a pausa e a contagem.
export function useUpdateLegacyLaunchSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { automaticEnabled?: boolean; resume?: boolean }) =>
      api<LegacyLaunchSettings>('/legacy-launch-settings', { method: 'PUT', body: input }),
    // A chave muda na tela na hora; se o servidor recusar, volta ao estado anterior.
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
