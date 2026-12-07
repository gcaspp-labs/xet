import {
  ArrowDown,
  ArrowRightLeft,
  AudioLines,
  Ban,
  Check,
  CircleAlert,
  CircleCheck,
  CirclePause,
  CirclePlay,
  Clock,
  Contact,
  Download,
  Eye,
  FileText,
  History,
  Loader2,
  Lock,
  Merge,
  MessagesSquare,
  Mic,
  Paperclip,
  PencilLine,
  Phone,
  RotateCcw,
  RotateCw,
  SendHorizontal,
  TimerOff,
  Trash2,
  TriangleAlert,
  Undo2,
  UserRoundCog,
  X,
  type LucideIcon,
} from 'lucide-react'
import {
  type ChangeEvent,
  type ClipboardEvent,
  type DragEvent,
  type MutableRefObject,
  type KeyboardEvent,
  type ReactNode,
  type TouchEvent,
  type WheelEvent,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useLocation, useParams } from 'react-router'
import { AudioPlayer } from '@/components/AudioPlayer'
import { ContactCards } from '@/components/ContactCards'
import { LinkPreviewCard } from '@/components/LinkPreviewCard'
import { EmojiPicker } from '@/components/EmojiPicker'
import { DeleteMessageDialog, MessageMenu } from '@/components/MessageActions'
import { MessageChangesDialog } from '@/components/MessageChanges'
import { MessageEditor } from '@/components/MessageEditor'
import { MessageText } from '@/components/MessageText'
import { MergeIntoPendingSheet } from '@/components/MergeIntoPendingSheet'
import { MergedIntoLink } from '@/components/MergedIntoLink'
import { DraftQuote, QuoteBlock, ReplyButton } from '@/components/MessageQuote'
import { ReactButton, ReactionChips } from '@/components/MessageReactions'
import { CorrectionSheet } from '@/components/CorrectionSheet'
import { SendContactDialog } from '@/components/SendContactDialog'
import { HistorySheet, TicketHistoryList, useHistoryTarget } from '@/components/TicketHistory'
import { PhoneTag } from '@/components/TicketChannel'
import { ContactPhotoButton } from '@/components/ContactPhoto'
import type { HistoryReturnState } from '@/lib/history-return'
import { PhoneCopy } from '@/components/PhoneCopy'
import { Topbar } from '@/components/Topbar'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Empty, EmptyDescription, EmptyMedia } from '@/components/ui/empty'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { type User, useCurrentUser } from '@/lib/auth'
import {
  type AssignmentLog,
  type Correction,
  type CorrectionChange,
  type LegacyLaunch,
  type Message,
  type MessageStatus,
  type MessageTranscription,
  type TicketDetail,
  canQuoteMessage,
  canReactTo,
  changesLabel,
  insertEmojiAtCursor,
  isHiddenByXet,
  messageChanges,
  messageChangesId,
  maxFileSize,
  useAssignments,
  useContactHistory,
  useCorrections,
  useMessages,
  useOrganizationHistory,
  useReactToMessage,
  useRetryMessage,
  useTicket,
  useTicketModules,
  useTranscribeMessage,
} from '@/lib/conversation'
import {
  contactHeading,
  formatAverageTime,
  formatDateTime,
  formatDuration,
  formatFileSize,
  formatMessageTime,
  formatTime,
  organizationLabel,
  ticketStatusLabel,
} from '@/lib/format'
import { ApiError, isNotFound } from '@/lib/api'
import { useRetryLegacyLaunch } from '@/lib/legacy-launch'
import { canCorrect, canResumePending, conducts } from '@/lib/permissions'
import { clearDraft, readDraft, saveDraft } from '@/lib/message-draft'
import { type Recording, useVoiceRecorder } from '@/lib/recorder'
import {
  type OutboxItem,
  deleteOutbox,
  isLocalEcho,
  pruneConfirmed,
  retryOutbox,
  sendNow,
  useOutbox,
} from '@/lib/message-outbox'
import { type MessageType, parseTicketId } from '@/lib/tickets'
import { cn } from '@/lib/utils'
import NotFoundPage from '@/pages/NotFoundPage'
import { ImageViewer } from '@/pages/ticket/ImageViewer'
import { useTicketView } from '@/pages/ticket/useTicketView'

const messageStatusLabels: Record<
  MessageStatus,
  { label: string; tone: 'success' | 'warning' | 'danger' | 'neutral' }
> = {
  pending: { label: 'Enviando', tone: 'neutral' },
  sent: { label: 'Enviada', tone: 'neutral' },
  delivered: { label: 'Entregue', tone: 'success' },
  read: { label: 'Lida', tone: 'success' },
  failed: { label: 'Falhou', tone: 'danger' },
}

const backToList = { to: '/atendimentos', label: 'Voltar à lista' }

// Distância em pixels do fim que ainda conta como "estar no fim" da conversa: arredondamento e
// zoom não podem fazer o botão de ir à última mensagem piscar.
const NEAR_END_PX = 48

const fileLabels: Record<string, string> = {
  image: 'Imagem',
  video: 'Vídeo',
  audio: 'Áudio',
  document: 'Documento',
}

// Os tipos que o navegador mostra na própria aba: a mesma lista do isPlayable de
// backend/internal/features/helpdesk/http/media_http.go (PDF, imagem que não seja SVG, vídeo e
// áudio). Mexeu em uma, mexa na outra.
function opensInBrowser(mimeType: string) {
  if (mimeType.startsWith('image/svg')) {
    return false
  }
  return (
    mimeType.startsWith('image/') ||
    mimeType.startsWith('video/') ||
    mimeType.startsWith('audio/') ||
    mimeType === 'application/pdf'
  )
}

// Imagens e vídeos com pré-visualização e áudios com player na própria
// conversa (a imagem abre ampliada por cima dela); os demais arquivos viram
// um cartão com "Visualizar" e "Baixar" (regra 9 da conversa).
function MessageMedia({ message, localSrc }: { message: Message; localSrc?: string }) {
  if (!message.media) {
    return null
  }
  const src = localSrc ?? `/api/media/${message.media.id}`
  switch (message.type) {
    case 'image':
      return <ImageViewer src={src} />
    case 'sticker':
      // Como no WhatsApp Web: uma imagem pequena, sem abrir em tela cheia e sem legenda.
      return <img src={src} alt="Figurinha" className="size-40 max-w-full object-contain" />
    case 'video':
      return (
        <video
          src={src}
          controls
          preload="metadata"
          aria-label="Vídeo"
          className="max-h-72 max-w-full rounded-(--radius-8) border border-line-soft bg-muted"
        />
      )
    case 'audio':
      // O áudio recebido ocupa a largura do balão (21,5 rem, a mesma do cartão da prévia), para o
      // texto da transcrição ter linha de leitura; o enviado fica na largura do player (18 rem).
      return (
        <AudioPlayer
          src={src}
          label="Áudio"
          durationSeconds={message.media.durationSeconds}
          className={message.direction === 'inbound' ? 'w-full' : 'w-72 max-w-full'}
        />
      )
  }
  const fileName = message.media.fileName ?? fileLabels[message.type] ?? 'Arquivo'
  // Só o nome trunca: o ponto e a extensão ficam sempre à vista, como o tamanho.
  const dot = fileName.lastIndexOf('.')
  const baseName = dot > 0 ? fileName.slice(0, dot) : fileName
  const extension = dot > 0 ? fileName.slice(dot) : ''
  const playable = opensInBrowser(message.media.mimeType)
  // O cartão recorta o que sai da borda: o anel de foco do teclado é desenhado por dentro da
  // célula (outline-offset negativo).
  const action = cn(
    buttonVariants({ variant: 'ghost', size: 'sm' }),
    'flex-1 rounded-none py-2 text-muted-foreground hover:text-foreground focus-visible:outline-offset-[-3px]',
  )
  return (
    <div
      data-slot="document-card"
      className="flex flex-col overflow-hidden rounded-(--radius-7) border border-line-soft bg-card text-foreground"
    >
      <div className="flex items-center gap-2 px-2.5 py-2">
        <FileText strokeWidth={1.7} className="size-[15px] shrink-0" aria-hidden />
        <span className="flex min-w-0 flex-1" title={fileName}>
          <span className="min-w-0 truncate">{baseName}</span>
          <span className="shrink-0">{extension}</span>
        </span>
        <span className="mono-num caption shrink-0 text-ink-faint">
          {formatFileSize(message.media.sizeBytes)}
        </span>
      </div>
      {/* As ações são os dois links; clicar no nome ou no ícone de cima não abre nem baixa nada. */}
      <div className="flex items-stretch border-t border-line-soft">
        {playable && (
          <a
            href={src}
            target="_blank"
            rel="noopener"
            aria-label={`Visualizar ${fileName}`}
            title={fileName}
            className={action}
          >
            <Eye strokeWidth={1.7} aria-hidden />
            Visualizar
          </a>
        )}
        <a
          href={localSrc ?? `${src}?download=1`}
          download={fileName}
          aria-label={`Baixar ${fileName}`}
          title={fileName}
          className={cn(action, playable && 'border-l border-line-soft')}
        >
          <Download strokeWidth={1.7} aria-hidden />
          Baixar
        </a>
      </div>
    </div>
  )
}

// O bloco da transcrição do áudio recebido, abaixo do player: o botão para transcrever, a espera
// na fila e o andamento, o texto, a falha com "Tentar de novo" e o áudio longo demais (#569, #573,
// #622). O texto é selecionável e copiável como qualquer texto do balão.
function TranscriptionBlock({
  transcription,
  pending,
  onTranscribe,
}: {
  transcription: MessageTranscription
  // O pedido deste áudio está em andamento: o botão fica desabilitado (um clique duplo não pede
  // duas vezes) e o bloco recebe o foco, que o botão desabilitado perde. O foco fica no bloco, e
  // não no aviso, porque o aviso some quando o texto chega; o andamento é anunciado pelo aria-live.
  pending: boolean
  onTranscribe: () => void
}) {
  const block = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (pending) {
      block.current?.focus({ preventScroll: true })
    }
  }, [pending])
  return (
    <div
      ref={block}
      tabIndex={-1}
      data-slot="audio-transcription"
      className="mt-0.5 flex flex-col gap-1.5 border-t border-line-soft pt-2 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      {transcription.status === 'none' && (
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2.5 self-start text-ink-soft hover:text-foreground"
          disabled={pending}
          onClick={onTranscribe}
        >
          <AudioLines strokeWidth={1.7} aria-hidden />
          Transcrever
        </Button>
      )}
      {(transcription.status === 'pending' || transcription.status === 'processing') && (
        <p
          role="status"
          aria-live="polite"
          className="caption flex items-center gap-2 text-ink-soft"
        >
          {transcription.status === 'pending' ? (
            <>
              {/* Esperando a vez: o serviço transcreve um áudio por vez, então o relógio fica parado. */}
              <Clock strokeWidth={1.7} className="size-[15px] shrink-0" aria-hidden />
              Na fila
            </>
          ) : (
            <>
              <Loader2
                strokeWidth={1.7}
                className="size-[15px] shrink-0 animate-spin"
                aria-hidden
              />
              Transcrevendo…
            </>
          )}
        </p>
      )}
      {transcription.status === 'done' && (
        <>
          <p className="caption text-ink-faint">Transcrição</p>
          <p className="cursor-text whitespace-pre-wrap break-words select-text">
            {transcription.text}
          </p>
        </>
      )}
      {transcription.status === 'failed' && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <p className="caption flex items-center gap-1.5 text-ink-soft">
            <TriangleAlert
              strokeWidth={1.7}
              className="size-[15px] shrink-0 text-destructive"
              aria-hidden
            />
            Não foi possível transcrever.
          </p>
          <Button variant="outline" size="sm" disabled={pending} onClick={onTranscribe}>
            <RotateCcw strokeWidth={1.7} aria-hidden />
            Tentar de novo
          </Button>
        </div>
      )}
      {transcription.status === 'too_long' && (
        <p className="caption flex items-center gap-1.5 text-ink-soft">
          <TimerOff strokeWidth={1.7} className="size-[15px] shrink-0" aria-hidden />
          Áudio longo demais para transcrever
        </p>
      )}
    </div>
  )
}

