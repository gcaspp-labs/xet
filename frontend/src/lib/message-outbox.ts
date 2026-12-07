import { useSyncExternalStore } from 'react'
import type { QueryClient } from '@tanstack/react-query'
import { messagesKey, newRequestId, sendMessage, type MessageStatus } from '@/lib/conversation'

// Caixa de saída da conversa: tudo o que o responsável enviou e ainda não foi confirmado pelo
// servidor. O balão aparece na hora, o texto e a citação ficam no localStorage e o arquivo ou o
// áudio no IndexedDB, por usuário e por chamado. Só sai do registro quando o envio dá certo ou
// quando a pessoa exclui para mim; ao reabrir, um envio que ficou "Enviando" volta como falha.
export type OutboxItem = {
  requestId: string
  userId: number
  ticketId: number
  body: string
  quotedMessageId?: number
  kind: 'text' | 'file' | 'voice'
  fileName?: string
  mimeType?: string
  sizeBytes?: number
  durationSeconds?: number
  createdAt: string
  // Ordem de criação, para os envios do mesmo instante aparecerem na ordem da fila.
  sequence: number
  status: 'sending' | 'failed' | 'confirmed'
  // Resultado do POST: liga o balão local à mensagem que o servidor gravou.
  serverId?: number
  serverStatus?: MessageStatus
  failureReason: string | null
  // Só enquanto a página está aberta: o conteúdo binário e o endereço temporário para mostrá-lo.
  blob?: Blob
  url?: string
}

type StoredItem = Omit<OutboxItem, 'blob' | 'url' | 'status' | 'serverId' | 'serverStatus'> & {
  status: 'sending' | 'failed'
}

export type NewOutboxMessage = {
  ticketId: number
  userId: number
  body: string
  file: File | null
  voice?: Blob
  voiceSeconds?: number
  quotedMessageId?: number
  queryClient: QueryClient
}

const prefix = 'message-outbox'
const interrupted = 'O envio foi interrompido. Reenvie a mensagem.'

const keyOf = (userId: number, ticketId: number) => `${userId}.${ticketId}`
const storageKey = (userId: number, ticketId: number) => `${prefix}.${keyOf(userId, ticketId)}`

const items = new Map<string, OutboxItem[]>()
// O snapshot que a tela lê entre dois avisos: uma cópia por chave, para o React ver a lista mudar
// quando um envio muda de estado (o mesmo array mutado não re-renderiza).
const snapshots = new Map<string, OutboxItem[]>()
const listeners = new Set<() => void>()
const queues = new Map<string, Promise<void>>()
let loaded = new Set<string>()
let sequence = 0

function notify() {
  snapshots.clear()
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function nextSequence() {
  sequence += 1
  return sequence
}

function persist(userId: number, ticketId: number) {
  const list = items.get(keyOf(userId, ticketId)) ?? []
  // Envio confirmado já está no servidor e não volta depois de recarregar.
  const stored: StoredItem[] = list
    .filter((item) => item.status !== 'confirmed')
    .map((item) => ({
      requestId: item.requestId,
      userId: item.userId,
      ticketId: item.ticketId,
      body: item.body,
      quotedMessageId: item.quotedMessageId,
      kind: item.kind,
      fileName: item.fileName,
      mimeType: item.mimeType,
      sizeBytes: item.sizeBytes,
      durationSeconds: item.durationSeconds,
      createdAt: item.createdAt,
      sequence: item.sequence,
      status: item.status as 'sending' | 'failed',
      failureReason: item.failureReason,
    }))
  try {
    if (stored.length) {
      localStorage.setItem(storageKey(userId, ticketId), JSON.stringify(stored))
    } else {
      localStorage.removeItem(storageKey(userId, ticketId))
    }
  } catch {
    // Sem armazenamento, o balão vale só enquanto a tela estiver aberta.
  }
}

function readStored(userId: number, ticketId: number): OutboxItem[] {
  try {
    const raw = localStorage.getItem(storageKey(userId, ticketId))
    if (!raw) return []
    const parsed = JSON.parse(raw) as StoredItem[]
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item) => item && typeof item.requestId === 'string')
      .map((item) => ({
        ...item,
        // Um envio que ficou "Enviando" quando a página saiu não está mais acontecendo.
        status: item.status === 'sending' ? 'failed' : item.status,
        failureReason: item.status === 'sending' ? interrupted : item.failureReason,
      }))
  } catch {
    return []
  }
}

