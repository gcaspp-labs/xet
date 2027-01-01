import {
  ArrowDown,
  Check,
  CircleAlert,
  CirclePause,
  CirclePlay,
  Contact,
  History,
  Lock,
  Merge,
  MessagesSquare,
  Mic,
  Paperclip,
  PencilLine,
  Phone,
  SendHorizontal,
  Trash2,
  X,
} from 'lucide-react'
import {
  type ChangeEvent,
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
  type TouchEvent,
  type WheelEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useLocation, useParams } from 'react-router'
import { AudioPlayer } from '@/components/AudioPlayer'
import { EmojiPicker } from '@/components/EmojiPicker'
import { DeleteMessageDialog } from '@/components/MessageActions'
import { MessageEditor } from '@/components/MessageEditor'
import { MergeIntoPendingSheet } from '@/components/MergeIntoPendingSheet'
import { MergedIntoLink } from '@/components/MergedIntoLink'
import { DraftQuote } from '@/components/MessageQuote'
import { CorrectionSheet } from '@/components/CorrectionSheet'
import { SendContactDialog } from '@/components/SendContactDialog'
import { HistorySheet, TicketHistoryList, useHistoryTarget } from '@/components/TicketHistory'
import { DetailsTab } from '@/components/TicketDetails'
import {
  AssignmentEntry,
  type BubbleActions,
  type ChatEntry,
  MessageBubble,
  type MessageEntry,
  PhotoGroupBubble,
  displayedPhotos,
  quotedOf,
  timeline,
} from '@/components/MessageThread'
import {
  ReadOnlyFooter,
  ReadOnlyTimeline,
  TicketViewerDialog,
  readOnlyNote,
} from '@/components/TicketViewer'
import { ContactPhotoButton } from '@/components/ContactPhoto'
import type { ContactCardActions } from '@/components/ContactCards'
import { ignoreFileDrop } from '@/lib/file-drop'
import type { HistoryReturnState } from '@/lib/history-return'
import { TicketSubtitle } from '@/components/TicketSubtitle'
import { Topbar } from '@/components/Topbar'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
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
  type Message,
  type TicketDetail,
  insertEmojiAtCursor,
  isHiddenByXet,
  messageChanges,
  maxFileSize,
  useAssignments,
  useContactHistory,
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
  formatTime,
  organizationLabel,
} from '@/lib/format'
import { isNotFound } from '@/lib/api'
import { canCorrect, canResumePending, conducts, worksIn } from '@/lib/permissions'
import { clearDraft, readDraft, saveDraft } from '@/lib/message-draft'
import { type Recording, useVoiceRecorder } from '@/lib/recorder'
import {
  type OutboxItem,
  clearTicketOutbox,
  deleteOutbox,
  reconcileOutbox,
  releaseConfirmed,
  retryOutbox,
  sendNow,
  useOutbox,
} from '@/lib/message-outbox'
import { outboxMessage } from '@/lib/outbox-message'
import { parseTicketId } from '@/lib/tickets'
import { cn } from '@/lib/utils'
import NotFoundPage from '@/pages/NotFoundPage'
import { PhotoGalleryProvider } from '@/pages/ticket/ImageViewer'
import { groupPhotoItems } from '@/pages/ticket/photo-groups'
import { useTicketView } from '@/pages/ticket/useTicketView'

const backToList = { to: '/atendimentos', label: 'Voltar à lista' }

const NEAR_END_PX = 48

function needsRegistration(ticket: TicketDetail) {
  return ticket.status !== 'closed' && ticket.status !== 'pending' && !ticket.contact.registered
}

type Attachments = ReturnType<typeof useAttachments>

