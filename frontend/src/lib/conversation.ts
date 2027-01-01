import {
  type QueryClient,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { api, ApiError } from '@/lib/api'
import type { FormSubject } from '@/lib/closing'
import type { ClosureKind } from '@/lib/format'
import { pageParams, type Page, type PageRequest } from '@/lib/paging'
import type { User } from '@/lib/auth'
import { closedTicketsKey, type TicketChannel } from '@/lib/closed-tickets'
import { dashboardKey } from '@/lib/dashboard'
import {
  invalidateQueueLists,
  type MergedInto,
  type MessageType,
  pendingTicketsKey,
  ticketsKey,
  workloadKey,
} from '@/lib/tickets'

export const maxFileSize = 16 * 1024 * 1024

export type MessageStatus = 'pending' | 'sent' | 'delivered' | 'read' | 'failed'

export type TicketDetail = {
  id: number
  protocol: string
  status: 'queued' | 'in_progress' | 'pending' | 'closed'
  channel: TicketChannel
  sector: { id: number; name: string }
  arrivedAt: string
  assignedAt: string | null
  startedAt: string
  endedAt: string | null
  closedAt: string | null
  subject: string | null
  resolution: string | null
  contact: {
    id: number
    name: string
    phone: string | null
    registered: boolean
    photoVersion: string | null
  }
  organization: { id: number; name: string; municipality: { id: number; name: string } } | null
  assignee: { id: number; name: string } | null
  closedBy: { id: number; name: string } | null
  closureType: ClosureKind | null
  classification: { id: number; name: string; active: boolean } | null
  mergedInto?: MergedInto | null
  pending: { reason: string; by: { id: number; name: string }; at: string } | null
  pendingTickets?: PendingChoice[]
  canMergeIntoPending?: boolean
  previous: {
    id: number
    protocol: string
    sectorName: string
    subject: string | null
    resolution: string | null
    closedByName: string | null
    reason: string | null
  } | null
  next: { protocol: string; sectorName: string; reason: string | null } | null
  legacyLaunch: LegacyLaunch | null
}

export type LegacyLaunch = {
  status: 'pending' | 'launched' | 'failed' | 'manual'
  legacyNumber: string | null
  launchedAt: string | null
  errorReason: string | null
  markedBy: { id: number; name: string } | null
  markedAt: string | null
}

export type PendingChoice = {
  id: number
  protocol: string
  reason: string
  by: { id: number; name: string }
  at: string
}

export type MergeTargetLaunch = {
  status: 'launched' | 'manual' | 'pending' | 'failed' | 'sending' | 'none'
  legacyNumber: string | null
  launchedAt: string | null
  errorReason: string | null
}

export type MergeTarget = {
  id: number
  protocol: string
  kind: 'closed' | 'pending'
  sortAt: string
  closedAt: string | null
  pendingAt: string | null
  reason: string | null
  pendingByName: string | null
  subject: string | null
  resolution: string | null
  modules: string[]
  assigneeName: string | null
  launch: MergeTargetLaunch
}

export type MergeIntoClosedResult = {
  id: number
  protocol: string
  status: 'closed' | 'pending'
  mergedTicketId: number
  mergedTicketProtocol: string
}

export type Message = {
  id: number
  ticketId: number
  direction: 'inbound' | 'outbound'
  origin: 'customer' | 'agent' | 'phone'
  type: MessageType
  body: string | null
  status: MessageStatus | null
  failureReason: string | null
  clientRequestId: string | null
  sentAt: string
  author: { id: number; name: string } | null
  media: {
    id: number
    mimeType: string
    fileName: string | null
    sizeBytes: number
    durationSeconds: number | null
  } | null
  reactions: MessageReactions
  quote: MessageQuote | null
  editedAt: string | null
  deletion: {
    at: string
    scope: 'everyone' | 'local'
    origin: 'customer' | 'agent' | 'phone'
  } | null
  contactCards: ContactCard[] | null
  preview: MessagePreview | null
  transcription: MessageTranscription | null
  forwarded: boolean
  forwardedFrequently: boolean
}

export type MessageTranscription = {
  status: 'none' | 'pending' | 'processing' | 'done' | 'failed' | 'too_long'
  text: string | null
}

export type MessagePreview = {
  url: string
  title: string
  description: string | null
  thumbnailMediaId: number | null
}

export type ContactCard = {
  name: string
  organization: string | null
  phones: { phone: string; whatsAppId: string | null }[]
}

export type MessageQuote = {
  messageId: number | null
  type: MessageType | null
  text: string | null
}

export type MessageReactions = {
  customer: { emoji: string; at: string } | null
  sector: {
    emoji: string
    at: string
    by: { id: number; name: string } | null
    viaPhone: boolean
  } | null
}

export type HistoryMatch = {
  field: 'message' | 'transcription' | 'subject' | 'resolution'
  excerpt: string
}

export type HistoryEntry = {
  id: number
  protocol: string
  status: 'queued' | 'in_progress' | 'pending' | 'closed'
  channel: TicketChannel
  closureType: ClosureKind | null
  sectorName: string
  arrivedAt: string
  closedAt: string | null
  subject: string | null
  resolution: string | null
  contactName: string
  organizationName: string | null
  municipalityName: string | null
  assigneeName: string | null
  match: HistoryMatch | null
}

export type HistoryFilter = { resolved?: boolean; exclude?: number }

function historyParams(
  request: PageRequest<HistorySort>,
  filter?: HistoryFilter,
): Record<string, string> {
  const params = pageParams(request)
  if (filter?.resolved) {
    params.resolved = '1'
    if (filter.exclude !== undefined) params.exclude = String(filter.exclude)
  }
  return params
}

export type AssignmentLog = {
  id: number
  action:
    | 'ticket_started'
    | 'ticket_assigned'
    | 'ticket_transferred_user'
    | 'ticket_returned'
    | 'ticket_pending'
    | 'ticket_resumed'
    | 'ticket_merged'
    | 'ticket_resumed_by_merge'
    | 'ticket_closed_by_merge'
    | 'ticket_received_closed_merge'
    | 'ticket_received_pending_merge'
    | 'ticket_closed'
    | 'ticket_transferred_sector'
    | 'ticket_cancelled'
    | 'ticket_corrected'
  createdAt: string
  actor: { id: number; name: string } | null
  fromName: string | null
  toName: string | null
  toSectorName: string | null
  fromSectorName: string | null
  reason: string | null
  mergedProtocol?: string | null
}

export const ticketKey = (ticketId: number) => ['tickets', ticketId]
export const messagesKey = (ticketId: number) => ['tickets', ticketId, 'messages']
const assignmentsKey = (ticketId: number) => ['tickets', ticketId, 'assignments']
const closingFormKey = (ticketId: number) => ['tickets', ticketId, 'closing-form']
const modulesKey = (ticketId: number) => ['tickets', ticketId, 'modules']
const correctionsKey = (ticketId: number) => ['tickets', ticketId, 'corrections']
const transferSectorsKey = (ticketId: number) => ['tickets', ticketId, 'transfer-sectors']
export const historyKey = ['history']

export function newRequestId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export function useTicket(ticketId: number, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ticketKey(ticketId),
    queryFn: () => api<TicketDetail>(`/tickets/${ticketId}`),
    retry: (failureCount, error) =>
      !(error instanceof ApiError && (error.status === 404 || error.status === 403)) &&
      failureCount < 3,
  })
}