// O aviso de cadastro vale para quem abre o chamado, mesmo na fila (spec.md, Órgãos e contatos).
// O pendente é só leitura: o cadastro fica para quem o retomar.
function needsRegistration(ticket: TicketDetail) {
  return ticket.status !== 'closed' && ticket.status !== 'pending' && !ticket.contact.registered
}

// O que cada registro do chamado mostra na conversa: o ícone e o texto da ação. Fica num mapa só
// para uma ação nova mexer num lugar só, sem um segundo switch para o ícone.
const assignmentActions: Record<
  AssignmentLog['action'],
  { icon: LucideIcon; text: (log: AssignmentLog) => string }
> = {
  ticket_started: {
    icon: UserRoundCog,
    text: (log) => `${log.toName} abriu e assumiu o chamado`,
  },
  ticket_assigned: {
    icon: UserRoundCog,
    text: (log) => `${log.toName} assumiu o chamado`,
  },
  ticket_returned: {
    icon: Undo2,
    text: (log) =>
      log.actor?.name === log.fromName
        ? `${log.fromName} devolveu o chamado à fila`
        : `${log.actor?.name ?? 'Sistema'} devolveu à fila o chamado de ${log.fromName}`,
  },
  ticket_pending: {
    icon: CirclePause,
    text: (log) => `${log.actor?.name ?? 'Sistema'} colocou o chamado como pendente`,
  },
  ticket_resumed: {
    icon: CirclePlay,
    text: (log) => `${log.actor?.name ?? 'Sistema'} retomou o chamado`,
  },
  // A retomada a partir de um chamado novo nomeia o chamado mesclado, que a tela não abre (spec #332).
  ticket_resumed_by_merge: {
    icon: CirclePlay,
    text: (log) =>
      `${log.actor?.name ?? 'Sistema'} retomou este chamado a partir do ${log.mergedProtocol ?? 'chamado mesclado'}`,
  },
  // No chamado que foi mesclado, o destino aparece na própria ficha (spec #332, #339).
  ticket_merged: {
    icon: Merge,
    text: (log) => `${log.actor?.name ?? 'Sistema'} mesclou este chamado num pendente`,
  },
  ticket_closed: {
    icon: CircleCheck,
    text: (log) => `${log.actor?.name ?? 'Sistema'} encerrou o chamado`,
  },
  ticket_transferred_sector: {
    icon: ArrowRightLeft,
    text: (log) => {
      const who = log.actor?.name ?? 'Sistema'
      return log.fromSectorName
        ? `${who} transferiu o chamado do setor ${log.fromSectorName} para o setor ${log.toSectorName}`
        : `${who} transferiu o chamado para o setor ${log.toSectorName}`
    },
  },
  ticket_cancelled: {
    icon: Ban,
    text: (log) => `${log.actor?.name ?? 'Sistema'} cancelou o chamado`,
  },
  // No atendimento que herdou o encerramento, no ponto da mesclagem (spec #332, #343). O protocolo
  // vem sempre na mudança da mesclagem (#341); sem ele, o aviso não inventa um.
  ticket_closed_by_merge: {
    icon: Merge,
    text: (log) => {
      const merged = log.mergedProtocol ? `o atendimento ${log.mergedProtocol}` : 'um atendimento'
      return `${log.actor?.name ?? 'Sistema'} mesclou ${merged} neste chamado`
    },
  },
  // No atendimento encerrado que recebeu a conversa de um chamado novo (#682, spec #681).
  ticket_received_closed_merge: {
    icon: Merge,
    text: (log) =>
      `${log.actor?.name ?? 'Sistema'} mesclou o chamado ${log.mergedProtocol ?? 'mesclado'} neste atendimento`,
  },
  ticket_corrected: {
    icon: PencilLine,
    text: (log) => `${log.actor?.name ?? 'Sistema'} corrigiu o atendimento`,
  },
  ticket_transferred_user: {
    icon: UserRoundCog,
    text: (log) =>
      log.actor?.name === log.fromName
        ? `${log.fromName} transferiu o chamado para ${log.toName}`
        : `${log.actor?.name ?? 'Sistema'} transferiu o chamado de ${log.fromName} para ${log.toName}`,
  },
}

// Registro de responsável ou de encerramento entre as mensagens, na ordem do tempo.
function AssignmentEntry({ log, modern = false }: { log: AssignmentLog; modern?: boolean }) {
  const { icon: Icon, text } = assignmentActions[log.action]
  return (
    <li
      aria-label="Registro do chamado"
      className={cn(
        'caption flex items-start gap-1.5 self-center rounded-(--radius-7) border px-2.5 py-1 text-ink-soft',
        modern ? 'border-dashed border-line bg-transparent' : 'border-line-soft bg-muted',
      )}
    >
      <Icon strokeWidth={1.7} className="size-[15px] shrink-0" aria-hidden />
      <span className="min-w-0">
        {text(log)} · <span className="mono-num">{formatMessageTime(log.createdAt)}</span>
        {log.reason &&
          (log.action === 'ticket_cancelled' ||
            log.action === 'ticket_pending' ||
            log.action === 'ticket_closed_by_merge' ||
            log.action === 'ticket_transferred_sector') && (
            <span className="block whitespace-pre-wrap break-words">Motivo: {log.reason}</span>
          )}
      </span>
    </li>
  )
}

type TimelineItem =
  | { kind: 'message'; at: number; message: Message }
  | { kind: 'assignment'; at: number; log: AssignmentLog }
  | { kind: 'outbox'; at: number; item: OutboxItem }

// Mensagens, envios ainda não confirmados e registros de responsável numa única sequência pelo
// horário. Empate no mesmo milissegundo: o registro antes da mensagem, e o envio local depois de
// tudo o que já estava no servidor, na ordem em que foi pedido.
function timeline(
  messages: Message[],
  logs: AssignmentLog[],
  outbox: OutboxItem[],
): TimelineItem[] {
  const items: TimelineItem[] = [
    ...messages.map((message) => ({
      kind: 'message' as const,
      at: Date.parse(message.sentAt),
      message,
    })),
    ...logs.map((log) => ({ kind: 'assignment' as const, at: Date.parse(log.createdAt), log })),
    ...outbox.map((item) => ({ kind: 'outbox' as const, at: Date.parse(item.createdAt), item })),
  ]
  const rank = (item: TimelineItem) =>
    item.kind === 'assignment' ? 0 : item.kind === 'message' ? 1 : 2
  return items.sort((a, b) => a.at - b.at || rank(a) - rank(b))
}

// A mensagem do XET que esta cita, quando a citação está ligada a uma do mesmo chamado.
function quotedOf(message: Message, byId: Map<number, Message>) {
  return message.quote?.messageId != null ? byId.get(message.quote.messageId) : undefined
}

