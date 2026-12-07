import {
  type QueryClient,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { toast } from 'sonner'
import { api, ApiError } from '@/lib/api'
import type { FormSubject } from '@/lib/closing'
import type { ClosureKind } from '@/lib/format'
import { pageParams, type Page, type PageRequest } from '@/lib/paging'
import type { User } from '@/lib/auth'
import { closedTicketsKey, type TicketChannel } from '@/lib/closed-tickets'
import { dashboardKey } from '@/lib/dashboard'
import { readDraft, saveDraft } from '@/lib/message-draft'
import {
  type MergedInto,
  type MessageType,
  pendingTicketsKey,
  ticketsKey,
  workloadKey,
} from '@/lib/tickets'

// Limite de arquivo do backend (spec.md, Conversa).
export const maxFileSize = 16 * 1024 * 1024

export type MessageStatus = 'pending' | 'sent' | 'delivered' | 'read' | 'failed'

export type TicketDetail = {
  id: number
  protocol: string
  status: 'queued' | 'in_progress' | 'pending' | 'closed'
  // Como o atendimento aconteceu: WhatsApp ou registro por telefone.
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
  // Chamado pendente em que este foi mesclado: só no mesclado, e as mensagens foram para ele
  // (spec #332). A situação diz onde o link o abre. A API omite a chave quando não é mesclado.
  mergedInto?: MergedInto | null
  // Por que o chamado está pendente, quem o marcou e quando; vem só no pendente (spec #332).
  pending: { reason: string; by: { id: number; name: string }; at: string } | null
  // Pendentes do mesmo contato e setor, para o aviso e a janela Retomar chamado; vem no chamado
  // em atendimento e no da fila, e no encerrado ou cancelado que o usuário pode mesclar num
  // pendente (#341) (spec #332).
  pendingTickets?: PendingChoice[]
  // O atendimento encerrado ou cancelado que o usuário pode mesclar num pendente do contato
  // (#341, #343): só então a ficha oferece "Mesclar em pendente", com as escolhas acima.
  canMergeIntoPending?: boolean
  // Chamado do setor de origem, quando este veio de uma transferência entre setores.
  previous: {
    id: number
    protocol: string
    sectorName: string
    subject: string | null
    resolution: string | null
    closedByName: string | null
    // Motivo escrito na transferência, quando houver.
    reason: string | null
  } | null
  // Setor e protocolo para onde este chamado foi transferido, com o motivo escrito, sem acesso a ele.
  next: { protocol: string; sectorName: string; reason: string | null } | null
  // Situação do lançamento no legado 4R, só para supervisor e administrador: A lançar, Lançado
  // com o número e a data, ou Erro com o motivo (spec #410, #421). Nulo sem lançamento, e o
  // atendente nunca recebe o bloco.
  legacyLaunch: LegacyLaunch | null
}

// A situação do lançamento no legado como a ficha a mostra (#421).
export type LegacyLaunch = {
  status: 'pending' | 'launched' | 'failed'
  legacyNumber: string | null
  launchedAt: string | null
  errorReason: string | null
}

// Um pendente do contato no setor, como a janela Retomar chamado o mostra: o suficiente para
// escolher sem abrir o chamado (spec #332).
export type PendingChoice = {
  id: number
  protocol: string
  reason: string
  by: { id: number; name: string }
  at: string
}

// Situação do lançamento no legado do atendimento que pode receber a mesclagem (#682, spec #681).
// "sending" é a reserva do robô agora; "none" é o destino sem linha em legacy_launches.
export type MergeTargetLaunch = {
  status: 'launched' | 'pending' | 'failed' | 'sending' | 'none'
  legacyNumber: string | null
  launchedAt: string | null
  errorReason: string | null
}

// Atendimento encerrado que pode receber a mesclagem de um chamado novo (#682, spec #681): o que a
// janela do × mostra e a lista de escolha depois de assumir (#683, #684).
export type MergeTarget = {
  id: number
  protocol: string
  closedAt: string | null
  subject: string | null
  // A resolução atual do atendimento encerrado, que a mesclagem pode editar (#685).
  resolution: string | null
  modules: string[]
  assigneeName: string | null
  launch: MergeTargetLaunch
}

// Limite da resolução editada na mesclagem (#685), em caracteres. É o mesmo de
// helpdesk.MaxResolutionLength, em
// backend/internal/features/helpdesk/merge_into_closed.go: de lá saem a recusa 422 do servidor,
// e daqui o corte do campo. Mudou um, mude o outro.
export const MERGE_RESOLUTION_MAX_LENGTH = 10000

// Resposta da mesclagem: o atendimento encerrado que recebeu a conversa, que a tela abre em
// /atendimentos/<id>, e o chamado novo, que ficou Mesclado (#682).
export type MergeIntoClosedResult = {
  id: number
  protocol: string
  status: 'closed'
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
  // Horário da versão atual, quando a mensagem foi editada (no XET, pelo cliente ou pelo celular).
  editedAt: string | null
  // Exclusão da mensagem, com o conteúdo guardado: `scope` diz se foi para todos ou só no XET
  // ("para mim"), e `origin` quem excluiu: 'agent' é o XET.
  deletion: {
    at: string
    scope: 'everyone' | 'local'
    origin: 'customer' | 'agent' | 'phone'
  } | null
  // Cartões da mensagem de contato, em ordem; nulo nos outros tipos.
  contactCards: ContactCard[] | null
  // Prévia do link de uma mensagem recebida, como o WhatsApp a entregou; nula nas demais
  // mensagens, nas antigas e quando o link não trouxe título (regra 48).
  preview: MessagePreview | null
  // Estado da transcrição do áudio recebido, para o bloco abaixo do player (#569, #573); nula
  // quando não há o que mostrar: áudio enviado, mensagem apagada, mídia indisponível ou função
  // desligada.
  transcription: MessageTranscription | null
}

// O estado da transcrição como a tela o mostra: os gravados (pending, processing, done e failed)
// e os derivados da mensagem, none (áudio recebido nunca transcrito) e too_long (acima do limite).
// O texto vem só em done; o motivo da falha nunca chega à tela.
export type MessageTranscription = {
  status: 'none' | 'pending' | 'processing' | 'done' | 'failed' | 'too_long'
  text: string | null
}

// O cartão da prévia do link que veio na mensagem recebida: o título e a descrição vieram do
// WhatsApp, e a miniatura abre em /api/media/{id}. Os dois últimos podem faltar.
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

// A mensagem que uma resposta cita; `quote` é null quando não há citação. `messageId` liga à
// mensagem citada só quando ela está no mesmo chamado. `type` e `text` são o trecho que o WhatsApp
// entregou, e podem faltar: com a ligação a tela mostra a mensagem ligada, e sem os dois, "Mensagem
// indisponível".
export type MessageQuote = {
  messageId: number | null
  type: MessageType | null
  text: string | null
}

// Reação atual de cada lado da mensagem; um lado sem reação é null. O setor tem uma só: `by` é quem
// reagiu por último, e `viaPhone` diz que veio do celular do setor. Os dois vêm vazios quando o
// provedor não diz, e nada pode depender deles.
export type MessageReactions = {
  customer: { emoji: string; at: string } | null
  sector: {
    emoji: string
    at: string
    by: { id: number; name: string } | null
    viaPhone: boolean
  } | null
}

// Onde o termo da busca do histórico apareceu, com um trecho curto do texto. A tela
// mostra o achado que o backend escolheu, na ordem mensagem, transcrição, assunto e
// resolução.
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
  contactName: string
  organizationName: string | null
  municipalityName: string | null
  assigneeName: string | null
  // Vem vazio sem busca; com a busca, traz o achado do chamado.
  match: HistoryMatch | null
}