export function useMessages(ticketId: number) {
  return useQuery({
    queryKey: messagesKey(ticketId),
    queryFn: () => api<Message[]>(`/tickets/${ticketId}/messages`),
  })
}

export type MessageChange = {
  id: number
  kind: 'original' | 'edit' | 'deletion'
  origin: 'customer' | 'agent' | 'phone'
  author: { id: number; name: string } | null
  body: string | null
  scope: 'everyone' | 'local' | null
  at: string
}

export function useMessageChanges(ticketId: number, messageId: number) {
  return useQuery({
    queryKey: [...messagesKey(ticketId), messageId, 'changes'],
    queryFn: () => api<MessageChange[]>(`/messages/${messageId}/changes`),
  })
}

export function useAssignments(ticketId: number) {
  return useQuery({
    queryKey: assignmentsKey(ticketId),
    queryFn: () => api<AssignmentLog[]>(`/tickets/${ticketId}/assignments`),
  })
}

export type HistorySort = 'protocol' | 'arrived' | 'contact' | 'sector' | 'assignee' | 'status'
export const defaultHistoryRequest: PageRequest<HistorySort> = {
  page: 1,
  sort: 'arrived',
  direction: 'desc',
}

export function useContactHistory(
  contactId: number | undefined,
  request = defaultHistoryRequest,
  filter?: HistoryFilter,
) {
  return useQuery({
    queryKey: [...historyKey, 'contact', contactId, request, filter],
    queryFn: () =>
      api<Page<HistoryEntry>>(
        `/contacts/${contactId}/tickets?${new URLSearchParams(historyParams(request, filter))}`,
      ),
    enabled: contactId !== undefined,
  })
}