function MessageBubble({
  message,
  canRetry,
  onRetry,
  retrying,
  onReact,
  onReply,
  onEdit,
  onDelete,
  onShowChanges,
  onTranscribe,
  transcribing,
  hideDeleted = false,
  quoted,
  modern = false,
  localSrc,
  local = false,
}: {
  message: Message
  canRetry: boolean
  onRetry: () => void
  retrying: boolean
  // Só o responsável reage; sem isto, a mensagem mostra as reações mas não oferece reagir.
  onReact?: (emoji: string) => void
  // Só o responsável responde citando; sem isto, a mensagem mostra a citação mas não oferece responder.
  onReply?: () => void
  // Só o responsável edita e exclui, e só a mensagem enviada pelo XET; sem isto, não há menu.
  onEdit?: () => void
  onDelete?: () => void
  // Em Atendimentos, abre só para leitura as versões conhecidas e a exclusão da mensagem.
  onShowChanges?: () => void
  // Transcrever o áudio recebido e tentar de novo: qualquer um que vê o chamado pode, também no
  // atendimento encerrado. O envio local não tem áudio recebido, então pode faltar.
  onTranscribe?: () => void
  // O pedido de transcrição desta mensagem está em andamento.
  transcribing?: boolean
  // Em Chamados, o conteúdo excluído pelo XET (para todos ou para mim) vira um aviso.
  hideDeleted?: boolean
  // A mensagem do XET que esta cita, quando está na conversa.
  quoted?: Message
  modern?: boolean
  // Endereço local (blob) do arquivo ou áudio que ainda está saindo, antes de o servidor gravá-lo.
  localSrc?: string
  // Balão da caixa de saída, que ainda não foi carregado do servidor.
  local?: boolean
}) {
  const outbound = message.direction === 'outbound'
  const status = message.status && outbound ? messageStatusLabels[message.status] : null
  const author =
    message.origin === 'phone' ? 'Enviada fora do sistema' : outbound ? message.author?.name : null
  const prefix =
    outbound && message.origin === 'agent' ? message.body?.match(/^\*([^*\n]+:)\*(?:\n|$)/) : null
  const hidden = hideDeleted && isHiddenByXet(message)
  // A mensagem enviada pelo XET tem o menu (⋯), com Responder dentro; as demais, o botão de responder.
  const hasMenu =
    !!onEdit && !!onDelete && !hidden && !message.deletion && message.origin === 'agent'
  const mutedTone = modern && outbound ? 'text-primary-foreground' : 'text-ink-soft'
  // O cartão da prévia só existe na mensagem recebida e visível (regra 48). Com ele, o balão fica
  // do tamanho do cartão (320 px de conteúdo) e o texto quebra nessa largura, como no WhatsApp.
  const preview = !hidden && !outbound ? message.preview : null
  // O balão do áudio recebido com player usa a largura do cartão da prévia (21,5 rem), para o
  // texto da transcrição ter linha de leitura; o áudio enviado continua na largura do player
  // (18 rem) e o aviso da mensagem apagada fica na largura do próprio texto.
  // O cartão do documento também usa 21,5 rem no desktop e, no celular, 92% da lista: o nome
  // precisa de mais espaço que um texto (78%).
  const documentCard = !hidden && message.type === 'document' && message.media !== null
  const wide =
    preview !== null ||
    documentCard ||
    (!hidden && message.type === 'audio' && message.media !== null && !outbound)

  return (
    <li
      id={`message-${message.id}`}
      data-outbox={local ? 'true' : undefined}
      aria-label={outbound ? 'Mensagem enviada' : 'Mensagem recebida'}
      className={cn(
        // A largura máxima da mensagem (78% da conversa) fica só em --msg-max: a linha do balão,
        // abaixo, desfaz a mesma fração para chegar à largura da lista.
        'group/msg flex max-w-[calc(var(--msg-max)*100%)] flex-col gap-1 [--msg-max:0.78]',
        documentCard && '[--msg-max:0.92] md:[--msg-max:0.78]',
        outbound ? 'items-end self-end' : 'items-start self-start',
      )}
    >
      {/* O balão com as ações pode passar da largura máxima da mensagem (o cartão de contato tem
          largura fixa), mas não da largura da conversa: 100%/--msg-max do item é a largura da
          lista. Numa janela estreita o balão encolhe, sem cobrir a coluna ao lado. */}
      <div
        className={cn(
          'flex max-w-[calc(100%/var(--msg-max))] items-center gap-1',
          outbound && 'flex-row-reverse',
        )}
      >
        <div
          data-slot="message-bubble"
          className={cn(
            'flex min-w-0 flex-col gap-1 rounded-(--radius-12) border',
            wide ? 'w-[21.5rem] max-w-full' : null,
            message.type === 'contact' && !hidden ? 'p-2' : 'px-3 py-2',
            modern
              ? outbound
                ? 'rounded-br-(--radius-6) border-primary bg-primary text-primary-foreground'
                : 'rounded-bl-(--radius-6) border-line bg-card'
              : outbound
                ? 'border-accent-soft bg-accent-soft'
                : 'border-line-soft bg-card',
          )}
        >
          {author && (
            <p
              className={cn(
                'caption font-medium',
                modern && outbound ? 'text-primary-foreground' : 'text-ink-soft',
              )}
            >
              {author}
            </p>
          )}
          {hidden && <p className={cn('italic', mutedTone)}>Mensagem excluída no XET</p>}
          {!hidden && message.quote && (
            <QuoteBlock
              quote={message.quote}
              quoted={quoted}
              onPrimary={modern && outbound}
              hideDeleted={hideDeleted}
            />
          )}
          {!hidden && <MessageMedia message={message} localSrc={localSrc} />}
          {!hidden && message.transcription && (
            <TranscriptionBlock
              transcription={message.transcription}
              pending={transcribing ?? false}
              onTranscribe={onTranscribe ?? (() => {})}
            />
          )}
          {!hidden && message.type === 'media_unavailable' && (
            <p className="italic text-ink-soft">Arquivo não pôde ser baixado</p>
          )}
          {preview && <LinkPreviewCard preview={preview} />}
          {hidden ? null : message.type === 'unsupported' ? (
            <p className="italic text-ink-soft">Tipo de mensagem não suportado</p>
          ) : message.type === 'contact' ? (
            // Cartão de contato: um balão por mensagem, com um cartão para cada contato recebido
            // de uma vez. Sem cartões, a mensagem cai no aviso de sempre.
            message.contactCards && message.contactCards.length > 0 ? (
              <ContactCards cards={message.contactCards} outbound={outbound} />
            ) : (
              <p className="italic text-ink-soft">Tipo de mensagem não suportado</p>
            )
          ) : (
            message.body && (
              <p className="whitespace-pre-wrap break-words">
                {prefix ? (
                  <>
                    <strong>{prefix[1]}</strong>
                    {message.body.slice(prefix[0].length) && (
                      <>
                        {'\n'}
                        <MessageText text={message.body.slice(prefix[0].length)} />
                      </>
                    )}
                  </>
                ) : (
                  <MessageText text={message.body} />
                )}
              </p>
            )
          )}
          <div className="flex flex-wrap items-center justify-end gap-2">
            {onShowChanges && (
              <Button
                id={messageChangesId(message.id)}
                variant="ghost"
                size="sm"
                className="h-auto px-1 py-0 caption"
                onClick={onShowChanges}
              >
                <History strokeWidth={1.7} aria-hidden />
                {changesLabel(message)}
              </Button>
            )}
            <span
              className={cn(
                'mono-num caption',
                modern && outbound
                  ? 'text-primary-foreground'
                  : modern
                    ? 'text-ink-soft'
                    : 'text-ink-faint',
              )}
            >
              {formatMessageTime(message.sentAt)}
            </span>
            {message.editedAt && !hidden && (
              <span className={cn('caption font-medium', mutedTone)}>· Editada</span>
            )}
            {message.deletion && !hidden && (
              <span className={cn('caption font-medium', mutedTone)}>· Excluída</span>
            )}
            {status &&
              (modern && outbound ? (
                <span className="caption font-medium text-primary-foreground">
                  · {status.label}
                </span>
              ) : (
                <Badge tone={status.tone}>{status.label}</Badge>
              ))}
          </div>
          {message.status === 'failed' && !message.deletion && (
            <div className="flex flex-wrap items-center justify-end gap-2">
              {message.failureReason && (
                <span
                  className={cn(
                    'caption',
                    modern && outbound ? 'text-primary-foreground' : 'text-danger',
                  )}
                >
                  {message.failureReason}
                </span>
              )}
              {canRetry && message.origin === 'agent' && (
                <Button size="sm" variant="outline" disabled={retrying} onClick={onRetry}>
                  <RotateCw strokeWidth={1.7} aria-hidden />
                  Reenviar
                </Button>
              )}
            </div>
          )}
        </div>
        {onReact && !hidden && canReactTo(message) && (
          <ReactButton current={message.reactions.sector?.emoji} onReact={onReact} />
        )}
        {hasMenu ? (
          <MessageMenu
            message={message}
            onReply={onReply && canQuoteMessage(message) ? onReply : undefined}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ) : (
          onReply && !hidden && canQuoteMessage(message) && <ReplyButton onReply={onReply} />
        )}
      </div>
      {!hidden && <ReactionChips reactions={message.reactions} outbound={outbound} />}
    </li>
  )
}