// Como o chamado ganhou o primeiro responsável (conversa iniciada ou assumido),
// cada transferência, a devolução à fila, o pendente e a retomada, a retomada a partir
// de um chamado novo (a mesclagem) em cada um dos dois, o encerramento, o
// cancelamento com o motivo e as correções, com quem fez e de quem para quem.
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
    | 'ticket_closed'
    | 'ticket_transferred_sector'
    | 'ticket_cancelled'
    | 'ticket_corrected'
  createdAt: string
  actor: { id: number; name: string } | null
  fromName: string | null
  toName: string | null
  toSectorName: string | null
  // Setor de origem da transferência que abriu este chamado; vem só no aviso do destino.
  fromSectorName: string | null
  // Motivo do cancelamento, da correção, da transferência entre setores ou do pendente.
  reason: string | null
  // Protocolo do chamado novo que foi mesclado neste, na retomada a partir dele (spec #332).
  mergedProtocol?: string | null
}

export const ticketKey = (ticketId: number) => ['tickets', ticketId]
const messagesKey = (ticketId: number) => ['tickets', ticketId, 'messages']
const assignmentsKey = (ticketId: number) => ['tickets', ticketId, 'assignments']
const closingFormKey = (ticketId: number) => ['tickets', ticketId, 'closing-form']
const modulesKey = (ticketId: number) => ['tickets', ticketId, 'modules']
const correctionsKey = (ticketId: number) => ['tickets', ticketId, 'corrections']
const transferSectorsKey = (ticketId: number) => ['tickets', ticketId, 'transfer-sectors']
export const historyKey = ['history']