export function useContactHistoryPages(
  contactId: number | undefined,
  search: string,
  request = defaultHistoryRequest,
  filter?: HistoryFilter,
) {
  return useInfiniteQuery({
    queryKey: [...historyKey, 'contact', contactId, 'pages', search, request, filter],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => {
      const params = historyParams({ ...request, page: pageParam }, filter)
      if (search) params.q = search
      return api<Page<HistoryEntry>>(
        `/contacts/${contactId}/tickets?${new URLSearchParams(params)}`,
      )
    },
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((total, page) => total + page.items.length, 0)
      return loaded < last.total && last.items.length > 0 ? last.page + 1 : undefined
    },
    enabled: contactId !== undefined,
    gcTime: 0,
  })
}

export function useOrganizationHistory(
  organizationId: number | undefined,
  request = defaultHistoryRequest,
  filter?: HistoryFilter,
) {
  return useQuery({
    queryKey: [...historyKey, 'organization', organizationId, request, filter],
    queryFn: () =>
      api<Page<HistoryEntry>>(
        `/organizations/${organizationId}/tickets?${new URLSearchParams(historyParams(request, filter))}`,
      ),
    enabled: organizationId !== undefined,
  })
}

export type SentMessage = { id: number; status: MessageStatus; failureReason: string | null }

export type Outgoing = {
  ticketId: number
  userId: number
  requestId: string
  body: string
  file: File | null
  voice?: Blob
  quotedMessageId?: number
}

function recordingName(blob: Blob) {
  const ext = blob.type.includes('mp4') ? 'm4a' : blob.type.includes('ogg') ? 'ogg' : 'webm'
  return `gravacao.${ext}`
}

export function sendMessage({ ticketId, requestId, body, file, voice, quotedMessageId }: Outgoing) {
  if (voice) {
    const form = new FormData()
    form.append('clientRequestId', requestId)
    if (quotedMessageId !== undefined) form.append('quotedMessageId', String(quotedMessageId))
    form.append('voice', voice, recordingName(voice))
    return api<SentMessage>(`/tickets/${ticketId}/messages`, { method: 'POST', body: form })
  }
  if (!file) {
    return api<SentMessage>(`/tickets/${ticketId}/messages`, {
      method: 'POST',
      body: { clientRequestId: requestId, body, quotedMessageId },
    })
  }
  const form = new FormData()
  form.append('clientRequestId', requestId)
  if (quotedMessageId !== undefined) form.append('quotedMessageId', String(quotedMessageId))
  form.append('caption', body)
  form.append('file', file)
  return api<SentMessage>(`/tickets/${ticketId}/messages`, { method: 'POST', body: form })
}

