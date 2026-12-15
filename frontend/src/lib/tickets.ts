import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import type { Role } from '@/lib/auth'

export type MessageType =
  | 'text'
  | 'image'
  | 'video'
  | 'audio'
  | 'document'
  | 'contact'
  | 'sticker'
  | 'unsupported'
  | 'media_unavailable'

export type TicketStatus = 'queued' | 'in_progress' | 'pending' | 'closed'

export type TicketSummary = {
  id: number
  protocol: string
  status: TicketStatus
  arrivedAt: string
  assignedAt: string | null
  contact: {
    id: number
    name: string
    phone: string | null
    registered: boolean
    photoVersion: string | null
  }
  organizationName: string | null
  municipalityName: string | null
  assignee: { id: number; name: string } | null
  readAt: string | null
  unreadCount: number
  lastMessage: {
    type: MessageType
    body: string | null
    origin: 'customer' | 'agent' | 'phone'
    sentAt: string
    hidden?: boolean
    contactName?: string | null
  } | null
}

export type MergedInto = { id: number; protocol: string; status: TicketStatus }

export const ticketPath = (ticket: { id: number; status: TicketStatus }) =>
  ticket.status === 'closed' ? `/atendimentos/${ticket.id}` : `/chamados/${ticket.id}`

export type PendingTicket = {
  id: number
  protocol: string
  contact: {
    id: number
    name: string
    phone: string | null
    registered: boolean
    photoVersion: string | null
  }
  organizationName: string | null
  municipalityName: string | null
  reason: string | null
  pendingBy: { id: number; name: string } | null
  pendingAt: string | null
  sector: { id: number; name: string }
}

export function pendingTicketsQuery(sectorId: number) {
  return {
    queryKey: pendingTicketsKey(sectorId),
    queryFn: () => api<PendingTicket[]>(`/sectors/${sectorId}/pending-tickets`),
  }
}

export function usePendingTickets(sectorId: number | undefined) {
  return useQuery({
    ...pendingTicketsQuery(sectorId ?? 0),
    enabled: sectorId !== undefined,
  })
}

export function parseTicketId(param: string | undefined) {
  return param !== undefined && /^[1-9]\d{0,14}$/.test(param) ? Number(param) : null
}

export type Workload = {
  id: number
  name: string
  role: Role
  active: boolean
  activeTickets: number
}

export const ticketsKey = (sectorId: number) => ['sectors', sectorId, 'tickets']
export const pendingTicketsKey = (sectorId: number) => ['sectors', sectorId, 'pending-tickets']
export const workloadKey = (sectorId: number) => ['sectors', sectorId, 'workload']

export const queueTicketsAllKey = ['sectors', 'all', 'tickets']
export const pendingTicketsAllKey = ['sectors', 'all', 'pending-tickets']

export type SectorTicketSummary = TicketSummary & { sector: { id: number; name: string } }

export const queueTicketsAllQuery = {
  queryKey: queueTicketsAllKey,
  queryFn: () => api<SectorTicketSummary[]>('/tickets/queue'),
}

export const pendingTicketsAllQuery = {
  queryKey: pendingTicketsAllKey,
  queryFn: () => api<PendingTicket[]>('/tickets/pending'),
}

export function invalidateQueueLists(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: queueTicketsAllKey }),
    queryClient.invalidateQueries({ queryKey: pendingTicketsAllKey }),
  ])
}

export const ticketsQuery = (sectorId: number) => ({
  queryKey: ticketsKey(sectorId),
  queryFn: () => api<TicketSummary[]>(`/sectors/${sectorId}/tickets`),
})

export function useMarkTicketRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (ticketId: number) => api<void>(`/tickets/${ticketId}/read`, { method: 'POST' }),
    onSuccess: async () => {
      await queryClient.cancelQueries({
        predicate: (query) => query.queryKey[0] === 'sectors' && query.queryKey[2] === 'tickets',
      })
      return queryClient.invalidateQueries({ queryKey: ['sectors'] })
    },
  })
}

export function useTickets(sectorId: number | undefined) {
  return useQuery({
    ...ticketsQuery(sectorId ?? 0),
    enabled: sectorId !== undefined,
  })
}