function load(userId: number, ticketId: number) {
  const key = keyOf(userId, ticketId)
  if (loaded.has(key)) return
  loaded.add(key)
  const stored = readStored(userId, ticketId)
  if (stored.length === 0) return
  items.set(key, stored)
  sequence = Math.max(sequence, ...stored.map((item) => item.sequence ?? 0))
  for (const item of stored) {
    if (item.kind !== 'text') void hydrateMedia(item)
  }
  persist(userId, ticketId)
}

export function outboxItems(userId: number, ticketId: number): OutboxItem[] {
  load(userId, ticketId)
  const key = keyOf(userId, ticketId)
  const cached = snapshots.get(key)
  if (cached) return cached
  const list = [...(items.get(key) ?? [])]
  snapshots.set(key, list)
  return list
}

export function useOutbox(userId: number, ticketId: number): OutboxItem[] {
  return useSyncExternalStore(subscribe, () => outboxItems(userId, ticketId))
}

// A mensagem do servidor que é o eco de um balão local: enquanto o POST não confirma, a mensagem
// que o backend gravou já pode ter chegado pela atualização da conversa. Esconder esse eco evita o
// balão duplicado; depois da confirmação é o `serverId` que faz a ligação.
const nickname = /^\*[^*\n]+:\*(?:\n|$)/

function withoutNickname(body: string | null) {
  return (body ?? '').replace(nickname, '')
}

function matches(
  item: OutboxItem,
  message: {
    type: string
    body: string | null
    media: { fileName: string | null } | null
  },
) {
  if (item.kind === 'voice') return message.type === 'audio'
  if (item.kind === 'file') {
    return message.media?.fileName === item.fileName && withoutNickname(message.body) === item.body
  }
  return message.type === 'text' && withoutNickname(message.body) === item.body
}

export function isLocalEcho(
  message: {
    id: number
    direction: string
    origin: string
    status: MessageStatus | null
    type: string
    body: string | null
    media: { fileName: string | null } | null
  },
  userId: number,
  ticketId: number,
  claimed: Set<string>,
) {
  const list = outboxItems(userId, ticketId)
  for (const item of list) {
    if (item.serverId === message.id) return true
  }
  if (
    message.direction !== 'outbound' ||
    message.origin !== 'agent' ||
    message.status !== 'pending'
  ) {
    return false
  }
  for (const item of list) {
    if (item.status !== 'sending' || claimed.has(item.requestId)) continue
    if (matches(item, message)) {
      claimed.add(item.requestId)
      return true
    }
  }
  return false
}

// Tira da tela os balões confirmados que a conversa já carregou do servidor.
export function pruneConfirmed(userId: number, ticketId: number, serverIds: Set<number>) {
  const key = keyOf(userId, ticketId)
  const list = items.get(key)
  if (!list) return
  const kept = list.filter((item) => !(item.serverId !== undefined && serverIds.has(item.serverId)))
  if (kept.length === list.length) return
  for (const item of list) {
    if (item.serverId !== undefined && serverIds.has(item.serverId)) release(item)
  }
  items.set(key, kept)
  notify()
}

function release(item: OutboxItem) {
  if (item.url) URL.revokeObjectURL(item.url)
  item.url = undefined
  item.blob = undefined
  void deleteMedia(item)
}