export function useSendMessage() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: sendMessage,
    onSettled: (_sent, _error, { ticketId }) =>
      queryClient.invalidateQueries({ queryKey: messagesKey(ticketId) }),
  })
}

export function useSendContact(ticketId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      requestId,
      contactId,
      quotedMessageId,
    }: {
      requestId: string
      contactId: number
      quotedMessageId?: number
    }) =>
      api<SentMessage>(`/tickets/${ticketId}/messages/contact`, {
        method: 'POST',
        body: { clientRequestId: requestId, contactId, quotedMessageId },
      }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: messagesKey(ticketId) }),
  })
}

export function useRetryMessage(ticketId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (messageId: number) =>
      api<SentMessage>(`/messages/${messageId}/retry`, { method: 'POST' }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: messagesKey(ticketId) }),
  })
}

export const senderPrefix = /^\*([^*\n]+:)\*(?:\n|$)/

export function canReactTo(message: Message) {
  return (
    message.direction === 'inbound' ||
    (message.status !== null && ['sent', 'delivered', 'read'].includes(message.status))
  )
}

export function canQuoteMessage(message: Message) {
  return canReactTo(message) && message.type !== 'unsupported'
}

export function isHiddenByXet(message: Message) {
  return message.deletion?.origin === 'agent'
}

export const messageChangesId = (messageId: number) => `message-changes-${messageId}`

export function changesLabel(message: Message) {
  return message.editedAt && message.deletion
    ? 'Ver versões e exclusão'
    : message.deletion
      ? 'Ver exclusão'
      : 'Ver versões'
}

const editWindowMs = 15 * 60 * 1000
const revokeWindowMs = 48 * 60 * 60 * 1000

const editableTypes: MessageType[] = ['text', 'image', 'video', 'document']

export type MessageChanges = {
  edit: boolean
  deleteForEveryone: boolean
  deleteForMe: boolean
  offerDeleteForEveryone: boolean
  note: string | null
}

type MessageEligibility =
  | { state: 'unavailable' }
  | { state: 'pending' }
  | { state: 'failed' }
  | { state: 'sent'; sentAt: number; editable: boolean }

function messageEligibility(message: Message): MessageEligibility {
  if (message.direction !== 'outbound' || message.origin !== 'agent' || message.deletion) {
    return { state: 'unavailable' }
  }
  if (message.status === null || message.status === 'pending') {
    return { state: 'pending' }
  }
  if (message.status === 'failed') {
    return { state: 'failed' }
  }
  return {
    state: 'sent',
    sentAt: Date.parse(message.sentAt),
    editable: editableTypes.includes(message.type),
  }
}

export function messageChanges(message: Message, now = Date.now()): MessageChanges | null {
  const eligibility = messageEligibility(message)
  if (eligibility.state === 'unavailable') return null
  if (eligibility.state === 'pending') {
    return {
      edit: false,
      deleteForEveryone: false,
      deleteForMe: false,
      offerDeleteForEveryone: false,
      note: 'Mensagem em envio. Edição e exclusão indisponíveis.',
    }
  }
  if (eligibility.state === 'failed') {
    return {
      edit: false,
      deleteForEveryone: false,
      deleteForMe: true,
      offerDeleteForEveryone: false,
      note: 'Mensagem com falha só pode ser excluída para mim.',
    }
  }
  const age = now - eligibility.sentAt
  const edit = eligibility.editable && age < editWindowMs
  const deleteForEveryone = age < revokeWindowMs
  let note: string | null = null
  if (!eligibility.editable) {
    note =
      message.type === 'contact'
        ? 'Contato não pode ser editado.'
        : message.type === 'audio'
          ? 'Áudio não pode ser editado.'
          : 'Esta mensagem não pode ser editada.'
  } else if (!edit) {
    note = deleteForEveryone
      ? 'Prazo de edição encerrado.'
      : 'Prazos de edição e de exclusão para todos encerrados. Ainda é possível excluir para mim.'
  } else if (!deleteForEveryone) {
    note = 'Prazo para excluir para todos encerrado. Ainda é possível excluir para mim.'
  }
  return {
    edit,
    deleteForEveryone,
    deleteForMe: true,
    offerDeleteForEveryone: true,
    note,
  }
}