export function useWorkload(sectorId: number | undefined) {
  return useQuery({
    queryKey: workloadKey(sectorId ?? 0),
    queryFn: () => api<Workload[]>(`/sectors/${sectorId}/workload`),
    enabled: sectorId !== undefined,
  })
}

const mediaLabels: Record<Exclude<MessageType, 'text'>, string> = {
  image: 'Imagem',
  video: 'Vídeo',
  audio: 'Áudio',
  document: 'Documento',
  contact: 'Contato',
  sticker: 'Figurinha',
  unsupported: 'Tipo de mensagem não suportado',
  media_unavailable: 'Arquivo não pôde ser baixado',
}

export function lastMessagePreview(ticket: TicketSummary) {
  const message = ticket.lastMessage
  if (!message) {
    return 'Sem mensagens'
  }
  if (message.hidden) {
    return 'Mensagem excluída no XET'
  }
  const body =
    message.origin === 'agent'
      ? message.body?.replace(/^\*([^*\n]+:)\*(?:\n|$)/, '$1 ')
      : message.body
  const content =
    message.type === 'contact'
      ? `👤 ${message.contactName ?? 'Contato'}`
      : message.type === 'text'
        ? (body ?? '')
        : body
          ? `${mediaLabels[message.type]}: ${body}`
          : mediaLabels[message.type]
  return message.origin === 'phone' ? `Pelo celular: ${content}` : content
}

export type Assignee = { id: number; name: string }

export type OpenTicketInfo = {
  ticketId: number | null
  assignee: Assignee | null
}

type StartedConversation = {
  ticketId: number
  existing: boolean
  assignee: Assignee | null
}

export type OpenTicketState =
  | { kind: 'none' }
  | { kind: 'mine'; ticketId: number }
  | { kind: 'queued'; ticketId: number }
  | { kind: 'other'; ticketId: number; assigneeName: string }

export const openTicketNotice = 'O contato já tem um chamado aberto no setor.'
export const openTicketWithNotice = (name: string) =>
  `O contato já tem um chamado aberto com ${name}.`

export function openTicketState(ticket: OpenTicketInfo, userId: number): OpenTicketState {
  if (ticket.ticketId === null) {
    return { kind: 'none' }
  }
  if (ticket.assignee === null) {
    return { kind: 'queued', ticketId: ticket.ticketId }
  }
  if (ticket.assignee.id === userId) {
    return { kind: 'mine', ticketId: ticket.ticketId }
  }
  return { kind: 'other', ticketId: ticket.ticketId, assigneeName: ticket.assignee.name }
}

export function openTicketOf(sectorId: number, contactId: number) {
  return api<OpenTicketInfo>(`/sectors/${sectorId}/contacts/${contactId}/open-ticket`)
}

export const defaultTicketPath = (ticketId: number) => `/chamados/${ticketId}`

export function useBeforeNewConversation(
  ticketPath: (ticketId: number) => string = defaultTicketPath,
) {
  const navigate = useNavigate()
  return useCallback(
    async (sectorId: number, contactId: number, userId: number): Promise<boolean> => {
      const state = openTicketState(await openTicketOf(sectorId, contactId), userId)
      if (state.kind === 'none') {
        return true
      }
      if (state.kind === 'other') {
        toast(openTicketWithNotice(state.assigneeName))
        return false
      }
      toast(openTicketNotice)
      void navigate(ticketPath(state.ticketId))
      return false
    },
    [navigate, ticketPath],
  )
}

export function useStartConversation(sectorId: number | undefined) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { contactId: number; requestId: string; body: string }) => {
      if (sectorId === undefined) {
        throw new Error('Escolha um setor.')
      }
      return api<StartedConversation>(`/sectors/${sectorId}/conversations`, {
        method: 'POST',
        body: { contactId: input.contactId, clientRequestId: input.requestId, body: input.body },
      })
    },
    onSettled: () =>
      sectorId === undefined
        ? undefined
        : Promise.all([
            queryClient.invalidateQueries({ queryKey: ticketsKey(sectorId) }),
            queryClient.invalidateQueries({ queryKey: workloadKey(sectorId) }),
            invalidateQueueLists(queryClient),
          ]),
  })
}