// Identificador de envio (UUID v4). crypto.randomUUID só existe em HTTPS ou
// localhost; o teste pelo celular via Tailscale usa HTTP.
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
    // 404 e 403 são respostas definitivas: repetir só deixa a tela em branco por vários segundos.
    // Erro de rede ou do servidor segue com as tentativas padrão (3).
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

// Uma versão da mensagem (a original ou uma edição, com o conteúdo) ou a exclusão dela (com o
// alcance), na ordem em que aconteceram. Só existe o que o provedor entregou: uma mensagem nunca
// alterada vem sem nenhuma.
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
    // Sob a chave das mensagens do chamado: o aviso de alteração em tempo real também a recarrega.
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

export function useContactHistory(contactId: number | undefined, request = defaultHistoryRequest) {
  return useQuery({
    queryKey: [...historyKey, 'contact', contactId, request],
    queryFn: () =>
      api<Page<HistoryEntry>>(
        `/contacts/${contactId}/tickets?${new URLSearchParams(pageParams(request))}`,
      ),
    enabled: contactId !== undefined,
  })
}

// O histórico do contato em páginas contínuas, para a aba da tela Chamados: cada página de
// 20 vem do servidor quando a lista chega ao fim. `search` vazio devolve a lista completa;
// com 2 caracteres ou mais, o servidor filtra e devolve o achado de cada chamado. Mudar o
// termo volta à página 1 e joga fora as páginas anteriores.
export function useContactHistoryPages(
  contactId: number | undefined,
  search: string,
  request = defaultHistoryRequest,
) {
  return useInfiniteQuery({
    queryKey: [...historyKey, 'contact', contactId, 'pages', search, request],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => {
      const params: Record<string, string> = { ...pageParams({ ...request, page: pageParam }) }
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
) {
  return useQuery({
    queryKey: [...historyKey, 'organization', organizationId, request],
    queryFn: () =>
      api<Page<HistoryEntry>>(
        `/organizations/${organizationId}/tickets?${new URLSearchParams(pageParams(request))}`,
      ),
    enabled: organizationId !== undefined,
  })
}

type SentMessage = { id: number; status: MessageStatus; failureReason: string | null }

export type Outgoing = {
  // O chamado do envio e quem envia: a confirmação apaga o rascunho guardado desse chamado, mesmo
  // quando o campo de mensagem já saiu da tela.
  ticketId: number
  userId: number
  requestId: string
  body: string
  file: File | null
  voice?: Blob
  // A mensagem do chamado que a resposta cita.
  quotedMessageId?: number
}

// Extensão do arquivo gravado, só para o nome no envio; o backend lê o conteúdo.
function recordingName(blob: Blob) {
  const ext = blob.type.includes('mp4') ? 'm4a' : blob.type.includes('ogg') ? 'ogg' : 'webm'
  return `gravacao.${ext}`
}

// Envia texto, arquivo ou áudio gravado (como mensagem de voz, sem legenda).
// O mesmo requestId numa nova tentativa devolve a mensagem já registrada, sem
// enviar de novo; o backend confere o responsável.
export function useSendMessage() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ ticketId, requestId, body, file, voice, quotedMessageId }: Outgoing) => {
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
    },
    // O rascunho do chamado sai do armazenamento já no envio, no próprio campo de mensagem: sair do
    // chamado e voltar antes de o servidor confirmar não pode trazer de volta o texto (nem a legenda)
    // já enviado, senão um Enter o manda de novo. Aqui a falha devolve o texto como rascunho, para a
    // pessoa reenviar depois sem perdê-lo; a confirmação não apaga nada de outro chamado.
    onError: (_error, { userId, ticketId, body }) => {
      // Se a pessoa já escreveu outra coisa nesse chamado, o texto novo é que vale.
      if (body && !readDraft(userId, ticketId)) saveDraft(userId, ticketId, body)
    },
    onSettled: (_sent, _error, { ticketId }) =>
      queryClient.invalidateQueries({ queryKey: messagesKey(ticketId) }),
  })
}