const maxTimerDelayMs = 2 ** 31 - 1

function messageDeadlines(message: Message, now: number) {
  const eligibility = messageEligibility(message)
  if (eligibility.state !== 'sent' || !Number.isFinite(eligibility.sentAt)) return []
  const deadlines: number[] = []
  if (eligibility.editable && eligibility.sentAt + editWindowMs > now) {
    deadlines.push(eligibility.sentAt + editWindowMs)
  }
  if (eligibility.sentAt + revokeWindowMs > now) {
    deadlines.push(eligibility.sentAt + revokeWindowMs)
  }
  return deadlines
}

export function useLiveMessageChanges(message: Message, active: boolean): MessageChanges | null {
  const [, setVersion] = useState(0)
  useEffect(() => {
    if (!active) return
    let timer: number | undefined
    const clear = () => {
      if (timer !== undefined) {
        window.clearTimeout(timer)
        timer = undefined
      }
    }
    const schedule = () => {
      clear()
      const now = Date.now()
      const next = messageDeadlines(message, now).sort((a, b) => a - b)[0]
      if (next === undefined) return
      timer = window.setTimeout(
        () => {
          timer = undefined
          setVersion((version) => version + 1)
          schedule()
        },
        Math.min(next - now, maxTimerDelayMs),
      )
    }
    const refresh = () => {
      if (document.visibilityState !== 'visible') return
      setVersion((version) => version + 1)
      schedule()
    }
    schedule()
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clear()
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [active, message])
  return messageChanges(message)
}

export const messageMenuId = (messageId: number) => `message-actions-${messageId}`

export function editableText(message: Message) {
  const body = message.body ?? ''
  const prefix = body.match(/^\*([^*\n]+:)\*(?:\n|$)/)
  return prefix ? body.slice(prefix[0].length) : body
}

export function useEditMessage(ticketId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      messageId,
      requestId,
      body,
    }: {
      messageId: number
      requestId: string
      body: string
    }) =>
      api<{ id: number }>(`/messages/${messageId}/edit`, {
        method: 'POST',
        body: { clientRequestId: requestId, body },
      }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: messagesKey(ticketId) }),
  })
}

export function useDeleteMessage(ticketId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      messageId,
      requestId,
      scope,
    }: {
      messageId: number
      requestId: string
      scope: 'everyone' | 'local'
    }) =>
      api<{ id: number }>(`/messages/${messageId}/delete`, {
        method: 'POST',
        body: { clientRequestId: requestId, scope },
      }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: messagesKey(ticketId) }),
  })
}