function remove(userId: number, ticketId: number, requestId: string) {
  const key = keyOf(userId, ticketId)
  const list = items.get(key) ?? []
  const item = list.find((entry) => entry.requestId === requestId)
  if (item) release(item)
  items.set(
    key,
    list.filter((entry) => entry.requestId !== requestId),
  )
  persist(userId, ticketId)
  notify()
}

function fail(item: OutboxItem, reason: string) {
  item.status = 'failed'
  item.failureReason = reason
  persist(item.userId, item.ticketId)
  notify()
}

function chainKey(userId: number, ticketId: number) {
  return keyOf(userId, ticketId)
}

async function deliver(item: OutboxItem, queryClient: QueryClient) {
  // O binário sai do IndexedDB (ou é guardado nele) antes de o POST sair; o conteúdo não pode
  // depender de a página continuar aberta.
  if (item.kind !== 'text' && !item.blob) {
    const stored = await getMedia(item)
    if (stored) {
      item.blob = stored
      item.url = URL.createObjectURL(stored)
      notify()
    }
  }
  if (item.kind !== 'text' && item.blob) await saveMedia(item)
  const file =
    item.kind === 'file' && item.blob
      ? new File([item.blob], item.fileName ?? 'arquivo', { type: item.mimeType ?? '' })
      : null
  const voice = item.kind === 'voice' ? item.blob : undefined
  if ((item.kind === 'file' || item.kind === 'voice') && !item.blob) {
    fail(item, 'O arquivo guardado não está mais disponível. Exclua para mim e envie de novo.')
    return
  }
  try {
    const sent = await sendMessage({
      ticketId: item.ticketId,
      userId: item.userId,
      requestId: item.requestId,
      body: item.body,
      file,
      voice,
      quotedMessageId: item.quotedMessageId,
    })
    item.status = 'confirmed'
    item.serverId = sent.id
    item.serverStatus = sent.status
    item.failureReason = sent.failureReason
    // Confirmado não volta depois de recarregar; fica só na tela até a conversa carregar o servidor.
    persist(item.userId, item.ticketId)
    notify()
    if (sent.status !== 'failed') {
      // O conteúdo binário já está no servidor depois da confirmação.
      void deleteMedia(item)
    }
    void queryClient.invalidateQueries({ queryKey: messagesKey(item.ticketId) })
  } catch (error) {
    fail(item, error instanceof Error ? error.message : 'Não foi possível enviar agora.')
  }
}

function enqueueDelivery(item: OutboxItem, queryClient: QueryClient) {
  const key = chainKey(item.userId, item.ticketId)
  const previous = queues.get(key) ?? Promise.resolve()
  // Os envios do mesmo chamado saem um de cada vez, na ordem em que foram pedidos.
  const next = previous.catch(() => undefined).then(() => deliver(item, queryClient))
  queues.set(key, next)
  void next.finally(() => {
    if (queues.get(key) === next) queues.delete(key)
  })
}

export function sendNow(input: NewOutboxMessage): OutboxItem {
  const { ticketId, userId, body, file, voice, voiceSeconds, quotedMessageId, queryClient } = input
  const requestId = newRequestId()
  const item: OutboxItem = {
    requestId,
    userId,
    ticketId,
    body,
    quotedMessageId,
    kind: voice ? 'voice' : file ? 'file' : 'text',
    fileName: file?.name,
    mimeType: voice?.type || file?.type || undefined,
    sizeBytes: voice?.size ?? file?.size,
    durationSeconds: voice ? voiceSeconds : undefined,
    createdAt: new Date().toISOString(),
    sequence: nextSequence(),
    status: 'sending',
    failureReason: null,
    blob: voice ?? file ?? undefined,
  }
  if (item.blob) item.url = URL.createObjectURL(item.blob)
  const key = keyOf(userId, ticketId)
  load(userId, ticketId)
  items.set(key, [...(items.get(key) ?? []), item])
  persist(userId, ticketId)
  notify()
  // Entra na fila deste chamado na hora: o arquivo é guardado e enviado dentro da vez dele, para
  // um anexo lento não deixar a mensagem seguinte passar na frente.
  enqueueDelivery(item, queryClient)
  return item
}