// Envia um contato do cadastro como cartão: o backend monta o cartão a partir do cadastro e a
// mensagem segue as regras das outras, inclusive a idempotência pelo identificador do envio. Com
// `quotedMessageId`, o cartão vai como resposta citada, como o texto, o arquivo e o áudio.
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

// Só mensagem que o WhatsApp conhece recebe reação: a recebida, ou a enviada já com identificador
// (enviada, entregue ou lida). Mensagem enviando ou com falha, nota e aviso do sistema não.
export function canReactTo(message: Message) {
  return (
    message.direction === 'inbound' ||
    (message.status !== null && ['sent', 'delivered', 'read'].includes(message.status))
  )
}

// Só a mensagem que o WhatsApp conhece é citada, como na reação, e a exibida como não suportada
// (localização, aviso antigo de reação) fica de fora. O cartão de contato e a figurinha são
// citados como os outros tipos: a citação do cartão mostra o nome do primeiro cartão, e a da
// figurinha, "Figurinha". Só o responsável cita; o backend confere de novo.
export function canQuoteMessage(message: Message) {
  return canReactTo(message) && message.type !== 'unsupported'
}

// Conteúdo ocultado pelo XET (excluída para todos ou para mim): em Chamados vira um aviso. A exclusão
// feita pelo cliente ou pelo celular do setor mantém o conteúdo conhecido, com a etiqueta "Excluída".
export function isHiddenByXet(message: Message) {
  return message.deletion?.origin === 'agent'
}

// O id do botão que abre as versões e a exclusão em Atendimentos: o foco volta para ele ao fechar.
export const messageChangesId = (messageId: number) => `message-changes-${messageId}`

// Em Atendimentos, o botão da mensagem alterada: diz o que há para ver, sem oferecer ação alguma.
export function changesLabel(message: Message) {
  return message.editedAt && message.deletion
    ? 'Ver versões e exclusão'
    : message.deletion
      ? 'Ver exclusão'
      : 'Ver versões'
}

// Prazos do WhatsApp para editar (15 minutos) e excluir para todos (dois dias) uma mensagem enviada.
// A tela só os usa para oferecer ou explicar a ação; quem decide é o backend, com o relógio dele.
const editWindowMs = 15 * 60 * 1000
const revokeWindowMs = 48 * 60 * 60 * 1000

const editableTypes: MessageType[] = ['text', 'image', 'video', 'document']

export type MessageChanges = {
  edit: boolean
  deleteForEveryone: boolean
  deleteForMe: boolean
  // Por que falta uma ação, quando há ação possível de entender.
  note: string | null
}