export function useReactToMessage(ticketId: number) {
  const queryClient = useQueryClient()
  const key = messagesKey(ticketId)
  const setSector = (messageId: number, sector: MessageReactions['sector']) =>
    queryClient.setQueryData<Message[]>(key, (list) =>
      list?.map((m) => (m.id === messageId ? { ...m, reactions: { ...m.reactions, sector } } : m)),
    )
  return useMutation({
    mutationFn: ({ messageId, emoji }: { messageId: number; emoji: string; actor: User }) =>
      api<{ emoji: string | null }>(`/messages/${messageId}/reaction`, {
        method: 'PUT',
        body: { emoji },
      }),
    onMutate: async ({ messageId, emoji, actor }) => {
      await queryClient.cancelQueries({ queryKey: key })
      const before =
        queryClient.getQueryData<Message[]>(key)?.find((m) => m.id === messageId)?.reactions
          .sector ?? null
      setSector(
        messageId,
        before?.emoji === emoji
          ? null
          : {
              emoji,
              at: new Date().toISOString(),
              by: { id: actor.id, name: actor.name },
              viaPhone: false,
            },
      )
      return { before }
    },
    onError: (error, { messageId }, context) => {
      setSector(messageId, context?.before ?? null)
      toast.error(
        error instanceof ApiError
          ? error.message
          : 'Não foi possível enviar a reação. Tente de novo.',
      )
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  })
}

export function useTranscribeMessage(ticketId: number) {
  const queryClient = useQueryClient()
  const key = messagesKey(ticketId)
  return useMutation({
    mutationFn: (messageId: number) =>
      api<MessageTranscription>(`/messages/${messageId}/transcribe`, { method: 'POST' }),
    onSuccess: (transcription, messageId) => {
      queryClient.setQueryData<Message[]>(key, (list) =>
        list?.map((m) => (m.id === messageId ? { ...m, transcription } : m)),
      )
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError
          ? error.message
          : 'Não foi possível transcrever o áudio. Tente de novo.',
      )
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  })
}

export function useAssignFromTicket(ticketId: number, sectorId: number | undefined) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => api<void>(`/tickets/${ticketId}/assign`, { method: 'POST' }),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ticketKey(ticketId), exact: true }),
        queryClient.invalidateQueries({ queryKey: assignmentsKey(ticketId) }),
        sectorId !== undefined && queryClient.invalidateQueries({ queryKey: ticketsKey(sectorId) }),
        sectorId !== undefined &&
          queryClient.invalidateQueries({ queryKey: workloadKey(sectorId) }),
        invalidateQueueLists(queryClient),
      ]),
  })
}

export function useAssignTicket() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ ticketId }: { ticketId: number; sectorId: number }) =>
      api<void>(`/tickets/${ticketId}/assign`, { method: 'POST' }),
    onSettled: (_data, _error, { ticketId, sectorId }) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ticketsKey(sectorId) }),
        queryClient.invalidateQueries({ queryKey: workloadKey(sectorId) }),
        queryClient.invalidateQueries({ queryKey: ticketKey(ticketId), exact: true }),
        queryClient.invalidateQueries({ queryKey: assignmentsKey(ticketId) }),
        invalidateQueueLists(queryClient),
      ]),
  })
}

export function useTransferTicket(ticketId: number, sectorId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (assigneeId: number) =>
      api<void>(`/tickets/${ticketId}/transfer`, { method: 'POST', body: { assigneeId } }),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ticketKey(ticketId), exact: true }),
        queryClient.invalidateQueries({ queryKey: assignmentsKey(ticketId) }),
        queryClient.invalidateQueries({ queryKey: ticketsKey(sectorId) }),
        queryClient.invalidateQueries({ queryKey: workloadKey(sectorId) }),
        invalidateQueueLists(queryClient),
      ]),
  })
}

export function useReturnTicket(ticketId: number, sectorId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => api<void>(`/tickets/${ticketId}/return`, { method: 'POST' }),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ticketKey(ticketId), exact: true }),
        queryClient.invalidateQueries({ queryKey: assignmentsKey(ticketId) }),
        queryClient.invalidateQueries({ queryKey: ticketsKey(sectorId) }),
        queryClient.invalidateQueries({ queryKey: workloadKey(sectorId) }),
        invalidateQueueLists(queryClient),
      ]),
  })
}

function invalidateTicketChange(queryClient: QueryClient, ticketId: number, sectorId: number) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ticketKey(ticketId), exact: true }),
    queryClient.invalidateQueries({ queryKey: assignmentsKey(ticketId) }),
    queryClient.invalidateQueries({ queryKey: ticketsKey(sectorId) }),
    queryClient.invalidateQueries({ queryKey: pendingTicketsKey(sectorId) }),
    queryClient.invalidateQueries({ queryKey: workloadKey(sectorId) }),
    invalidateQueueLists(queryClient),
  ])
}