export function retryOutbox(
  userId: number,
  ticketId: number,
  requestId: string,
  queryClient: QueryClient,
) {
  const item = outboxItems(userId, ticketId).find((entry) => entry.requestId === requestId)
  if (!item || item.status !== 'failed') return
  item.status = 'sending'
  item.failureReason = null
  persist(userId, ticketId)
  notify()
  enqueueDelivery(item, queryClient)
}

// "Excluir para mim" do balão local: a mensagem nunca chegou ao servidor, então só o registro
// guardado neste navegador sai, sem chamar a API.
export function deleteOutbox(userId: number, ticketId: number, requestId: string) {
  remove(userId, ticketId, requestId)
}

// IndexedDB para o arquivo e o áudio: blob não cabe no localStorage. Sem IndexedDB (bloqueado),
// nada quebra; o balão vale só enquanto a tela estiver aberta.
const dbName = 'xet-outbox'
const storeName = 'media'

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null)
      const request = indexedDB.open(dbName, 1)
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(storeName)) {
          request.result.createObjectStore(storeName)
        }
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

const mediaKey = (item: OutboxItem) => `${item.userId}.${item.ticketId}.${item.requestId}`

async function saveMedia(item: OutboxItem) {
  if (!item.blob) return
  const db = await openDb()
  if (!db) return
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite')
      tx.objectStore(storeName).put(item.blob, mediaKey(item))
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
      tx.onabort = () => resolve()
    } catch {
      resolve()
    }
  })
  db.close()
}

async function getMedia(item: OutboxItem): Promise<Blob | undefined> {
  const db = await openDb()
  if (!db) return undefined
  const blob = await new Promise<Blob | undefined>((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly')
      const request = tx.objectStore(storeName).get(mediaKey(item))
      request.onsuccess = () => resolve(request.result instanceof Blob ? request.result : undefined)
      request.onerror = () => resolve(undefined)
    } catch {
      resolve(undefined)
    }
  })
  db.close()
  return blob
}

async function deleteMedia(item: OutboxItem) {
  if (item.kind === 'text') return
  const db = await openDb()
  if (!db) return
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite')
      tx.objectStore(storeName).delete(mediaKey(item))
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
      tx.onabort = () => resolve()
    } catch {
      resolve()
    }
  })
  db.close()
}

async function hydrateMedia(item: OutboxItem) {
  const blob = await getMedia(item)
  if (!blob) return
  item.blob = blob
  item.url = URL.createObjectURL(blob)
  notify()
}

// Ao abrir a página, todo "Enviando" guardado vira falha com "Reenviar": o envio antigo não está
// mais acontecendo, e o mesmo requestId devolve a mensagem já gravada se ela tiver chegado.
function recoverInterrupted() {
  let keys: string[] = []
  try {
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index)
      if (key?.startsWith(`${prefix}.`)) keys.push(key)
    }
  } catch {
    return
  }
  for (const key of keys) {
    const [userIdText, ticketIdText] = key.slice(prefix.length + 1).split('.')
    const userId = Number(userIdText)
    const ticketId = Number(ticketIdText)
    if (!Number.isFinite(userId) || !Number.isFinite(ticketId)) continue
    const stored = readStored(userId, ticketId)
    if (!stored.length) continue
    items.set(keyOf(userId, ticketId), stored)
    loaded.add(keyOf(userId, ticketId))
    sequence = Math.max(sequence, ...stored.map((item) => item.sequence ?? 0))
    persist(userId, ticketId)
    for (const item of stored) {
      if (item.kind !== 'text') void hydrateMedia(item)
    }
  }
}

recoverInterrupted()