// O que o responsável pode fazer agora com a mensagem enviada pelo XET. `null` quando a mensagem não
// admite nenhuma ação nem explicação: a do cliente, a do celular do setor e a já excluída.
export function messageChanges(message: Message, now = Date.now()): MessageChanges | null {
  if (message.direction !== 'outbound' || message.origin !== 'agent' || message.deletion) {
    return null
  }
  if (message.status === null || message.status === 'pending') {
    return {
      edit: false,
      deleteForEveryone: false,
      deleteForMe: false,
      note: 'Mensagem em envio. Edição e exclusão indisponíveis.',
    }
  }
  if (message.status === 'failed') {
    return {
      edit: false,
      deleteForEveryone: false,
      deleteForMe: true,
      note: 'Mensagem com falha só pode ser excluída para mim.',
    }
  }
  const age = now - Date.parse(message.sentAt)
  const editable = editableTypes.includes(message.type)
  const edit = editable && age < editWindowMs
  const deleteForEveryone = age < revokeWindowMs
  let note: string | null = null
  if (!editable) {
    // O cartão de contato e o áudio nunca são editados, como no backend; o menu diz o motivo.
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
  return { edit, deleteForEveryone, deleteForMe: true, note }
}

// Identificador do botão do menu da mensagem, para devolver o foco a ele ao fechar a janela.
export const messageMenuId = (messageId: number) => `message-actions-${messageId}`

// O texto que a edição muda: o conteúdo sem o apelido ("*Ana:*") gravado no envio, que não se edita.
export function editableText(message: Message) {
  const body = message.body ?? ''
  const prefix = body.match(/^\*([^*\n]+:)\*(?:\n|$)/)
  return prefix ? body.slice(prefix[0].length) : body
}

// Edita o texto ou a legenda. O mesmo requestId numa nova tentativa devolve o resultado da primeira;
// depois de uma recusa, é preciso um novo (o backend confere o responsável, o prazo e o estado).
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

// Exclui para todos (também no WhatsApp) ou para mim (oculta para o setor, só no XET).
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

// Reagir pelo setor: o mesmo emoji de agora remove, outro troca (quem decide é o backend). A tela
// muda na hora; se o envio falhar, volta a reação anterior daquela mensagem e um aviso explica,
// sem nova tentativa. Ao terminar, recarrega a conversa para mostrar quem reagiu.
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

// Transcrever o áudio recebido, e Tentar de novo: a rota cria ou reabre a transcrição e devolve o
// estado atual. A tela mostra o estado na hora, sem recarregar; quando fica pronto, o aviso em
// tempo real recarrega a conversa e o texto aparece sozinho.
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

// Assumir pela tela da conversa: atualiza o chamado e as listas do painel.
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
      ]),
  })
}

// Assumir chamado sem estar na conversa dele, pelo painel, pela lista ou pelo sino; o
// backend decide entre cliques simultâneos. O setor vem na chamada porque o sino reúne
// vários setores para o administrador.
export function useAssignTicket() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ ticketId }: { ticketId: number; sectorId: number }) =>
      api<void>(`/tickets/${ticketId}/assign`, { method: 'POST' }),
    // Em sucesso ou conflito, a lista e a conversa aberta mostram o responsável atual.
    onSettled: (_data, _error, { ticketId, sectorId }) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ticketsKey(sectorId) }),
        queryClient.invalidateQueries({ queryKey: workloadKey(sectorId) }),
        queryClient.invalidateQueries({ queryKey: ticketKey(ticketId), exact: true }),
        queryClient.invalidateQueries({ queryKey: assignmentsKey(ticketId) }),
      ]),
  })
}

// Transfere o chamado em atendimento para outra pessoa do setor; o backend
// confere quem pode transferir e o destino.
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
      ]),
  })
}

// Devolve à fila o chamado em atendimento; o backend confere quem pode devolver.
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
      ]),
  })
}

// Depois de uma ação que muda o chamado (marcar pendente, retomar, mesclar), recarrega o chamado, os
// avisos, a fila, os pendentes e a carga do setor. Fica num lugar só para a próxima ação não copiar
// a lista de novo.
function invalidateTicketChange(queryClient: QueryClient, ticketId: number, sectorId: number) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ticketKey(ticketId), exact: true }),
    queryClient.invalidateQueries({ queryKey: assignmentsKey(ticketId) }),
    queryClient.invalidateQueries({ queryKey: ticketsKey(sectorId) }),
    queryClient.invalidateQueries({ queryKey: pendingTicketsKey(sectorId) }),
    queryClient.invalidateQueries({ queryKey: workloadKey(sectorId) }),
  ])
}