function Composer({
  ticketId,
  userId,
  quoted,
  onCancelQuote,
  attachRef,
  editing,
  beginEditRef,
  onStartEditing,
  onStopEditing,
  onSent,
}: {
  ticketId: number
  userId: number
  // Avisa a área da conversa que a mensagem saiu daqui: ela sempre desce ao fim.
  onSent: () => void
  // A mensagem que o responsável está editando: o campo de edição toma o lugar do compositor, que
  // guarda o rascunho (texto, arquivo, áudio e citação) até a edição terminar.
  editing: Message | null
  // O menu da mensagem pede a edição por aqui, para o compositor guardar o rascunho antes.
  beginEditRef: MutableRefObject<((messageId: number) => void) | null>
  onStartEditing: (messageId: number) => void
  onStopEditing: () => void
  // A área da conversa entrega o arquivo solto; fica null quando o campo não aceita (áudio).
  attachRef: MutableRefObject<((file: File) => void) | null>
  // A mensagem que a próxima resposta cita, escolhida no botão de responder.
  quoted: Message | null
  onCancelQuote: () => void
}) {
  const queryClient = useQueryClient()
  const recorder = useVoiceRecorder()
  // Limpar o erro do gravador na troca de chamado, com uma referência estável para as dependências.
  const clearRecorderError = recorder.setError
  // O texto digitado fica guardado no navegador, por usuário e por chamado, até o envio: fechar a
  // guia, recarregar ou trocar de chamado não perde o que estava escrito.
  const [text, setText] = useState(() => readDraft(userId, ticketId))
  const [textTicketId, setTextTicketId] = useState(ticketId)
  const [file, setFile] = useState<File | null>(null)
  const [voice, setVoice] = useState<Recording | null>(null)
  // O áudio anexado agora, para a troca de chamado liberar a URL fora do render.
  const voiceRef = useRef<Recording | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  // A janela "Enviar contato" aberta no menu do anexo.
  const [contactOpen, setContactOpen] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const messageInput = useRef<HTMLTextAreaElement>(null)
  // O chamado aberto agora: a confirmação do envio pode chegar depois de a pessoa trocar de chamado.
  const shownTicketId = useRef(ticketId)
  useLayoutEffect(() => {
    shownTicketId.current = ticketId
  }, [ticketId])

  // Arquivo, áudio e erros do campo de mensagem são do chamado em que apareceram: ao trocar de
  // chamado saem da tela, senão o arquivo do chamado anterior iria para o cliente do chamado novo e
  // o aviso de erro de um apareceria no outro. O áudio tem a URL liberada aqui, fora do render. A
  // gravação em andamento é descartada junto, sem anexar ao chamado novo.
  const attachedTicketId = useRef(ticketId)
  useLayoutEffect(() => {
    if (attachedTicketId.current === ticketId) return
    attachedTicketId.current = ticketId
    setFile(null)
    setFileError(null)
    clearRecorderError(null)
    if (voiceRef.current) {
      URL.revokeObjectURL(voiceRef.current.url)
      voiceRef.current = null
    }
    setVoice(null)
    if (recorder.recording) recorder.cancel()
  }, [ticketId, recorder.recording, recorder.cancel, clearRecorderError])

  // Trocar de chamado sem sair da tela troca o texto pelo rascunho do chamado novo, e não mistura
  // o que foi escrito em cada um.
  if (textTicketId !== ticketId) {
    setTextTicketId(ticketId)
    setText(readDraft(userId, ticketId))
  }

  // O rascunho volta com o cursor no fim do texto, pronto para continuar a frase.
  useEffect(() => {
    const input = messageInput.current
    if (input && input.value) {
      input.setSelectionRange(input.value.length, input.value.length)
    }
  }, [ticketId])

  // Citar outra mensagem, ou cancelar a citação, muda a mensagem a enviar. Ao citar, o foco vai
  // para o campo, para escrever a resposta.
  const quotedId = quoted?.id
  useEffect(() => {
    if (quotedId !== undefined) messageInput.current?.focus()
  }, [quotedId])

  const insertEmoji = (emoji: string) =>
    insertEmojiAtCursor(messageInput.current, text, emoji, changeText)

  const changeText = (value: string) => {
    setText(value)
    saveDraft(userId, ticketId, value)
  }

  // A mesma regra para o botão de anexo, a colagem e o soltar.
  const attachFile = (chosen: File) => {
    if (chosen.size > maxFileSize) {
      setFileError('O arquivo passa de 16 MB. Escolha um arquivo menor.')
      return
    }
    setFileError(null)
    setFile(chosen)
  }

  const chooseFile = (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = event.target.files?.[0] ?? null
    event.target.value = ''
    if (chosen) attachFile(chosen)
  }

  // Com gravação em andamento ou pronta, colar e soltar não fazem nada.
  const accepts = !editing && !recorder.recording && !voice
  useEffect(() => {
    attachRef.current = accepts ? attachFile : null
  })

  const onPaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const pasted = event.clipboardData.files[0]
    if (!pasted) return // só texto: cola normalmente
    event.preventDefault()
    attachFile(pasted)
  }

  const changeVoice = (recording: Recording | null) => {
    if (voiceRef.current) {
      URL.revokeObjectURL(voiceRef.current.url)
    }
    voiceRef.current = recording
    setVoice(recording)
  }

  const finishRecording = async () => {
    const at = ticketId
    const recording = await recorder.stop()
    // A gravação é do chamado em que começou. Na troca de chamado é o `cancel` do efeito acima que
    // solta o microfone e descarta o áudio; esta checagem cobre o áudio que fecha no mesmo instante
    // da troca, antes de o efeito rodar, para ele não ser anexado no chamado novo.
    if (shownTicketId.current !== at) {
      if (recording) URL.revokeObjectURL(recording.url)
      return
    }
    if (recording && recording.blob.size > maxFileSize) {
      URL.revokeObjectURL(recording.url)
      recorder.setError('O áudio passa de 16 MB. Grave um áudio mais curto.')
      return
    }
    changeVoice(recording)
  }

  // O foco volta ao campo de mensagem quando a edição termina.
  const editingId = editing?.id
  const wasEditing = useRef(false)
  useEffect(() => {
    if (editingId !== undefined) {
      wasEditing.current = true
    } else if (wasEditing.current) {
      wasEditing.current = false
      messageInput.current?.focus()
    }
  }, [editingId])

  // Ao fechar a janela "Enviar contato", o foco volta ao campo de mensagem, como ao terminar a
  // edição. A espera é pelo fechamento da janela, que devolve o foco ao fim dele.
  const wasContactOpen = useRef(false)
  useEffect(() => {
    if (contactOpen) {
      wasContactOpen.current = true
      return
    }
    if (!wasContactOpen.current) {
      return
    }
    wasContactOpen.current = false
    const frame = requestAnimationFrame(() => messageInput.current?.focus())
    return () => cancelAnimationFrame(frame)
  }, [contactOpen])

  // Entrar em edição com uma gravação em andamento a conclui, para o áudio ficar guardado como
  // rascunho em vez de se perder.
  useEffect(() => {
    beginEditRef.current = (messageId) => {
      if (recorder.recording) void finishRecording()
      onStartEditing(messageId)
    }
  })

  const submit = () => {
    const body = text.trim()
    if (!body && !file && !voice) {
      return
    }
    const quotedMessageId = quoted?.id
    // A caixa limpa na hora, como no WhatsApp Web: o balão local assume o conteúdo, e a pessoa já
    // pode escrever e enviar a próxima mensagem. O envio segue na caixa de saída, um de cada vez.
    sendNow({
      ticketId,
      userId,
      body: voice ? '' : body,
      file,
      voice: voice?.blob,
      voiceSeconds: voice?.seconds,
      quotedMessageId,
      queryClient,
    })
    // O texto já saiu: o rascunho daquele chamado sai junto, e a falha fica no balão, nunca de
    // volta no campo.
    changeText('')
    setFile(null)
    changeVoice(null)
    onCancelQuote()
    // Mensagem enviada por aqui sempre desce ao fim, esteja a conversa onde estiver.
    onSent()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      submit()
    }
  }

  // A falha do envio não vira aviso no campo: ela fica no balão do chamado em que aconteceu, com
  // o motivo e o "Reenviar".
  const error = fileError ?? recorder.error

  return (
    <div className="flex flex-col gap-2 border-t border-line-soft p-3">
      {error && !editing && (
        <Alert variant="warning">
          <CircleAlert strokeWidth={1.7} aria-hidden />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {editing ? (
        <MessageEditor
          key={editing.id}
          message={editing}
          ticketId={ticketId}
          hasDraft={!!(text.trim() || file || voice || recorder.recording || quoted)}
          onDone={onStopEditing}
        />
      ) : null}
      {!editing && quoted && <DraftQuote message={quoted} onCancel={onCancelQuote} />}
      {!editing && file && !voice && (
        <div className="flex items-center gap-2 self-start rounded-(--radius-7) border border-line-soft bg-card px-2.5 py-1.5">
          <Paperclip strokeWidth={1.7} className="size-[15px]" aria-hidden />
          <span className="max-w-[240px] truncate">{file.name}</span>
          <span className="mono-num caption text-ink-faint">{formatFileSize(file.size)}</span>
          <Button
            size="icon"
            variant="ghost"
            aria-label="Remover arquivo"
            onClick={() => setFile(null)}
          >
            <X strokeWidth={1.7} aria-hidden />
          </Button>
        </div>
      )}
      {editing ? null : recorder.recording ? (
        <div role="status" aria-label="Gravação de áudio" className="flex items-center gap-2">
          <span className="size-2 rounded-full bg-danger" aria-hidden />
          <span className="flex-1">
            Gravando{' '}
            <span className="mono-num text-ink-soft">{formatDuration(recorder.elapsed)}</span>
          </span>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Cancelar gravação"
            onClick={recorder.cancel}
          >
            <Trash2 strokeWidth={1.7} aria-hidden />
          </Button>
          <Button size="icon" aria-label="Concluir gravação" onClick={finishRecording}>
            <Check strokeWidth={1.7} aria-hidden />
          </Button>
        </div>
      ) : voice ? (
        <div className="flex items-center gap-2">
          <AudioPlayer
            src={voice.url}
            label="Áudio gravado"
            durationSeconds={voice.seconds}
            className="flex-1"
          />
          <Button
            variant="ghost"
            size="icon"
            aria-label="Descartar áudio"
            onClick={() => changeVoice(null)}
          >
            <Trash2 strokeWidth={1.7} aria-hidden />
          </Button>
          <Button size="icon" aria-label="Enviar áudio" onClick={submit}>
            <SendHorizontal strokeWidth={1.7} aria-hidden />
          </Button>
        </div>
      ) : (
        <div className="flex items-end gap-2">
          <input
            ref={fileInput}
            type="file"
            className="hidden"
            aria-label="Arquivo para enviar"
            onChange={chooseFile}
          />
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button variant="ghost" size="icon" aria-label="Anexar arquivo" />}
            >
              <Paperclip strokeWidth={1.7} aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" className="min-w-40">
              <DropdownMenuItem onClick={() => fileInput.current?.click()}>
                <Paperclip strokeWidth={1.7} aria-hidden />
                Arquivo
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setContactOpen(true)}>
                <Contact strokeWidth={1.7} aria-hidden />
                Contato
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <EmojiPicker onSelect={insertEmoji} returnFocus={messageInput} />
          <Textarea
            ref={messageInput}
            aria-label={file ? 'Legenda do arquivo' : 'Mensagem'}
            placeholder={file ? 'Legenda (opcional)' : 'Escreva a mensagem'}
            rows={1}
            className="max-h-40 min-h-9"
            value={text}
            onChange={(event) => changeText(event.target.value)}
            onKeyDown={onKeyDown}
            onPaste={onPaste}
          />
          {!text.trim() && !file ? (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Gravar áudio"
              onClick={() => {
                setFileError(null)
                void recorder.start()
              }}
            >
              <Mic strokeWidth={1.7} aria-hidden />
            </Button>
          ) : (
            <Button size="icon" aria-label="Enviar mensagem" onClick={submit}>
              <SendHorizontal strokeWidth={1.7} aria-hidden />
            </Button>
          )}
        </div>
      )}
      {contactOpen && (
        <SendContactDialog
          ticketId={ticketId}
          quotedMessageId={quoted?.id}
          onSent={() => {
            onCancelQuote()
            onSent()
          }}
          onClose={() => setContactOpen(false)}
        />
      )}
    </div>
  )
}

// Destaque da área enquanto um arquivo é arrastado sobre ela.
function DropOverlay() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none absolute inset-0 z-50 rounded-[inherit] bg-accent-soft p-2"
    >
      <div className="flex h-full flex-col items-center justify-center gap-3 rounded-(--radius-8) border-2 border-dashed border-primary text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Paperclip strokeWidth={1.7} className="size-6" aria-hidden />
        </span>
        <p className="title-drawer text-accent-strong">Solte para anexar</p>
        <p className="caption text-ink-soft">Um arquivo por vez, até 16 MB.</p>
      </div>
    </div>
  )
}

