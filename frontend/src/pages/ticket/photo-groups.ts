import { isHiddenByXet, senderPrefix, type Message } from '@/lib/conversation'

export const GROUP_MAX_GAP_MS = 60_000

export function messageCaption(message: Message): string | null {
  let body = message.body ?? ''
  if (message.direction === 'outbound' && message.origin === 'agent') {
    body = body.replace(senderPrefix, '')
  }
  return body.trim() === '' ? null : body
}

export function isPhotoMessage(message: Message): boolean {
  return message.type === 'image' && message.media !== null
}

export function isGroupablePhoto(message: Message, hideDeleted: boolean): boolean {
  if (!isPhotoMessage(message)) return false
  if (hideDeleted && isHiddenByXet(message)) return false
  if (message.editedAt !== null || message.deletion !== null) return false
  if (message.direction === 'outbound' && message.status !== null) {
    if (message.status === 'pending' || message.status === 'failed') return false
  }
  return messageCaption(message) === null
}

export type GroupedRow<T, M extends T = T> =
  { kind: 'single'; item: T } | { kind: 'group'; items: M[]; side: Message['direction'] }

export function groupPhotoItems<T, M extends T>(
  items: T[],
  messageOf: (item: M) => Message,
  isMessage: (item: T) => item is M,
  hideDeleted: boolean,
): GroupedRow<T, M>[] {
  const rows: GroupedRow<T, M>[] = []
  let run: M[] = []
  let runSide: Message['direction'] | null = null
  let runLast: Message | null = null

  const flush = () => {
    if (run.length >= 2 && runSide !== null) {
      rows.push({ kind: 'group', items: run, side: runSide })
    } else {
      for (const item of run) rows.push({ kind: 'single', item })
    }
    run = []
    runSide = null
    runLast = null
  }

  for (const item of items) {
    if (isMessage(item) && isGroupablePhoto(messageOf(item), hideDeleted)) {
      const message = messageOf(item)
      const at = Date.parse(message.sentAt)
      const previous = runLast ? Date.parse(runLast.sentAt) : null
      const continues =
        previous !== null &&
        runSide === message.direction &&
        at >= previous &&
        at - previous <= GROUP_MAX_GAP_MS
      if (!continues) flush()
      run.push(item)
      runSide = message.direction
      runLast = message
    } else {
      flush()
      rows.push({ kind: 'single', item })
    }
  }
  flush()
  return rows
}