// Coloca como pendente o chamado em atendimento do usuário, com o motivo; o backend confere de novo.
export function useMarkPending(ticketId: number, sectorId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (reason: string) =>
      api<void>(`/tickets/${ticketId}/pending`, { method: 'POST', body: { reason } }),
    onSettled: () => invalidateTicketChange(queryClient, ticketId, sectorId),
  })
}

// Retoma um pendente, pela lista ou pelo chamado aberto; o backend decide os conflitos. O setor vem
// na chamada porque a lista reúne os setores que o administrador vê.
export function useResumeTicket() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ ticketId }: { ticketId: number; sectorId: number }) =>
      api<void>(`/tickets/${ticketId}/resume`, { method: 'POST' }),
    onSettled: (_data, _error, { ticketId, sectorId }) =>
      invalidateTicketChange(queryClient, ticketId, sectorId),
  })
}

// Retoma um pendente a partir do chamado novo em atendimento: as mensagens deste passam para o
// pendente escolhido, que volta ao atendimento, e este fica Mesclado (spec #332). Devolve o
// chamado retomado, que a tela passa a mostrar.
export function useResumePending(ticketId: number, sectorId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (pendingTicketId: number) =>
      api<{ id: number; protocol: string }>(`/tickets/${ticketId}/resume-pending`, {
        method: 'POST',
        body: { pendingTicketId },
      }),
    onSettled: () => invalidateTicketChange(queryClient, ticketId, sectorId),
    // O pendente retomado abre em seguida: mensagens, avisos e ficha vêm frescos.
    onSuccess: (resumed) => queryClient.invalidateQueries({ queryKey: ticketKey(resumed.id) }),
  })
}

// Mescla o atendimento encerrado ou cancelado num pendente do mesmo contato e setor, pela ficha
// (spec #332, #343): as mensagens deste passam para o pendente, que fica com a situação e os dados
// do encerramento, e este vira Mesclado. Devolve o atendimento que continua, que a tela abre.
export function useMergeIntoPending(ticketId: number, sectorId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (pendingTicketId: number) =>
      api<{ id: number; protocol: string }>(`/tickets/${ticketId}/merge-into-pending`, {
        method: 'POST',
        body: { pendingTicketId },
      }),
    onSettled: () => invalidateTicketChange(queryClient, ticketId, sectorId),
    // A ficha do atendimento que herdou o encerramento abre em seguida, com tudo fresco.
    onSuccess: (merged) => queryClient.invalidateQueries({ queryKey: ticketKey(merged.id) }),
  })
}

// Atendimentos encerrados que podem receber a mesclagem do chamado novo (#682, spec #681): o
// último encerrado na janela do ×, e a lista de escolha depois de assumir (#683, #684).
export const mergeTargetsKey = (ticketId: number) => ['merge-targets', ticketId]
// Prefixo para o aviso em tempo real recarregar a janela aberta quando outro atendimento for
// encerrado (#683).
export const mergeTargetsPrefix = ['merge-targets']

export function useMergeTargets(ticketId: number, enabled: boolean) {
  return useQuery({
    queryKey: mergeTargetsKey(ticketId),
    queryFn: () => api<MergeTarget[]>(`/tickets/${ticketId}/merge-targets`),
    enabled,
    // 409 é resposta definitiva (chamado encerrado, pendente ou sem acesso): repetir só segura a
    // janela por vários segundos com o mesmo erro.
    retry: false,
  })
}

// Mescla o chamado novo num atendimento já encerrado do mesmo contato e setor (#683, #684). O id
// do destino é o que a janela mostrou, e o backend aceita mesmo que outro tenha sido encerrado
// depois; o chamado novo fica Mesclado e nada é reenviado ao 4R. Com `resolution`, a resolução do
// destino muda junto, na mesma transação e com auditoria (#685); sem ela, a mesclagem não edita.
export function useMergeIntoClosed(ticketId: number, sectorId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: {
      targetTicketId: number
      via: 'queue' | 'assigned'
      resolution?: string
    }) =>
      api<MergeIntoClosedResult>(`/tickets/${ticketId}/merge-into-closed`, {
        method: 'POST',
        body: input,
      }),
    // As listas e a ficha recarregam em segundo plano; a janela fecha e abre a ficha do destino
    // sem esperar as recargas (uma delas, a dos destinos, já responderia 409 com o chamado mesclado).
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