export function ConversationCard({
  ticket,
  user,
  onRegister,
  onResumePending,
  modern = false,
  className,
}: {
  ticket: TicketDetail
  user: User
  onRegister: () => void
  // Abre a janela Retomar chamado, que escolhe um dos pendentes do contato (spec #332).
  onResumePending: () => void
  modern?: boolean
  // A tela Chamados define a altura do cartão; a ficha do chamado segue com a própria.
  className?: string
}) {
  const { data: messages = [] } = useMessages(ticket.id)
  const { data: logs = [] } = useAssignments(ticket.id)
  const queryClient = useQueryClient()
  const outbox = useOutbox(user.id, ticket.id)
  const retry = useRetryMessage(ticket.id)
  const react = useReactToMessage(ticket.id)
  const transcribe = useTranscribeMessage(ticket.id)
  const list = useRef<HTMLDivElement>(null)
  const canReply = conducts(ticket, user)
  // O aviso de pendentes no contato vale para o chamado em atendimento e para o da fila, que só
  // avisa: retomar exige assumir antes (spec #332).
  const pendings = ticket.pendingTickets ?? []
  const showPendingNotice =
    (ticket.status === 'in_progress' || ticket.status === 'queued') && pendings.length > 0
  const canResumePendingNow = canResumePending(ticket, user)
  // Chamado que não está mais com o usuário (encerrado, transferido, cancelado, devolvido) não
  // mostra rascunho: o que estava guardado é descartado, para não voltar num chamado futuro.
  useEffect(() => {
    if (!canReply) {
      clearDraft(user.id, ticket.id)
    }
  }, [canReply, user.id, ticket.id])
  // A citação em preparo é deste chamado: trocar de chamado a descarta, e perder o direito de
  // responder (transferência, encerramento) também.
  const [quoting, setQuoting] = useState<number | null>(null)
  const [quotingTicketId, setQuotingTicketId] = useState(ticket.id)
  if (quotingTicketId !== ticket.id) {
    setQuotingTicketId(ticket.id)
    setQuoting(null)
  }
  // Sem direito de responder, a citação em preparo é descartada de vez: ao reassumir, o campo volta limpo.
  if (!canReply && quoting !== null) setQuoting(null)
  const byId = useMemo(() => new Map(messages.map((m) => [m.id, m])), [messages])
  // A conversa já carregou um envio confirmado: o balão local sai e o do servidor fica no lugar.
  useEffect(() => {
    pruneConfirmed(user.id, ticket.id, new Set(messages.map((message) => message.id)))
  }, [messages, user.id, ticket.id])
  // O eco do servidor de um envio que ainda está saindo não aparece: o balão local já está na tela.
  const shownMessages = useMemo(() => {
    const confirmed = new Set(
      outbox.filter((item) => item.serverId !== undefined).map((item) => item.serverId!),
    )
    const claimed = new Set<string>()
    return messages.filter(
      (message) => !confirmed.has(message.id) && !isLocalEcho(message, user.id, ticket.id, claimed),
    )
  }, [messages, outbox, user.id, ticket.id])
  // A mensagem local tem as mesmas peças de uma do servidor, com id negativo estável (a ordem do
  // envio) e o endereço blob do arquivo ou áudio que ainda não foi gravado no servidor.
  const localMessage = (item: OutboxItem): Message => {
    const type: MessageType =
      item.kind === 'voice'
        ? 'audio'
        : item.kind === 'file'
          ? item.mimeType?.startsWith('image/')
            ? 'image'
            : item.mimeType?.startsWith('video/')
              ? 'video'
              : 'document'
          : 'text'
    const status: MessageStatus =
      item.status === 'sending'
        ? 'pending'
        : item.status === 'confirmed'
          ? (item.serverStatus ?? 'pending')
          : 'failed'
    const quoted = item.quotedMessageId !== undefined ? byId.get(item.quotedMessageId) : undefined
    return {
      // Confirmado, o balão já pode ser excluído pelo id real do servidor até a conversa carregar.
      id: item.serverId ?? -item.sequence,
      ticketId: ticket.id,
      direction: 'outbound',
      origin: 'agent',
      type,
      body: type === 'audio' ? null : item.body,
      status,
      failureReason: item.failureReason,
      sentAt: item.createdAt,
      author: { id: user.id, name: user.name },
      media:
        type === 'text'
          ? null
          : {
              id: -item.sequence,
              mimeType: item.mimeType ?? '',
              fileName: item.kind === 'file' ? (item.fileName ?? 'Arquivo') : null,
              sizeBytes: item.sizeBytes ?? 0,
              durationSeconds: item.durationSeconds ?? null,
            },
      reactions: { customer: null, sector: null },
      quote: quoted
        ? { messageId: quoted.id, type: quoted.type, text: null }
        : item.quotedMessageId !== undefined
          ? { messageId: item.quotedMessageId, type: null, text: null }
          : null,
      editedAt: null,
      deletion: null,
      contactCards: null,
      preview: null,
      transcription: null,
    }
  }
  // "Excluir para mim" de um balão que nunca chegou ao servidor: só o registro do navegador sai.
  const [localDeleting, setLocalDeleting] = useState<OutboxItem | null>(null)
  const [localDeletingTicketId, setLocalDeletingTicketId] = useState(ticket.id)
  if (localDeletingTicketId !== ticket.id) {
    setLocalDeletingTicketId(ticket.id)
    setLocalDeleting(null)
  }
  const quotedDraft = canReply && quoting !== null ? (byId.get(quoting) ?? null) : null
  // A mensagem citada que o XET passou a ocultar (excluída para todos ou para mim, aqui ou em outra
  // sessão) sai da citação em preparo, para o conteúdo não ficar no compositor; o texto digitado fica.
  if (quotedDraft && isHiddenByXet(quotedDraft)) setQuoting(null)
  // A edição e a janela de exclusão são deste chamado, e só do responsável. Trocar de chamado, perder
  // o direito de responder ou a mensagem sair do alcance (excluída por outra via) as encerra; o que
  // vale é a confirmação do servidor.
  const [editingId, setEditingId] = useState<number | null>(null)
  const beginEdit = useRef<((messageId: number) => void) | null>(null)
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [changingTicketId, setChangingTicketId] = useState(ticket.id)
  if (changingTicketId !== ticket.id) {
    setChangingTicketId(ticket.id)
    setEditingId(null)
    setDeletingId(null)
  }
  const changeable = (id: number | null) => {
    const message = id === null || !canReply ? undefined : byId.get(id)
    return message && messageChanges(message) ? message : null
  }
  const editing = changeable(editingId)
  const deleting = changeable(deletingId)
  if (editingId !== null && !editing && messages.length > 0) setEditingId(null)
  if (deletingId !== null && !deleting && messages.length > 0) setDeletingId(null)

  // Arrastar e soltar na área inteira da conversa.
  const attach = useRef<((file: File) => void) | null>(null)
  const depth = useRef(0)
  const [dragging, setDragging] = useState(false)
  const hasFiles = (event: DragEvent) => event.dataTransfer.types.includes('Files')
  // O cartão sempre cancela o soltar, para o navegador não abrir o arquivo na aba. Destaque e
  // anexo só valem com `canReply` e o campo aceitando (sem gravação nem áudio pronto).
  const accepting = () => canReply && attach.current !== null
  const dropProps = {
    onDragEnter: (event: DragEvent) => {
      if (!hasFiles(event) || !accepting()) return
      event.preventDefault()
      depth.current += 1
      setDragging(true)
    },
    onDragOver: (event: DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault() // o navegador não abre o arquivo na aba
      event.dataTransfer.dropEffect = accepting() ? 'copy' : 'none'
    },
    onDragLeave: () => {
      depth.current = Math.max(0, depth.current - 1)
      if (depth.current === 0) setDragging(false)
    },
    onDrop: (event: DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault()
      depth.current = 0
      setDragging(false)
      const dropped = event.dataTransfer.files[0] // vários: só o primeiro
      if (dropped && accepting()) attach.current?.(dropped)
    },
  }

  // A conversa segue a mensagem mais recente enquanto a pessoa está no fim; rolada para cima, ela
  // fica onde está, e as mensagens que chegam contam no botão de ir ao fim (regra 44 de
  // conversation.md). "No fim" tem uma tolerância em pixels, para arredondamento e zoom não
  // fazerem o botão piscar. O contador é só da tela: não vai à API nem ao banco.
  const [following, setFollowing] = useState(true)
  const [missed, setMissed] = useState(0)
  // A intenção em ref: o observador de altura e o efeito das mensagens leem o valor atual sem
  // esperar o próximo render.
  const followingRef = useRef(true)
  const follow = (value: boolean) => {
    followingRef.current = value
    setFollowing(value)
  }
  // O maior id de mensagem já visto neste chamado: null até a primeira carga, que abre no fim.
  const seen = useRef<{ ticket: number; newest: number | null }>({
    ticket: ticket.id,
    newest: null,
  })
  // A rolagem do botão é suave: ele some já no clique, e os eventos de rolagem do meio do caminho
  // não são a pessoa saindo do fim, então não podem trazê-lo de volta nem contar a mensagem que
  // chegue enquanto a tela desce. Se a pessoa puxar a tela para cima no meio da descida, a
  // descida automática para: ela fica onde está, e a próxima mensagem conta no botão. O
  // temporizador é a rede de segurança, se a rolagem não chegar ao fim.
  const settling = useRef(false)
  const settleTimer = useRef<number | null>(null)
  // Último scrollTop visto: diz se o passo de rolagem foi para cima (a mão da pessoa) ou para
  // baixo (a descida automática).
  const lastTop = useRef(0)
  // Altura do conteúdo na última rolagem: com a altura parada, uma mudança de posição é a mão da
  // pessoa; com a altura mudando, é o layout que está assentando e não tira a conversa do fim.
  const scrollHeight = useRef(0)
  // A pessoa pediu para subir pela roda, pelo teclado ou pelo dedo: só isso tira a conversa do fim.
  const manualUp = useRef(false)
  // A primeira comparação parte do que a lista já mostra, e não de zero (posição e altura): sem
  // isso, o primeiro evento de rolagem veria a altura mudar e a posição subir sem ninguém ter
  // tocado na tela. Trocar de chamado semeia de novo.
  const seededTicket = useRef<number | null>(null)
  useLayoutEffect(() => {
    const element = list.current
    if (!element || seededTicket.current === ticket.id) return
    seededTicket.current = ticket.id
    lastTop.current = element.scrollTop
    scrollHeight.current = element.scrollHeight
  }, [ticket.id])
  const stopSettling = () => {
    settling.current = false
    if (settleTimer.current !== null) {
      window.clearTimeout(settleTimer.current)
      settleTimer.current = null
    }
  }
  const distanceToEnd = (element: HTMLElement) =>
    element.scrollHeight - element.scrollTop - element.clientHeight
  useEffect(() => stopSettling, [])
  const scrollToEnd = (smooth: boolean) => {
    const element = list.current
    if (!element) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    stopSettling()
    settling.current = smooth && !reducedMotion
    if (settling.current) {
      settleTimer.current = window.setTimeout(() => {
        stopSettling()
        const current = list.current
        if (current && distanceToEnd(current) > NEAR_END_PX) {
          follow(false)
        }
      }, 1000)
    }
    element.scrollTo({
      top: element.scrollHeight,
      behavior: settling.current ? 'smooth' : 'auto',
    })
  }
  // A roda, o teclado e o dedo são a mão da pessoa: para cima tiram a conversa do fim; para baixo
  // devolvem a decisão ao próprio fim.
  const onWheel = (event: WheelEvent) => {
    if (event.deltaY < 0) manualUp.current = true
    else if (event.deltaY > 0) manualUp.current = false
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowUp' || event.key === 'PageUp' || event.key === 'Home') {
      manualUp.current = true
    } else if (event.key === 'ArrowDown' || event.key === 'PageDown' || event.key === 'End') {
      manualUp.current = false
    }
  }
  const touchY = useRef<number | null>(null)
  const onTouchStart = (event: TouchEvent) => {
    touchY.current = event.touches[0]?.clientY ?? null
  }
  const onTouchMove = (event: TouchEvent) => {
    const y = event.touches[0]?.clientY
    if (y == null || touchY.current == null) return
    if (y > touchY.current + 2) manualUp.current = true
    else if (y < touchY.current - 2) manualUp.current = false
    touchY.current = y
  }
  // O botão aparece fora do fim, e o contador zera ao chegar nele por qualquer caminho.
  const onScroll = () => {
    const element = list.current
    if (!element) return
    const top = element.scrollTop
    const height = element.scrollHeight
    const distance = distanceToEnd(element)
    const movingUp = top < lastTop.current - 1
    const heightChanged = height !== scrollHeight.current
    lastTop.current = top
    scrollHeight.current = height
    const end = distance <= NEAR_END_PX
    if (settling.current && movingUp) {
      // Rolagem manual para cima no meio da descida: cancela a descida automática. A conversa
      // fica onde a pessoa a deixou e a mensagem que chegar agora conta no botão.
      stopSettling()
      follow(false)
      return
    }
    if (end) stopSettling()
    if (end || settling.current) {
      follow(true)
      setMissed(0)
    } else if (manualUp.current || !heightChanged) {
      // Fora do fim, pela mão da pessoa: a conversa fica onde está e o que chegar conta no botão.
      // Quando só o layout se ajusta (a altura muda junto), ela continua seguindo o fim.
      follow(false)
    }
  }
  // Uma mensagem nova: no fim, desce junto; fora do fim, fica onde está e conta. Edição, exclusão,
  // reação e mudança de situação de entrega não mudam o id da mensagem e não contam.
  useEffect(() => {
    const element = list.current
    const newest = messages.reduce((max, message) => Math.max(max, message.id), 0)
    if (seen.current.ticket !== ticket.id) {
      // Trocar de chamado abre no fim, sem botão e sem contador herdado.
      seen.current = { ticket: ticket.id, newest: null }
      follow(true)
      setMissed(0)
    }
    const before = seen.current.newest
    if (before === null) {
      // Primeira carga deste chamado: abre no fim, sem contar o que já estava lá.
      seen.current.newest = newest || null
      if (newest > 0) element?.scrollTo({ top: element.scrollHeight })
      return
    }
    seen.current.newest = newest
    if (newest <= before) return
    if (following) {
      element?.scrollTo({ top: element.scrollHeight })
    } else {
      setMissed((count) => count + messages.filter((message) => message.id > before).length)
    }
  }, [messages, ticket.id, following])
  // Avisos do sistema não contam, mas também não puxam a conversa para baixo; no fim, continuam
  // descendo junto com o resto.
  useEffect(() => {
    // Durante a descida suave do botão, o salto daqui cancelaria a animação e o temporizador de
    // segurança: a rolagem já está a caminho.
    if (following && !settling.current) list.current?.scrollTo({ top: list.current.scrollHeight })
  }, [logs.length, following])
  // A altura do conteúdo muda sozinha depois de rolar (a largura e as fontes assentam, um aviso
  // entra): quem estava no fim continua no fim, e quem estava lendo mais acima fica onde está. Sem
  // isso, abrir o chamado podia deixar a última mensagem por baixo do fim.
  useEffect(() => {
    const element = list.current
    const content = element?.firstElementChild
    if (!element || !content) return
    const observer = new ResizeObserver(() => {
      // Quem está seguindo o fim continua no fim quando a altura assenta; quem saiu, pela mão da
      // pessoa, fica onde está e não é arrastado de volta.
      if (followingRef.current) {
        element.scrollTop = element.scrollHeight
        setMissed(0)
      }
    })
    observer.observe(content)
    return () => observer.disconnect()
  }, [ticket.id, messages.length, logs.length, outbox.length])

  let notice: string | null = null
  if (ticket.status === 'pending') {
    // O pendente é só leitura; a explicação fica no rodapé, com o Retomar no topo da tela.
    notice = null
  } else if (ticket.status === 'closed') {
    notice = ticket.closureType === 'cancelled' ? 'Chamado cancelado.' : 'Chamado encerrado.'
  } else if (!ticket.assignee) {
    notice = ticket.previous
      ? `Transferido de ${ticket.previous.sectorName}. Assuma o chamado e envie a primeira mensagem ao cliente.`
      : 'Chamado na fila. Assuma o chamado para responder.'
  } else if (!canReply) {
    notice = `Chamado com ${ticket.assignee.name}. Peça a transferência para responder.`
  }

  return (
    <Card
      role="region"
      aria-label="Conversa"
      className={cn('relative h-[70dvh] lg:h-[calc(100dvh-150px-var(--header-height))]', className)}
      {...dropProps}
    >
      {canReply && dragging && <DropOverlay />}
      {showPendingNotice && (
        <div className="border-b border-line-soft p-3">
          <Alert variant="warning">
            <CirclePause strokeWidth={1.7} aria-hidden />
            <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
              <span>
                Este contato tem {pendings.length}{' '}
                {pendings.length === 1 ? 'chamado pendente' : 'chamados pendentes'}.
                {ticket.status === 'queued' && ' Assuma o chamado para retomar o pendente.'}
                {ticket.status === 'in_progress' &&
                  !canResumePendingNow &&
                  ' Só quem atende este chamado pode retomar o pendente.'}
              </span>
              {canResumePendingNow && (
                <Button variant="outline" size="sm" onClick={onResumePending}>
                  <CirclePlay strokeWidth={1.7} aria-hidden />
                  Retomar chamado
                </Button>
              )}
            </AlertDescription>
          </Alert>
        </div>
      )}
      {needsRegistration(ticket) && (
        <div className="border-b border-line-soft p-3">
          <Alert variant="warning">
            <CircleAlert strokeWidth={1.7} aria-hidden />
            <AlertDescription className="flex flex-col items-start gap-2">
              Contato não cadastrado. Cadastre o contato e vincule-o a um órgão antes de encerrar.
              <Button variant="outline" size="sm" onClick={onRegister}>
                Cadastrar contato
              </Button>
            </AlertDescription>
          </Alert>
        </div>
      )}
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div
          ref={list}
          onScroll={onScroll}
          onWheel={onWheel}
          onKeyDown={onKeyDown}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          className={cn(
            'flex-1 overflow-y-auto px-4 py-4',
            modern && 'border-y border-line-soft bg-background [[data-contrast=high]_&]:bg-muted',
          )}
        >
          {shownMessages.length > 0 || logs.length > 0 || outbox.length > 0 ? (
            <ol className="flex flex-col gap-2">
              {timeline(shownMessages, logs, outbox).map((item) => {
                if (item.kind === 'assignment') {
                  return (
                    <AssignmentEntry key={`log-${item.log.id}`} log={item.log} modern={modern} />
                  )
                }
                if (item.kind === 'outbox') {
                  const message = localMessage(item.item)
                  return (
                    <MessageBubble
                      key={`outbox-${item.item.requestId}`}
                      message={message}
                      modern={modern}
                      canRetry={canReply}
                      retrying={retry.isPending}
                      onRetry={() =>
                        item.item.serverId !== undefined
                          ? retry.mutate(item.item.serverId)
                          : retryOutbox(user.id, ticket.id, item.item.requestId, queryClient)
                      }
                      onDelete={
                        item.item.status === 'failed' ||
                        (item.item.status === 'confirmed' && item.item.serverStatus === 'failed')
                          ? () => setLocalDeleting(item.item)
                          : item.item.status === 'sending'
                            ? () => {}
                            : undefined
                      }
                      // Em envio, o menu só explica por que editar e excluir não cabem, como no
                      // balão do servidor; com falha, o Excluir abre a janela só do registro local.
                      onEdit={item.item.status === 'confirmed' ? undefined : () => {}}
                      localSrc={item.item.url}
                      local
                      hideDeleted
                    />
                  )
                }
                return (
                  <MessageBubble
                    key={`message-${item.message.id}`}
                    message={item.message}
                    quoted={quotedOf(item.message, byId)}
                    modern={modern}
                    canRetry={canReply}
                    retrying={retry.isPending}
                    onRetry={() => retry.mutate(item.message.id)}
                    onReact={
                      canReply
                        ? (emoji) =>
                            react.mutate({ messageId: item.message.id, emoji, actor: user })
                        : undefined
                    }
                    onReply={canReply ? () => setQuoting(item.message.id) : undefined}
                    onEdit={
                      canReply
                        ? () => (beginEdit.current ?? setEditingId)(item.message.id)
                        : undefined
                    }
                    onDelete={canReply ? () => setDeletingId(item.message.id) : undefined}
                    onTranscribe={() => transcribe.mutate(item.message.id)}
                    transcribing={transcribe.isPending && transcribe.variables === item.message.id}
                    hideDeleted
                  />
                )
              })}
            </ol>
          ) : (
            <Empty>
              <EmptyMedia>
                <MessagesSquare strokeWidth={1.7} aria-hidden />
              </EmptyMedia>
              <EmptyDescription>Nenhuma mensagem.</EmptyDescription>
            </Empty>
          )}
        </div>
        {!following && (
          // Por cima do último balão, sem cobrir o campo de mensagem (que fica fora desta área).
          <div className="pointer-events-none absolute right-4 bottom-4 z-10">
            <Button
              variant="outline"
              size="icon"
              aria-label={
                missed > 0
                  ? `Ir para a última mensagem, ${missed} ${missed === 1 ? 'nova' : 'novas'}`
                  : 'Ir para a última mensagem'
              }
              title="Ir para a última mensagem"
              onClick={() => {
                manualUp.current = false
                scrollToEnd(true)
                follow(true)
                setMissed(0)
              }}
              className="pointer-events-auto size-9 rounded-full border-line bg-card shadow-(--shadow) hover:border-ink-faint"
            >
              <ArrowDown strokeWidth={1.7} className="size-[17px]" aria-hidden />
              {missed > 0 && (
                <span
                  aria-hidden
                  className="mono-num absolute -top-1.5 -right-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-card bg-primary px-1 text-[calc(10px*var(--text-scale))] leading-none font-medium text-primary-foreground"
                >
                  {missed > 99 ? '99+' : missed}
                </span>
              )}
            </Button>
          </div>
        )}
      </div>
      {retry.error && (
        <div className="px-3 pb-2">
          <Alert variant="warning">
            <CircleAlert strokeWidth={1.7} aria-hidden />
            <AlertDescription>{retry.error.message}</AlertDescription>
          </Alert>
        </div>
      )}
      {deleting && (
        <DeleteMessageDialog
          key={deleting.id}
          message={deleting}
          ticketId={ticket.id}
          onClose={() => setDeletingId(null)}
        />
      )}
      {localDeleting && (
        <DeleteMessageDialog
          key={`local-${localDeleting.requestId}`}
          message={localMessage(localDeleting)}
          ticketId={ticket.id}
          onClose={() => setLocalDeleting(null)}
          // O envio confirmado (falhou no WhatsApp) já tem id no servidor: "Excluir para mim" passa
          // pela API como qualquer mensagem com falha. Só o que nunca chegou ao servidor apaga o
          // registro local.
          onDeleteLocal={
            localDeleting.serverId === undefined
              ? () => deleteOutbox(user.id, ticket.id, localDeleting.requestId)
              : undefined
          }
        />
      )}
      {canReply ? (
        <Composer
          ticketId={ticket.id}
          userId={user.id}
          attachRef={attach}
          quoted={quotedDraft && !isHiddenByXet(quotedDraft) ? quotedDraft : null}
          onCancelQuote={() => setQuoting(null)}
          editing={editing}
          beginEditRef={beginEdit}
          onStartEditing={setEditingId}
          onStopEditing={() => setEditingId(null)}
          onSent={() => {
            manualUp.current = false
            follow(true)
            setMissed(0)
            scrollToEnd(false)
          }}
        />
      ) : ticket.status === 'pending' ? (
        <div
          role="status"
          aria-label="Somente leitura"
          className="caption flex shrink-0 items-center gap-2 border-t border-line-soft px-4 py-3 text-ink-soft"
        >
          <Lock strokeWidth={1.7} className="size-[15px] shrink-0" aria-hidden />
          <span>Somente leitura. Retome o chamado para responder ao contato.</span>
        </div>
      ) : (
        notice && (
          <div className="border-t border-line-soft p-3">
            <Alert variant="warning">
              <CircleAlert strokeWidth={1.7} aria-hidden />
              <AlertDescription>{notice}</AlertDescription>
            </Alert>
          </div>
        )
      )}
    </Card>
  )
}