function useAttachments(ticketId: number, enabled: boolean) {
  const recorder = useVoiceRecorder()
  const { recording, cancel, setError, stop } = recorder
  const [file, setFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [voice, setVoice] = useState<Recording | null>(null)
  const voiceRef = useRef<Recording | null>(null)
  const shownTicketId = useRef(ticketId)
  useLayoutEffect(() => {
    shownTicketId.current = ticketId
  }, [ticketId])

  const changeVoice = useCallback((recording: Recording | null) => {
    if (voiceRef.current) {
      URL.revokeObjectURL(voiceRef.current.url)
    }
    voiceRef.current = recording
    setVoice(recording)
  }, [])

  const reset = useCallback(() => {
    setFile(null)
    setFileError(null)
    setError(null)
    changeVoice(null)
  }, [changeVoice, setError])

  const attachedTicketId = useRef(ticketId)
  useLayoutEffect(() => {
    if (attachedTicketId.current === ticketId) return
    attachedTicketId.current = ticketId
    reset()
    cancel()
  }, [ticketId, cancel, reset])

  const lastEnabled = useRef(enabled)
  useLayoutEffect(() => {
    if (lastEnabled.current === enabled) return
    lastEnabled.current = enabled
    if (enabled) return
    reset()
    cancel()
  }, [enabled, cancel, reset])

  const attach = useCallback((chosen: File) => {
    if (chosen.size > maxFileSize) {
      setFileError('O arquivo passa de 16 MB. Escolha um arquivo menor.')
      return
    }
    setFileError(null)
    setFile(chosen)
  }, [])

  const clearFile = useCallback(() => setFile(null), [])

  const clearError = useCallback(() => setFileError(null), [])

  const finishRecording = useCallback(async () => {
    const at = ticketId
    const stopped = await stop()
    if (shownTicketId.current !== at) {
      if (stopped) URL.revokeObjectURL(stopped.url)
      return
    }
    if (stopped && stopped.blob.size > maxFileSize) {
      URL.revokeObjectURL(stopped.url)
      setError('O áudio passa de 16 MB. Grave um áudio mais curto.')
      return
    }
    changeVoice(stopped)
  }, [ticketId, stop, setError, changeVoice])

  return {
    file,
    fileError,
    voice,
    recorder,
    recording,
    attach,
    clearFile,
    clearError,
    changeVoice,
    finishRecording,
    accepting: !recording && voice === null,
  }
}

function Composer({
  ticketId,
  userId,
  quoted,
  onCancelQuote,
  attachments,
  editing,
  onStopEditing,
  onSent,
}: {
  ticketId: number
  userId: number
  onSent: () => void
  editing: Message | null
  onStopEditing: () => void
  attachments: Attachments
  quoted: Message | null
  onCancelQuote: () => void
}) {
  const queryClient = useQueryClient()
  const { file, fileError, voice, recorder } = attachments
  const [text, setText] = useState(() => readDraft(userId, ticketId))
  const [textTicketId, setTextTicketId] = useState(ticketId)
  const [contactOpen, setContactOpen] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const messageInput = useRef<HTMLTextAreaElement>(null)

  if (textTicketId !== ticketId) {
    setTextTicketId(ticketId)
    setText(readDraft(userId, ticketId))
  }

  useEffect(() => {
    const input = messageInput.current
    if (input && input.value) {
      input.setSelectionRange(input.value.length, input.value.length)
    }
  }, [ticketId])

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

  const chooseFile = (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = event.target.files?.[0] ?? null
    event.target.value = ''
    if (chosen) attachments.attach(chosen)
  }

  const onPaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const pasted = event.clipboardData.files[0]
    if (!pasted) return
    event.preventDefault()
    attachments.attach(pasted)
  }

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

  const submit = () => {
    const body = text.trim()
    if (!body && !file && !voice) {
      return
    }
    const quotedMessageId = quoted?.id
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
    changeText('')
    attachments.clearFile()
    attachments.changeVoice(null)
    onCancelQuote()
    onSent()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      submit()
    }
  }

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
            onClick={attachments.clearFile}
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
          <Button size="icon" aria-label="Concluir gravação" onClick={attachments.finishRecording}>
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
            onClick={() => attachments.changeVoice(null)}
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
                attachments.clearError()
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
  onResumePending: () => void
  modern?: boolean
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
  const contactCardActions = useMemo<ContactCardActions>(
    () => ({ sectorId: ticket.sector.id, userId: user.id, canStart: worksIn(ticket, user) }),
    [ticket, user],
  )
  const pendings = ticket.pendingTickets ?? []
  const showPendingNotice =
    (ticket.status === 'in_progress' || ticket.status === 'queued') && pendings.length > 0
  const canResumePendingNow = canResumePending(ticket, user)
  useEffect(() => {
    if (!canReply) {
      clearDraft(user.id, ticket.id)
      clearTicketOutbox(ticket.id)
    }
  }, [canReply, user.id, ticket.id])
  const [quoting, setQuoting] = useState<number | null>(null)
  const [quotingTicketId, setQuotingTicketId] = useState(ticket.id)
  if (quotingTicketId !== ticket.id) {
    setQuotingTicketId(ticket.id)
    setQuoting(null)
  }
  if (!canReply && quoting !== null) setQuoting(null)
  const byId = useMemo(() => new Map(messages.map((m) => [m.id, m])), [messages])
  useEffect(() => {
    reconcileOutbox(user.id, ticket.id, messages)
  }, [messages, user.id, ticket.id])
  useEffect(() => {
    return () => releaseConfirmed(user.id, ticket.id)
  }, [user.id, ticket.id])
  const shownMessages = useMemo(() => {
    const confirmed = new Set(
      outbox.filter((item) => item.serverId !== undefined).map((item) => item.serverId!),
    )
    const requestIds = new Set(outbox.map((item) => item.requestId))
    return messages.filter(
      (message) =>
        !confirmed.has(message.id) &&
        !(message.clientRequestId && requestIds.has(message.clientRequestId)),
    )
  }, [messages, outbox])
  const entries = useMemo<ChatEntry[]>(
    () =>
      timeline(shownMessages, logs, outbox).map((item) => {
        if (item.kind === 'assignment') return { kind: 'assignment' as const, log: item.log }
        if (item.kind === 'outbox') {
          const local = item.item
          const server = local.serverId !== undefined ? byId.get(local.serverId) : undefined
          const message = server ?? outboxMessage(local, ticket.id, user, byId)
          return {
            kind: 'message' as const,
            key: `outbox-${local.requestId}`,
            message,
            localSrc: local.url,
            local: true,
            outbox: local,
            server,
          }
        }
        return {
          kind: 'message' as const,
          key: `message-${item.message.id}`,
          message: item.message,
          server: item.message,
        }
      }),
    [shownMessages, logs, outbox, byId, ticket.id, user],
  )
  const [localDeleting, setLocalDeleting] = useState<OutboxItem | null>(null)
  const [localDeletingTicketId, setLocalDeletingTicketId] = useState(ticket.id)
  if (localDeletingTicketId !== ticket.id) {
    setLocalDeletingTicketId(ticket.id)
    setLocalDeleting(null)
  }
  const quotedDraft = canReply && quoting !== null ? (byId.get(quoting) ?? null) : null
  if (quotedDraft && isHiddenByXet(quotedDraft)) setQuoting(null)
  const [editingId, setEditingId] = useState<number | null>(null)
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

  const attachments = useAttachments(ticket.id, canReply)
  const { recording, finishRecording } = attachments
  const beginEdit = useCallback(
    (messageId: number) => {
      if (recording) void finishRecording()
      setEditingId(messageId)
    },
    [recording, finishRecording],
  )
  const actionsOf = (entry: MessageEntry): BubbleActions => {
    const { message, local, outbox: localItem, server } = entry
    const isServer = !local || Boolean(server)

    const onRetry = () => {
      if (!localItem) return retry.mutate(message.id)
      if (localItem.serverId !== undefined) return retry.mutate(localItem.serverId)
      return retryOutbox(user.id, ticket.id, localItem.requestId, queryClient)
    }
    const onReact =
      isServer && canReply
        ? (emoji: string) => react.mutate({ messageId: message.id, emoji, actor: user })
        : undefined
    const onReply = isServer && canReply ? () => setQuoting(message.id) : undefined

    let onEdit: BubbleActions['onEdit']
    let onDelete: BubbleActions['onDelete']
    if (localItem && !server) {
      onEdit = localItem.status === 'confirmed' ? undefined : () => {}
      if (localItem.status === 'failed') onDelete = () => setLocalDeleting(localItem)
      else if (localItem.status === 'sending') onDelete = () => {}
      else onDelete = undefined
    } else {
      onEdit = canReply ? () => beginEdit(message.id) : undefined
      onDelete = canReply ? () => setDeletingId(message.id) : undefined
    }

    const onTranscribe = localItem && !server ? undefined : () => transcribe.mutate(message.id)
    const transcribeId = localItem ? server?.id : message.id
    const transcribing =
      transcribeId !== undefined && transcribe.isPending && transcribe.variables === transcribeId

    return {
      canRetry: canReply,
      retrying: retry.isPending,
      onRetry,
      onReact,
      onReply,
      onEdit,
      onDelete,
      onTranscribe,
      transcribing,
      hideDeleted: true,
      contactCardActions,
    }
  }
  const photos = useMemo(() => displayedPhotos(entries, true), [entries])
  const rows = useMemo(
    () =>
      groupPhotoItems<ChatEntry, MessageEntry>(
        entries,
        (entry) => entry.message,
        (entry): entry is MessageEntry => entry.kind === 'message',
        true,
      ),
    [entries],
  )

  const depth = useRef(0)
  const [dragging, setDragging] = useState(false)
  const hasFiles = (event: DragEvent) => event.dataTransfer.types.includes('Files')
  const accepting = () => canReply && editing === null && attachments.accepting
  const dropProps = {
    onDragEnter: (event: DragEvent) => {
      if (!hasFiles(event) || !accepting()) return
      event.preventDefault()
      depth.current += 1
      setDragging(true)
    },
    onDragOver: (event: DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault()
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
      const dropped = event.dataTransfer.files[0]
      if (dropped && accepting()) attachments.attach(dropped)
    },
  }

  const [following, setFollowing] = useState(true)
  const [missed, setMissed] = useState(0)
  const followingRef = useRef(true)
  const follow = (value: boolean) => {
    followingRef.current = value
    setFollowing(value)
  }
  const seen = useRef<{ ticket: number; newest: number | null }>({
    ticket: ticket.id,
    newest: null,
  })
  const settling = useRef(false)
  const settleTimer = useRef<number | null>(null)
  const lastTop = useRef(0)
  const scrollHeight = useRef(0)
  const manualUp = useRef(false)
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
      stopSettling()
      follow(false)
      return
    }
    if (end) stopSettling()
    if (end || settling.current) {
      follow(true)
      setMissed(0)
    } else if (manualUp.current || !heightChanged) {
      follow(false)
    }
  }
  useEffect(() => {
    const element = list.current
    const newest = messages.reduce((max, message) => Math.max(max, message.id), 0)
    if (seen.current.ticket !== ticket.id) {
      seen.current = { ticket: ticket.id, newest: null }
      follow(true)
      setMissed(0)
    }
    const before = seen.current.newest
    if (before === null) {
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
  useEffect(() => {
    if (following && !settling.current) list.current?.scrollTo({ top: list.current.scrollHeight })
  }, [logs.length, following])
  useEffect(() => {
    const element = list.current
    const content = element?.firstElementChild
    if (!element || !content) return
    const observer = new ResizeObserver(() => {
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
    <PhotoGalleryProvider photos={photos}>
      <Card
        role="region"
        aria-label="Conversa"
        className={cn(
          'relative h-[70dvh] lg:h-[calc(100dvh-150px-var(--header-height))]',
          className,
        )}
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
            {rows.length > 0 ? (
              <ol className="flex flex-col gap-2">
                {rows.map((row) => {
                  if (row.kind === 'group') {
                    return (
                      <PhotoGroupBubble
                        key={`group-${row.items[0].key}`}
                        entries={row.items}
                        side={row.side}
                        actionsOf={actionsOf}
                        quotedOf={(message) => quotedOf(message, byId)}
                      />
                    )
                  }
                  const item = row.item
                  if (item.kind === 'assignment') {
                    return (
                      <AssignmentEntry key={`log-${item.log.id}`} log={item.log} modern={modern} />
                    )
                  }
                  const actions = actionsOf(item)
                  return (
                    <MessageBubble
                      key={item.key}
                      message={item.message}
                      photoKey={item.key}
                      quoted={quotedOf(item.message, byId)}
                      modern={modern}
                      canRetry={actions.canRetry}
                      retrying={actions.retrying}
                      onRetry={actions.onRetry}
                      onReact={actions.onReact}
                      onReply={actions.onReply}
                      onEdit={actions.onEdit}
                      onDelete={actions.onDelete}
                      onTranscribe={actions.onTranscribe}
                      transcribing={actions.transcribing}
                      localSrc={item.localSrc}
                      local={item.local}
                      hideDeleted
                      contactCardActions={contactCardActions}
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
                    className="mono-num absolute -top-1.5 -right-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-card bg-primary px-1 text-2xs leading-none font-medium text-primary-foreground"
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
            message={outboxMessage(localDeleting, ticket.id, user, byId)}
            ticketId={ticket.id}
            onClose={() => setLocalDeleting(null)}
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
            attachments={attachments}
            quoted={quotedDraft && !isHiddenByXet(quotedDraft) ? quotedDraft : null}
            onCancelQuote={() => setQuoting(null)}
            editing={editing}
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
    </PhotoGalleryProvider>
  )
}

function HistoryTab({ ticket }: { ticket: TicketDetail }) {
  const contact = useContactHistory(ticket.contact.id)
  const organization = useOrganizationHistory(ticket.organization?.id)
  const contactResolved = useContactHistory(ticket.contact.id, undefined, {
    resolved: true,
    exclude: ticket.id,
  })
  const organizationResolved = useOrganizationHistory(ticket.organization?.id, undefined, {
    resolved: true,
    exclude: ticket.id,
  })
  const history = useHistoryTarget()
  const [viewing, setViewing] = useState<{ ticketId: number; trigger: HTMLElement } | null>(null)
  const openViewer = (entry: { id: number }, trigger: HTMLElement) =>
    setViewing({ ticketId: entry.id, trigger })
  return (
    <div className="flex flex-col gap-4">
      <section>
        <h3 className="overline text-ink-soft">Do contato</h3>
        <TicketHistoryList
          label="Chamados do contato"
          entries={contactResolved.data?.items.slice(0, 5)}
          onView={openViewer}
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
            entries={organizationResolved.data?.items.slice(0, 5)}
            onView={openViewer}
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
      <TicketViewerDialog
        ticketId={viewing?.ticketId ?? null}
        trigger={viewing?.trigger ?? null}
        onClose={() => setViewing(null)}
      />
    </div>
  )
}

function ReadOnlyConversation({ ticket }: { ticket: TicketDetail }) {
  return (
    <Card role="region" aria-label="Conversa" className="min-h-0">
      <ReadOnlyTimeline
        ticket={ticket}
        listClassName="flex-1 overflow-y-auto px-4 py-4"
        scrollToBottom
      />
      <ReadOnlyFooter>{readOnlyNote(ticket)}</ReadOnlyFooter>
    </Card>
  )
}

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
        <ReadOnlyFooter>
          Mesclado
          {ticket.closedBy ? ` por ${ticket.closedBy.name}` : ''} em{' '}
          <span className="mono-num">{formatDateTime(ticket.closedAt)}</span>:{' '}
          {byPhone
            ? 'os dados do atendimento foram para o chamado original.'
            : 'as mensagens foram para o chamado original.'}
        </ReadOnlyFooter>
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

  if (!validId || isNotFound(error) || (ticket && ticket.status !== 'closed')) {
    return <NotFoundPage />
  }
  if (error) {
    return (
      <>
        <Topbar back={back} title="Chamado" />
        <div className="px-4 pb-4 md:px-[30px] md:pb-[30px]">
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

  const canMerge = ticket.canMergeIntoPending === true && (ticket.pendingTickets ?? []).length > 0
  const correctable = canCorrect(ticket, user)

  const tab =
    new URLSearchParams(location.search).has('historico') || view.tab === 'history'
      ? 'history'
      : 'details'

  return (
    <div
      className="flex h-[calc(100dvh-var(--header-height)-var(--realtime-note-height,0px))] flex-col overflow-clip [&>header]:shrink-0"
      {...ignoreFileDrop}
    >
      <Topbar
        back={back}
        title={contactHeading(ticket.contact.name, ticket.organization)}
        avatar={<ContactPhotoButton contact={ticket.contact} />}
        subtitle={
          <TicketSubtitle
            phone={ticket.contact.phone}
            sector={ticket.sector.name}
            protocol={ticket.protocol}
          />
        }
        action={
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

      {correcting && recordedModules && (
        <CorrectionSheet ticket={ticket} recorded={recordedModules} onOpenChange={setCorrecting} />
      )}
      {merging && <MergeIntoPendingSheet ticket={ticket} open onOpenChange={setMerging} />}

      <div className="grid min-h-0 w-full flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,3fr)_minmax(0,2fr)] gap-4 px-4 pb-4 md:px-[30px] md:pb-[30px] lg:grid-cols-[minmax(0,1fr)_380px] lg:grid-rows-[minmax(0,1fr)]">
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
