import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { closedTicketsKey } from '@/lib/closed-tickets'
import { dashboardKey } from '@/lib/dashboard'
import { historyKey, ticketKey } from '@/lib/conversation'
import { pendingTicketsKey, ticketsKey, workloadKey } from '@/lib/tickets'

// Situação do lançamento no legado do atendimento que pode receber a mesclagem (#682, spec #681).
// "sending" é a reserva do robô agora; "none" é o destino sem linha em legacy_launches.
export type MergeTargetLaunch = {
  status: 'launched' | 'pending' | 'failed' | 'sending' | 'none'
  legacyNumber: string | null
  launchedAt: string | null
  errorReason: string | null
}

// Atendimento encerrado que pode receber a mesclagem de um chamado novo (#682, spec #681): o que a
// janela do × da Fila mostra (#683) e a lista de escolha depois de assumir (#684).
export type MergeTarget = {
  id: number
  protocol: string
  closedAt: string | null
  subject: string | null
  modules: string[]
  assigneeName: string | null
  launch: MergeTargetLaunch
}

// Resposta da mesclagem: o atendimento encerrado que recebeu a conversa, que a tela abre em
// /atendimentos/<id>, e o chamado novo, que ficou Mesclado (#682).
export type MergeIntoClosedResult = {
  id: number
  protocol: string
  status: 'closed'
  mergedTicketId: number
  mergedTicketProtocol: string
}

// Atendimentos encerrados que podem receber a mesclagem do chamado novo (#682, spec #681).
export const mergeTargetsKey = (ticketId: number) => ['merge-targets', ticketId]

export function useMergeTargets(ticketId: number, enabled: boolean) {
  return useQuery({
    queryKey: mergeTargetsKey(ticketId),
    queryFn: () => api<MergeTarget[]>(`/tickets/${ticketId}/merge-targets`),
    enabled,
    // 403 e 409 são respostas definitivas (chamado encerrado, pendente ou sem acesso): repetir só
    // segura a janela por vários segundos com o mesmo erro.
    retry: false,
  })
}

// Mescla o chamado novo num atendimento já encerrado do mesmo contato e setor (#684, spec #681).
// Depois de assumir, o destino é o escolhido na lista (`via: "assigned"`); o chamado novo fica
// Mesclado e nada é reenviado ao 4R.
export function useMergeIntoClosed(ticketId: number, sectorId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { targetTicketId: number; via: 'queue' | 'assigned' }) =>
      api<MergeIntoClosedResult>(`/tickets/${ticketId}/merge-into-closed`, {
        method: 'POST',
        body: input,
      }),
    // As listas e a ficha recarregam em segundo plano; a janela fecha e abre a ficha do destino
    // sem esperar as recargas (uma delas já responderia 409 com o chamado mesclado).
    onSuccess: (merged) => {
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ticketKey(ticketId) }),
        queryClient.invalidateQueries({ queryKey: ticketsKey(sectorId) }),
        queryClient.invalidateQueries({ queryKey: pendingTicketsKey(sectorId) }),
        queryClient.invalidateQueries({ queryKey: workloadKey(sectorId) }),
        queryClient.invalidateQueries({ queryKey: dashboardKey }),
        queryClient.invalidateQueries({ queryKey: closedTicketsKey }),
        queryClient.invalidateQueries({ queryKey: historyKey }),
        queryClient.invalidateQueries({ queryKey: ticketKey(merged.id) }),
      ])
    },
  })
}