type ShownField = Exclude<CorrectionChange['field'], 'spoke_with'>

const correctionFields: Record<ShownField, string> = {
  subject: 'Assunto',
  resolution: 'Resolução',
  organization: 'Órgão',
  modules: 'Módulos',
  started_at: 'Início',
  ended_at: 'Fim',
}

type ShownChange = CorrectionChange & { field: ShownField }

function isShown(change: CorrectionChange): change is ShownChange {
  return change.field !== 'spoke_with'
}

function correctionValue(field: ShownField, value: CorrectionChange['from']) {
  if (value === null || value.length === 0) {
    return 'Não informado'
  }
  if (Array.isArray(value)) {
    return value.join(', ')
  }
  return field === 'started_at' || field === 'ended_at' ? formatDateTime(value) : value
}

// Histórico de alterações do atendimento encerrado: autor, data, motivo e
// valores anteriores e novos de cada campo corrigido.
// As mudanças de "Falou com" de correções antigas não aparecem, e a correção que
// só mudou isso sai da lista (a API as devolve até a migração que apaga esses dados).
function CorrectionHistory({ corrections: all }: { corrections: Correction[] }) {
  const corrections = all
    .map((c) => ({ ...c, changes: c.changes.filter(isShown) }))
    .filter((c) => c.changes.length > 0)
  return (
    <section>
      <h3 className="overline text-ink-soft">Histórico de alterações</h3>
      {corrections.length === 0 ? (
        <p className="caption text-ink-faint">Nenhuma correção.</p>
      ) : (
        <ol aria-label="Histórico de alterações" className="mt-1 flex flex-col gap-2">
          {corrections.map((correction) => (
            <li
              key={correction.id}
              className="rounded-(--radius-7) border border-line-soft bg-card px-3 py-2"
            >
              <p className="caption text-ink-faint">
                {correction.actor?.name ?? 'Sistema'} ·{' '}
                <span className="mono-num">{formatDateTime(correction.createdAt)}</span>
              </p>
              <p className="whitespace-pre-wrap break-words">Motivo: {correction.reason}</p>
              <dl className="mt-1 flex flex-col gap-1">
                {correction.changes.map((change) => (
                  <div key={change.field}>
                    <dt className="label text-ink-soft">{correctionFields[change.field]}</dt>
                    <dd className="caption break-words">
                      <span className="text-ink-faint line-through">
                        {correctionValue(change.field, change.from)}
                      </span>{' '}
                      → {correctionValue(change.field, change.to)}
                    </dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

// Situação do lançamento no legado 4R na ficha (spec #410, #421): faixa no topo de Detalhes, no
// tom do estado, com ícone, pílula e o detalhe, na versão B aprovada. No erro, o motivo em
// português e o Tentar de novo logo abaixo. A API só manda o bloco para o supervisor do
// setor do chamado e para o administrador, então o atendente não vê nada.
// Os três estados da faixa na versão B aprovada: cada um com o seu tom, a sua pílula e o seu
// ícone. O status vem da API e é um destes três (spec #410, #421).
const launchBand: Record<
  LegacyLaunch['status'],
  { label: string; tone: 'success' | 'danger' | 'neutral'; icon: LucideIcon; band: string }
> = {
  failed: {
    label: 'Erro',
    tone: 'danger',
    icon: CircleAlert,
    band: 'bg-danger-soft text-danger',
  },
  launched: {
    label: 'Lançado',
    tone: 'success',
    icon: CircleCheck,
    band: 'bg-success-soft text-success',
  },
  pending: {
    label: 'A lançar',
    tone: 'neutral',
    icon: Clock,
    band: 'bg-surface-2 text-foreground',
  },
}

function LegacyLaunchBanner({ ticketId, launch }: { ticketId: number; launch: LegacyLaunch }) {
  const retry = useRetryLegacyLaunch()
  const [notice, setNotice] = useState<string | null>(null)
  const failed = launch.status === 'failed'
  const launched = launch.status === 'launched'
  const band = launchBand[launch.status]
  const Icon = band.icon

  function tryAgain() {
    setNotice(null)
    retry.mutate(ticketId, {
      // Com a fila pausada, a API recusa com 409 e o caminho para retomar.
      onError: (error) =>
        setNotice(error instanceof ApiError ? error.message : 'Erro inesperado. Tente novamente.'),
    })
  }

  return (
    <div
      role="status"
      aria-label="Lançamento no 4R"
      className={cn('flex flex-col gap-2 rounded-(--radius-9) px-3 py-2.5', band.band)}
    >
      <div className="flex items-start gap-2">
        <Icon strokeWidth={1.7} className="mt-0.5 size-[15px] shrink-0" aria-hidden />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="body-strong flex flex-wrap items-center gap-2">
            Lançamento no 4R <Badge tone={band.tone}>{band.label}</Badge>
          </p>
          <p className="caption break-words">
            {launched ? (
              <>
                nº <span className="mono-num">{launch.legacyNumber}</span> em{' '}
                <span className="mono-num">
                  {launch.launchedAt ? formatDateTime(launch.launchedAt) : '—'}
                </span>
              </>
            ) : failed ? (
              (launch.errorReason ?? 'O lançamento falhou. Tente de novo.')
            ) : (
              'Aguardando o lançamento.'
            )}
          </p>
        </div>
      </div>
      {failed && (
        <div className="flex flex-col items-start gap-1.5 pl-[23px]">
          <Button variant="outline" size="sm" onClick={tryAgain} disabled={retry.isPending}>
            <RotateCcw strokeWidth={1.7} aria-hidden />
            Tentar de novo
          </Button>
          {notice && (
            <p role="alert" className="caption">
              {notice}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

function DetailsTab({ ticket }: { ticket: TicketDetail }) {
  const status = ticketStatusLabel(ticket.status, ticket.closureType)
  const cancelled = ticket.closureType === 'cancelled'
  // O cancelado e o mesclado não lançam o atendimento: não têm formulário de encerramento nem
  // correções, e o mesclado perde assunto, resolução e módulos para o chamado original (spec #332).
  const merged = ticket.closureType === 'merged'
  const closed = ticket.status === 'closed' && !cancelled && !merged
  const { data: modules = [] } = useTicketModules(ticket.id, closed)
  const { data: corrections } = useCorrections(ticket.id, closed)
  const row = (label: string, value: ReactNode) => (
    <div>
      <dt className="label text-ink-soft">{label}</dt>
      <dd>{value}</dd>
    </div>
  )
  return (
    <div className="flex flex-col gap-3">
      {ticket.legacyLaunch && (
        <LegacyLaunchBanner ticketId={ticket.id} launch={ticket.legacyLaunch} />
      )}
      <dl className="flex flex-col gap-3">
        {(ticket.previous || ticket.next) && <TransferChain ticket={ticket} />}
        {row('Protocolo', <span className="mono-num">{ticket.protocol}</span>)}
        {row('Situação', <Badge tone={status.tone}>{status.label}</Badge>)}
        {row('Canal', ticket.channel === 'phone' ? <PhoneTag /> : 'WhatsApp')}
        {row('Setor', ticket.sector.name)}
        {row(
          'Contato',
          <>
            {ticket.contact.name}
            <PhoneCopy phone={ticket.contact.phone} />
          </>,
        )}
        {row(
          'Órgão',
          ticket.organization
            ? organizationLabel(ticket.organization.name, ticket.organization.municipality.name)
            : 'Não cadastrado',
        )}
        {row('Responsável', ticket.assignee?.name ?? 'Sem responsável')}
        {row('Chegada', <span className="mono-num">{formatDateTime(ticket.arrivedAt)}</span>)}
        {ticket.assignedAt &&
          row('Assumido em', <span className="mono-num">{formatDateTime(ticket.assignedAt)}</span>)}
        {ticket.closedAt &&
          row(
            cancelled ? 'Cancelado em' : merged ? 'Mesclado em' : 'Encerrado em',
            <span className="mono-num">{formatDateTime(ticket.closedAt)}</span>,
          )}
        {closed && (
          <>
            {row('Assunto', ticket.subject)}
            {row(
              'Resolução',
              <span className="whitespace-pre-wrap break-words">{ticket.resolution}</span>,
            )}
            {row(
              'Módulos',
              <span className="flex flex-wrap gap-1">
                {modules.map((module) => (
                  <Badge key={module.id} variant="tag">
                    {module.name}
                  </Badge>
                ))}
              </span>,
            )}
            {row('Início', <span className="mono-num">{formatDateTime(ticket.startedAt)}</span>)}
            {ticket.endedAt &&
              row('Fim', <span className="mono-num">{formatDateTime(ticket.endedAt)}</span>)}
          </>
        )}
        {corrections && <CorrectionHistory corrections={corrections} />}
      </dl>
    </div>
  )
}

function HistoryTab({ ticket }: { ticket: TicketDetail }) {
  const contact = useContactHistory(ticket.contact.id)
  const organization = useOrganizationHistory(ticket.organization?.id)
  const history = useHistoryTarget()
  return (
    <div className="flex flex-col gap-4">
      <section>
        <h3 className="overline text-ink-soft">Do contato</h3>
        <TicketHistoryList
          label="Chamados do contato"
          entries={contact.data?.items.slice(0, 5)}
          currentTicketId={ticket.id}
        />
        {contact.data && contact.data.total > 5 && (
          <Button
            variant="outline"
            className="mt-2 w-full"
            onClick={() =>
              history.open({ kind: 'contact', id: ticket.contact.id, name: ticket.contact.name })
            }
          >
            <History strokeWidth={1.7} aria-hidden />
            Ver os {contact.data.total} chamados
          </Button>
        )}
      </section>
      {ticket.organization && (
        <section>
          <h3 className="overline text-ink-soft">Do órgão</h3>
          <TicketHistoryList
            label="Chamados do órgão"
            entries={organization.data?.items.slice(0, 5)}
            currentTicketId={ticket.id}
          />
          {organization.data && organization.data.total > 5 && (
            <Button
              variant="outline"
              className="mt-2 w-full"
              onClick={() =>
                history.open({
                  kind: 'organization',
                  id: ticket.organization!.id,
                  name: organizationLabel(
                    ticket.organization!.name,
                    ticket.organization!.municipality.name,
                  ),
                })
              }
            >
              <History strokeWidth={1.7} aria-hidden />
              Ver os {organization.data.total} chamados
            </Button>
          )}
        </section>
      )}
      <HistorySheet target={history.target} onClose={history.close} currentTicketId={ticket.id} />
    </div>
  )
}

// Cadeia de transferências entre setores, no topo de Detalhes: a origem abre em /atendimentos/:id
// (só leitura), este atendimento e o destino, que só mostra setor e protocolo.
function TransferChain({ ticket }: { ticket: TicketDetail }) {
  const { previous, next } = ticket
  const step = (children: ReactNode, current = false) => (
    <li className="relative pb-3 last:pb-0">
      <span
        aria-hidden
        className={cn(
          'absolute top-1.5 -left-4.5 size-2.5 rounded-full border-2',
          current ? 'border-primary bg-primary' : 'border-line bg-card',
        )}
      />
      {children}
    </li>
  )
  return (
    <section aria-label="Cadeia de transferências">
      <h3 className="overline text-ink-soft">Transferências</h3>
      <ol className="mt-2 flex flex-col border-l border-line-soft pl-3">
        {previous &&
          step(
            <section aria-label="Chamado anterior" className="flex flex-col gap-0.5">
              <p>
                {previous.sectorName} · <span className="mono-num">{previous.protocol}</span>
              </p>
              <p className="caption text-ink-faint">
                Origem
                {previous.closedByName && ` · transferido por ${previous.closedByName}`}
              </p>
              {previous.reason && (
                <p className="caption whitespace-pre-wrap break-words">
                  <span className="text-ink-soft">Motivo: </span>
                  {previous.reason}
                </p>
              )}
              {previous.subject && (
                <p className="caption">
                  <span className="text-ink-soft">Assunto: </span>
                  {previous.subject}
                </p>
              )}
              {previous.resolution && (
                <p className="caption whitespace-pre-wrap break-words">
                  <span className="text-ink-soft">Resolução: </span>
                  {previous.resolution}
                </p>
              )}
              <Link
                to={`/atendimentos/${previous.id}`}
                className="caption text-primary hover:underline"
              >
                Ver chamado anterior
              </Link>
            </section>,
          )}
        {step(
          <p>
            {ticket.sector.name} · <span className="mono-num">{ticket.protocol}</span>
            <span className="caption block text-ink-faint">Este atendimento</span>
          </p>,
          true,
        )}
        {next &&
          step(
            <p>
              {next.sectorName} · <span className="mono-num">{next.protocol}</span>
              <span className="caption block text-ink-faint">
                Destino · chamado novo neste setor
              </span>
            </p>,
          )}
      </ol>
    </section>
  )
}

// Como o atendimento terminou, para o rodapé da conversa só leitura.
function readOnlyNote(ticket: TicketDetail) {
  const at = ticket.closedAt ? formatDateTime(ticket.closedAt) : ''
  const by = ticket.closedBy ? ` por ${ticket.closedBy.name}` : ''
  if (ticket.closureType === 'cancelled') {
    return `Cancelado em ${at}${by}.`
  }
  if (ticket.closureType === 'transferred') {
    return `Transferido para ${ticket.next?.sectorName ?? 'outro setor'} em ${at}${by}.`
  }
  return `Encerrado em ${at}${by}.`
}

// Na conversa só de leitura, soltar um arquivo não faz nada, mas o navegador não pode abri-lo na aba.
const ignoreFileDrop = {
  onDragOver: (event: DragEvent) => {
    if (!event.dataTransfer.types.includes('Files')) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'none'
  },
  onDrop: (event: DragEvent) => {
    if (event.dataTransfer.types.includes('Files')) event.preventDefault()
  },
}

// A conversa completa, só para leitura: sem campo de mensagem, áudio, anexo nem Reenviar, com os
// avisos de sistema e de correção na ordem do tempo. A tela Chamados segue com a ConversationCard.
function ReadOnlyConversation({ ticket }: { ticket: TicketDetail }) {
  const { data: messages = [] } = useMessages(ticket.id)
  const { data: logs = [] } = useAssignments(ticket.id)
  // O botão Transcrever também aparece aqui: só cria texto e não altera a conversa (spec #569).
  const transcribe = useTranscribeMessage(ticket.id)
  const list = useRef<HTMLDivElement>(null)
  const byId = useMemo(() => new Map(messages.map((m) => [m.id, m])), [messages])
  // A mensagem cujas versões e exclusão estão à vista: a janela fica montada só aberta.
  const [changesId, setChangesId] = useState<number | null>(null)
  const changed = changesId === null ? undefined : byId.get(changesId)

  // Abre no fim: o desfecho e as correções ficam à vista.
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight })
  }, [messages.length, logs.length])

  return (
    <>
      <Card role="region" aria-label="Conversa" className="min-h-0" {...ignoreFileDrop}>
        <div ref={list} className="flex-1 overflow-y-auto px-4 py-4">
          {messages.length > 0 || logs.length > 0 ? (
            <ol className="flex flex-col gap-2">
              {timeline(messages, logs, []).map((item) => {
                if (item.kind === 'assignment') {
                  return <AssignmentEntry key={`log-${item.log.id}`} log={item.log} />
                }
                if (item.kind === 'outbox') return null
                return (
                  <MessageBubble
                    key={`message-${item.message.id}`}
                    message={item.message}
                    quoted={quotedOf(item.message, byId)}
                    canRetry={false}
                    retrying={false}
                    onRetry={() => {}}
                    onTranscribe={() => transcribe.mutate(item.message.id)}
                    transcribing={transcribe.isPending && transcribe.variables === item.message.id}
                    onShowChanges={
                      item.message.editedAt || item.message.deletion
                        ? () => setChangesId(item.message.id)
                        : undefined
                    }
                  />
                )
              })}
            </ol>
          ) : (
            <Empty>
              <EmptyMedia>
                <MessagesSquare strokeWidth={1.7} aria-hidden />
              </EmptyMedia>
              <EmptyDescription>Nenhuma mensagem.</EmptyDescription>
            </Empty>
          )}
        </div>
        <div
          role="status"
          aria-label="Só leitura"
          className="caption flex items-center gap-2 border-t border-line-soft bg-muted px-4 py-3 text-ink-soft"
        >
          <Lock strokeWidth={1.7} className="size-[15px] shrink-0" aria-hidden />
          <span>
            <span className="font-medium text-foreground">Só leitura.</span> {readOnlyNote(ticket)}
          </span>
        </div>
      </Card>
      {changed && (
        <MessageChangesDialog
          key={changed.id}
          message={changed}
          ticketId={ticket.id}
          onClose={() => setChangesId(null)}
        />
      )}
    </>
  )
}

// O registro por telefone não tem conversa: no lugar dela, o aviso e a ligação, com
// quem registrou e quando no pé. Corrigir continua no topo, como nos outros encerrados.
function PhoneConversation({ ticket }: { ticket: TicketDetail }) {
  const callTime = ticket.startedAt ? formatTime(ticket.startedAt) : null
  const endTime = ticket.endedAt ? formatTime(ticket.endedAt) : null
  const seconds =
    ticket.startedAt && ticket.endedAt
      ? (new Date(ticket.endedAt).getTime() - new Date(ticket.startedAt).getTime()) / 1000
      : null
  const registeredBy = ticket.closedBy?.name ?? ticket.assignee?.name
  return (
    <Card role="region" aria-label="Atendimento avulso" className="flex min-h-0 flex-col">
      <div className="flex min-h-0 flex-1 items-center justify-center px-6 py-10">
        <Empty>
          <EmptyMedia>
            <Phone strokeWidth={1.7} aria-hidden />
          </EmptyMedia>
          <EmptyDescription>
            <span className="body-strong block text-ink">Atendimento avulso, sem conversa</span>
            {callTime && endTime
              ? `Atendimento das ${callTime} às ${endTime}${
                  seconds !== null ? ` · ${formatAverageTime(seconds)}` : ''
                }.`
              : 'O registro fica nos Detalhes, ao lado.'}
          </EmptyDescription>
        </Empty>
      </div>
      {ticket.closedAt && (
        <div className="border-t border-line-soft px-4 py-3">
          <p className="caption text-ink-faint">
            Registrado{registeredBy ? ` por ${registeredBy}` : ''} em{' '}
            <span className="mono-num">{formatDateTime(ticket.closedAt)}</span>.
          </p>
        </div>
      )}
    </Card>
  )
}

// O mesclado num pendente não tem conversa própria: as mensagens foram para o chamado original,
// e a ficha só avisa disso e leva a ele (spec #332). O registro por telefone não tem mensagens:
// os dados do atendimento foram para o original, e o aviso aparece do mesmo jeito.
function MergedConversation({ ticket }: { ticket: TicketDetail }) {
  const mergedInto = ticket.mergedInto
  const byPhone = ticket.channel === 'phone'
  return (
    <Card role="region" aria-label="Conversa" className="flex min-h-0 flex-col">
      <div className="flex min-h-0 flex-1 items-center justify-center px-6 py-10">
        <Empty>
          <EmptyMedia>
            <Merge strokeWidth={1.7} aria-hidden />
          </EmptyMedia>
          <EmptyDescription>
            <span className="body-strong block text-ink">
              {byPhone ? 'Atendimento avulso mesclado' : 'Chamado mesclado'}
            </span>
            {byPhone
              ? 'Os dados deste atendimento foram para o chamado original.'
              : 'As mensagens deste chamado foram para o chamado original.'}
            {mergedInto && <MergedIntoLink mergedInto={mergedInto} className="mt-1 block" />}
          </EmptyDescription>
        </Empty>
      </div>
      {ticket.closedAt && (
        <div
          role="status"
          aria-label="Só leitura"
          className="caption flex items-center gap-2 border-t border-line-soft bg-muted px-4 py-3 text-ink-soft"
        >
          <Lock strokeWidth={1.7} className="size-[15px] shrink-0" aria-hidden />
          <span>
            <span className="font-medium text-foreground">Só leitura.</span> Mesclado
            {ticket.closedBy ? ` por ${ticket.closedBy.name}` : ''} em{' '}
            <span className="mono-num">{formatDateTime(ticket.closedAt)}</span>:{' '}
            {byPhone
              ? 'os dados do atendimento foram para o chamado original.'
              : 'as mensagens foram para o chamado original.'}
          </span>
        </div>
      )}
    </Card>
  )
}

export default function TicketPage() {
  const location = useLocation()
  const origin = location.state as Partial<HistoryReturnState> | null
  const back = origin?.historyReturn
    ? { to: origin.historyReturn, label: 'Voltar ao histórico', state: origin.historyBefore }
    : backToList
  const param = useParams().ticketId
  const validId = parseTicketId(param) !== null
  const ticketId = Number(param)
  const { data: user } = useCurrentUser()
  const { data: ticket, error } = useTicket(ticketId, validId)
  const [correcting, setCorrecting] = useState(false)
  const [merging, setMerging] = useState(false)
  const { data: recordedModules } = useTicketModules(ticketId, ticket?.status === 'closed')
  const [view, setView] = useTicketView(ticketId)

  // Esta tela é só de chamado encerrado: id inválido, inexistente (404) ou ainda ativo é Não
  // encontrado. O 403 e os erros de rede ou do servidor seguem com o erro de hoje. A decisão fica
  // aqui dentro, sem trocar de componente, para a tela não desmontar enquanto a consulta recarrega.
  if (!validId || isNotFound(error) || (ticket && ticket.status !== 'closed')) {
    return <NotFoundPage />
  }
  if (error) {
    return (
      <>
        <Topbar back={back} breadcrumb="Atendimentos" title="Chamado" />
        <div className="px-4 py-4 md:px-[30px] md:py-[30px]">
          <Alert variant="warning">
            <CircleAlert strokeWidth={1.7} aria-hidden />
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        </div>
      </>
    )
  }
  if (!ticket || !user) {
    return null
  }

  // Mesclar em pendente: o backend diz quem pode (encerrado ou cancelado, não transferido nem
  // mesclado) e manda as escolhas; sem pendente do contato no setor, a ação não aparece. No
  // cancelado ela aparece sem o Corrigir, que não existe para ele.
  const canMerge = ticket.canMergeIntoPending === true && (ticket.pendingTickets ?? []).length > 0
  const correctable = canCorrect(ticket, user)

  // Na ficha só existem Detalhes e Histórico (a aba Assuntos não existe aqui).
  const tab =
    new URLSearchParams(location.search).has('historico') || view.tab === 'history'
      ? 'history'
      : 'details'

  return (
    // A página tem a altura da janela e não rola: a conversa e a ficha rolam cada uma no seu painel.
    <div className="flex h-[calc(100dvh-var(--header-height)-var(--realtime-note-height,0px))] flex-col overflow-clip [&>header]:shrink-0">
      <Topbar
        back={back}
        breadcrumb={`${ticket.sector.name} · ${ticket.protocol}`}
        title={contactHeading(ticket.contact.name, ticket.organization)}
        avatar={<ContactPhotoButton contact={ticket.contact} />}
        action={
          // As ações da ficha, visíveis e sem menu ⋯: Corrigir é primária e, quando o contato tem
          // um pendente do setor, "Mesclar em pendente" vem ao lado como secundária (spec #332,
          // #343). Nada aparece em chamado transferido ou mesclado.
          (correctable || canMerge) && (
            <div className="flex items-center gap-2">
              {canMerge && (
                <Button variant="outline" onClick={() => setMerging(true)}>
                  <Merge strokeWidth={1.7} aria-hidden />
                  Mesclar em pendente
                </Button>
              )}
              {correctable && (
                <Button onClick={() => setCorrecting(true)}>
                  <PencilLine strokeWidth={1.7} aria-hidden />
                  Corrigir
                </Button>
              )}
            </div>
          )
        }
      />
      {/* Montados só abertos: começam com os dados atuais do atendimento. */}
      {correcting && recordedModules && (
        <CorrectionSheet ticket={ticket} recorded={recordedModules} onOpenChange={setCorrecting} />
      )}
      {merging && <MergeIntoPendingSheet ticket={ticket} open onOpenChange={setMerging} />}
      {/* A tela de conversas usa a largura toda (design.md). */}
      <div className="grid min-h-0 w-full flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,3fr)_minmax(0,2fr)] gap-4 px-4 py-4 md:px-[30px] md:py-[30px] lg:grid-cols-[minmax(0,1fr)_380px] lg:grid-rows-[minmax(0,1fr)]">
        {ticket.mergedInto ? (
          <MergedConversation ticket={ticket} />
        ) : ticket.channel === 'phone' ? (
          <PhoneConversation ticket={ticket} />
        ) : (
          <ReadOnlyConversation ticket={ticket} />
        )}
        <Card role="region" aria-labelledby="ticket-info-title" className="min-h-0">
          <CardHeader>
            <CardTitle id="ticket-info-title">Atendimento</CardTitle>
          </CardHeader>
          <Tabs
            value={tab}
            onValueChange={(next) => setView({ tab: String(next) })}
            className="min-h-0 flex-1 px-5 pb-5"
          >
            <TabsList>
              <TabsTrigger value="details">Detalhes</TabsTrigger>
              <TabsTrigger value="history">Histórico</TabsTrigger>
            </TabsList>
            <TabsContent value="details" className="min-h-0 overflow-y-auto">
              <DetailsTab ticket={ticket} />
            </TabsContent>
            <TabsContent value="history" className="min-h-0 overflow-y-auto">
              <HistoryTab ticket={ticket} />
            </TabsContent>
          </Tabs>
        </Card>
      </div>
    </div>
  )
}