export function useMarkPending(ticketId: number, sectorId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (reason: string) =>
      api<void>(`/tickets/${ticketId}/pending`, { method: 'POST', body: { reason } }),
    onSettled: () => invalidateTicketChange(queryClient, ticketId, sectorId),
  })
}

export function useResumeTicket() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ ticketId }: { ticketId: number; sectorId: number }) =>
      api<void>(`/tickets/${ticketId}/resume`, { method: 'POST' }),
    onSettled: (_data, _error, { ticketId, sectorId }) =>
      invalidateTicketChange(queryClient, ticketId, sectorId),
  })
}

export function useResumePending(ticketId: number, sectorId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (pendingTicketId: number) =>
      api<{ id: number; protocol: string }>(`/tickets/${ticketId}/resume-pending`, {
        method: 'POST',
        body: { pendingTicketId },
      }),
    onSettled: () => invalidateTicketChange(queryClient, ticketId, sectorId),
    onSuccess: (resumed) => queryClient.invalidateQueries({ queryKey: ticketKey(resumed.id) }),
  })
}

export function useMergeIntoPending(ticketId: number, sectorId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (pendingTicketId: number) =>
      api<{ id: number; protocol: string }>(`/tickets/${ticketId}/merge-into-pending`, {
        method: 'POST',
        body: { pendingTicketId },
      }),
    onSettled: () => invalidateTicketChange(queryClient, ticketId, sectorId),
    onSuccess: (merged) => queryClient.invalidateQueries({ queryKey: ticketKey(merged.id) }),
  })
}

export const mergeTargetsKey = (ticketId: number) => ['merge-targets', ticketId]
export const mergeTargetsPrefix = ['merge-targets']

export function useMergeTargets(ticketId: number, enabled: boolean) {
  return useQuery({
    queryKey: mergeTargetsKey(ticketId),
    queryFn: () => api<MergeTarget[]>(`/tickets/${ticketId}/merge-targets`),
    enabled,
    retry: false,
  })
}

export function useMergeIntoClosed(ticketId: number, sectorId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: {
      targetTicketId: number
      targetKind: 'closed' | 'pending'
      via: 'queue' | 'assigned'
      resolution?: string
    }) =>
      api<MergeIntoClosedResult>(`/tickets/${ticketId}/merge-into-closed`, {
        method: 'POST',
        body: input,
      }),
    onSuccess: (merged) => {
      void Promise.all([
        invalidateTicketChange(queryClient, ticketId, sectorId),
        queryClient.invalidateQueries({ queryKey: dashboardKey }),
        queryClient.invalidateQueries({ queryKey: closedTicketsKey }),
        queryClient.invalidateQueries({ queryKey: historyKey }),
        queryClient.invalidateQueries({ queryKey: ticketKey(merged.id) }),
      ])
    },
  })
}

export type ClosingForm = {
  modules: { id: number; name: string }[]
  subjects: FormSubject[]
  classifications: { id: number; name: string }[]
  contactModuleIds: number[]
  organization: { id: number; name: string; municipality: { id: number; name: string } } | null
  startedAt: string
}

export type ClosingInput = {
  subject: string
  resolution: string
  moduleIds: number[]
  organizationId: number
  classificationId?: number | null
  startedAt?: string
  endedAt?: string
  addSubject?: boolean
  addSolution?: boolean
  subjectModuleId?: number
  solutionModuleId?: number
}

export function useClosingForm(ticketId: number, enabled: boolean) {
  return useQuery({
    queryKey: closingFormKey(ticketId),
    queryFn: () => api<ClosingForm>(`/tickets/${ticketId}/closing-form`),
    enabled,
  })
}

export function useTicketModules(ticketId: number, enabled: boolean) {
  return useQuery({
    queryKey: modulesKey(ticketId),
    queryFn: () => api<{ id: number; name: string }[]>(`/tickets/${ticketId}/modules`),
    enabled,
  })
}