// Ponto de partida do formulário de encerramento: módulos ativos e assuntos
// do setor, órgão sugerido (do chamado ou do contato) e início automático.
export type ClosingForm = {
  modules: { id: number; name: string }[]
  // Assuntos da lista do setor do chamado, sugeridos no campo Assunto, cada um
  // com as soluções sugeridas para a Resolução.
  subjects: FormSubject[]
  // Módulos do contato entre os ativos do setor: já vêm marcados.
  contactModuleIds: number[]
  organization: { id: number; name: string; municipality: { id: number; name: string } } | null
  startedAt: string
}

// Horários omitidos ficam automáticos: início na chegada, fim ao salvar.
export type ClosingInput = {
  subject: string
  resolution: string
  moduleIds: number[]
  organizationId: number
  startedAt?: string
  endedAt?: string
  // Respostas "adicionar" às perguntas ao salvar: o assunto entra na lista do
  // setor, e a resolução, na lista do assunto.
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

// Módulos registrados no encerramento.
export function useTicketModules(ticketId: number, enabled: boolean) {
  return useQuery({
    queryKey: modulesKey(ticketId),
    queryFn: () => api<{ id: number; name: string }[]>(`/tickets/${ticketId}/modules`),
    enabled,
  })
}

// Salva o formulário e encerra o chamado; o backend confere o responsável,
// o cadastro do contato, os módulos e os horários.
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
      ]),
  })
}

// Cancela o chamado; o backend confere quem pode cancelar e o motivo é opcional (#395). A mesma
// mutação serve à janela do menu ⋯ (com motivo) e ao X da fila (sem motivo).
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
      ]),
  })
}

// Dados completos do atendimento encerrado depois da correção, com o motivo.
export type CorrectionInput = {
  subject: string
  resolution: string
  moduleIds: number[]
  organizationId: number
  startedAt: string
  endedAt: string
  reason: string
  addSubject?: boolean
  addSolution?: boolean
  subjectModuleId?: number
  solutionModuleId?: number
}

// Campo corrigido com o valor anterior e o novo: órgão pelo nome, módulos
// pela lista de nomes e horários em ISO 8601. O "spoke_with" só vem em
// correções antigas e a tela o esconde, até a migração que apaga esses dados.
export type CorrectionChange = {
  field:
    'subject' | 'resolution' | 'organization' | 'modules' | 'started_at' | 'ended_at' | 'spoke_with'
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

// Histórico de alterações do atendimento encerrado, da mais antiga à mais recente.
export function useCorrections(ticketId: number, enabled: boolean) {
  return useQuery({
    queryKey: correctionsKey(ticketId),
    queryFn: () => api<Correction[]>(`/tickets/${ticketId}/corrections`),
    enabled,
  })
}

// Corrige o atendimento encerrado; o backend confere quem pode corrigir, o
// motivo e as mesmas regras do encerramento.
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

// Setores para onde o chamado pode ser transferido: os outros setores ativos.
export function useTransferSectors(ticketId: number, enabled: boolean) {
  return useQuery({
    queryKey: transferSectorsKey(ticketId),
    queryFn: () => api<{ id: number; name: string }[]>(`/tickets/${ticketId}/transfer-sectors`),
    enabled,
  })
}

// Encerra a etapa como transferida, sem formulário, e abre o chamado vinculado
// na fila do destino; o motivo é opcional. O backend confere tudo de novo.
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
      ]),
  })
}

// Coloca o emoji onde está o cursor do campo (trocando a seleção) e devolve o cursor para logo depois
// dele; `change` grava o novo texto. Usada pelo compositor e pela edição, para os dois se comportarem
// igual.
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
