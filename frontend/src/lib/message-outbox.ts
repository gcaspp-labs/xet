import { useSyncExternalStore } from 'react'
import type { QueryClient } from '@tanstack/react-query'
import { messagesKey, newRequestId, sendMessage, type MessageStatus } from '@/lib/conversation'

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
  sequence: number
  status: 'sending' | 'failed' | 'confirmed'
  serverId?: number
  serverStatus?: MessageStatus
  failureReason: string | null
  cancelled?: boolean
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
  } catch {}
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

// O item confirmado continua sendo o balão do chamado: o mesmo nó do DOM segue na
// conversa, com o status do servidor copiado a cada atualização, sem remontar nem
// recarregar a mídia. Ele só é liberado ao sair do chamado (`releaseConfirmed`).
export function syncConfirmed(
  userId: number,
  ticketId: number,
  messages: { id: number; status: MessageStatus | null; failureReason: string | null }[],
) {
  const key = keyOf(userId, ticketId)
  const list = items.get(key)
  if (!list) return
  const byId = new Map(messages.map((message) => [message.id, message]))
  let changed = false
  for (const item of list) {
    if (item.status !== 'confirmed' || item.serverId === undefined) continue
    const server = byId.get(item.serverId)
    if (!server) continue
    const status = server.status ?? 'pending'
    if (item.serverStatus !== status) {
      item.serverStatus = status
      changed = true
    }
    if (item.failureReason !== server.failureReason) {
      item.failureReason = server.failureReason
      changed = true
    }
  }
  if (changed) notify()
}

export function releaseConfirmed(userId: number, ticketId: number) {
  const key = keyOf(userId, ticketId)
  const list = items.get(key)
  if (!list) return
  const kept = list.filter((item) => item.status !== 'confirmed')
  if (kept.length === list.length) return
  for (const item of list) {
    if (item.status === 'confirmed') release(item)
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

async function deliver(item: OutboxItem, queryClient: QueryClient) {
  if (item.cancelled) return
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
    persist(item.userId, item.ticketId)
    notify()
    void deleteMedia(item)
    void queryClient.invalidateQueries({ queryKey: messagesKey(item.ticketId) })
  } catch (error) {
    fail(item, error instanceof Error ? error.message : 'Não foi possível enviar agora.')
  }
}

function enqueueDelivery(item: OutboxItem, queryClient: QueryClient) {
  const key = keyOf(item.userId, item.ticketId)
  const previous = queues.get(key) ?? Promise.resolve()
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
  if (item.kind !== 'text') void saveMedia(item)
  const key = keyOf(userId, ticketId)
  load(userId, ticketId)
  items.set(key, [...(items.get(key) ?? []), item])
  persist(userId, ticketId)
  notify()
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

export function deleteOutbox(userId: number, ticketId: number, requestId: string) {
  remove(userId, ticketId, requestId)
}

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

function discard(userId: number, ticketId: number) {
  const key = keyOf(userId, ticketId)
  for (const item of items.get(key) ?? []) {
    item.cancelled = true
    release(item)
  }
  items.delete(key)
  loaded.delete(key)
}

function dropStored(match: (userId: number, ticketId: number) => boolean) {
  const doomed: string[] = []
  try {
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index)
      if (!key?.startsWith(`${prefix}.`)) continue
      const [userId, ticketId] = key
        .slice(prefix.length + 1)
        .split('.')
        .map(Number)
      if (match(userId, ticketId)) doomed.push(key)
    }
    for (const key of doomed) localStorage.removeItem(key)
  } catch {}
}

async function dropMedia(match: (userId: number, ticketId: number) => boolean) {
  const db = await openDb()
  if (!db) return
  try {
    const keys = await new Promise<IDBValidKey[]>((resolve) => {
      try {
        const request = db.transaction(storeName, 'readonly').objectStore(storeName).getAllKeys()
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => resolve([])
      } catch {
        resolve([])
      }
    })
    const doomed = keys.filter((key) => {
      const [userId, ticketId] = String(key).split('.').map(Number)
      return match(userId, ticketId)
    })
    if (!doomed.length) return
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readwrite')
        for (const key of doomed) tx.objectStore(storeName).delete(key)
        tx.oncomplete = () => resolve()
        tx.onerror = () => resolve()
        tx.onabort = () => resolve()
      } catch {
        resolve()
      }
    })
  } finally {
    db.close()
  }
}

function clearWhere(match: (userId: number, ticketId: number) => boolean) {
  for (const key of [...items.keys()]) {
    const [userId, ticketId] = key.split('.').map(Number)
    if (match(userId, ticketId)) discard(userId, ticketId)
  }
  dropStored(match)
  void dropMedia(match)
  notify()
}

export function clearTicketOutbox(ticketId: number) {
  clearWhere((_userId, storedTicketId) => storedTicketId === ticketId)
}

export function clearUserOutbox(userId: number) {
  clearWhere((storedUserId) => storedUserId === userId)
}