export function useCloseTicket(ticketId: number, sectorId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: ClosingInput) =>
      api<void>(`/tickets/${ticketId}/close`, { method: 'POST', body }),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ticketKey(ticketId) }),
        queryClient.invalidateQueries({ queryKey: ticketsKey(sectorId) }),
        queryClient.invalidateQueries({ queryKey: workloadKey(sectorId) }),
        queryClient.invalidateQueries({ queryKey: closedTicketsKey }),
        queryClient.invalidateQueries({ queryKey: historyKey }),
        invalidateQueueLists(queryClient),
      ]),
  })
}

export type CancelInput = { ticketId: number; sectorId: number; reason: string }

export function useCancelTicket() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ ticketId, reason }: CancelInput) =>
      api<void>(`/tickets/${ticketId}/cancel`, { method: 'POST', body: { reason } }),
    onSuccess: (_data, { ticketId, sectorId }) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ticketKey(ticketId) }),
        queryClient.invalidateQueries({ queryKey: ticketsKey(sectorId) }),
        queryClient.invalidateQueries({ queryKey: workloadKey(sectorId) }),
        queryClient.invalidateQueries({ queryKey: dashboardKey }),
        queryClient.invalidateQueries({ queryKey: closedTicketsKey }),
        queryClient.invalidateQueries({ queryKey: historyKey }),
        invalidateQueueLists(queryClient),
      ]),
  })
}

export type CorrectionInput = {
  subject: string
  resolution: string
  moduleIds: number[]
  organizationId: number
  classificationId?: number | null
  startedAt: string
  endedAt: string
  reason: string
  addSubject?: boolean
  addSolution?: boolean
  subjectModuleId?: number
  solutionModuleId?: number
}

export type CorrectionChange = {
  field:
    | 'subject'
    | 'resolution'
    | 'organization'
    | 'modules'
    | 'started_at'
    | 'ended_at'
    | 'classification'
    | 'spoke_with'
  from: string | string[] | null
  to: string | string[] | null
}

export type Correction = {
  id: number
  createdAt: string
  actor: { id: number; name: string } | null
  reason: string
  changes: CorrectionChange[]
}

export function useCorrections(ticketId: number, enabled: boolean) {
  return useQuery({
    queryKey: correctionsKey(ticketId),
    queryFn: () => api<Correction[]>(`/tickets/${ticketId}/corrections`),
    enabled,
  })
}

export function useCorrectTicket(ticketId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: CorrectionInput) =>
      api<void>(`/tickets/${ticketId}/correct`, { method: 'POST', body }),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ticketKey(ticketId) }),
        queryClient.invalidateQueries({ queryKey: historyKey }),
      ]),
  })
}

export function useTransferSectors(ticketId: number, enabled: boolean) {
  return useQuery({
    queryKey: transferSectorsKey(ticketId),
    queryFn: () => api<{ id: number; name: string }[]>(`/tickets/${ticketId}/transfer-sectors`),
    enabled,
  })
}

export function useSectorTransfer(ticketId: number, sectorId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: { sectorId: number; reason?: string }) =>
      api<{ id: number; protocol: string }>(`/tickets/${ticketId}/sector-transfer`, {
        method: 'POST',
        body,
      }),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ticketKey(ticketId) }),
        queryClient.invalidateQueries({ queryKey: ticketsKey(sectorId) }),
        queryClient.invalidateQueries({ queryKey: workloadKey(sectorId) }),
        queryClient.invalidateQueries({ queryKey: closedTicketsKey }),
        queryClient.invalidateQueries({ queryKey: historyKey }),
        invalidateQueueLists(queryClient),
      ]),
  })
}

export function insertEmojiAtCursor(
  field: HTMLTextAreaElement | null,
  text: string,
  emoji: string,
  change: (value: string) => void,
) {
  if (!field) return
  const start = field.selectionStart
  const end = field.selectionEnd
  change(text.slice(0, start) + emoji + text.slice(end))
  requestAnimationFrame(() => {
    field.focus()
    field.setSelectionRange(start + emoji.length, start + emoji.length)
  })
}
