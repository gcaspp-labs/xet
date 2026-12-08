const prefix = 'message-draft'

function key(userId: number, ticketId: number) {
  return `${prefix}.${userId}.${ticketId}`
}

export function readDraft(userId: number, ticketId: number) {
  try {
    return localStorage.getItem(key(userId, ticketId)) ?? ''
  } catch {
    return ''
  }
}

export function saveDraft(userId: number, ticketId: number, text: string) {
  try {
    if (text) {
      localStorage.setItem(key(userId, ticketId), text)
    } else {
      localStorage.removeItem(key(userId, ticketId))
    }
  } catch {}
}

export function clearDraft(userId: number, ticketId: number) {
  saveDraft(userId, ticketId, '')
}

export function clearUserDrafts(userId: number) {
  try {
    const start = `${prefix}.${userId}.`
    for (const stored of Object.keys(localStorage)) {
      if (stored.startsWith(start)) {
        localStorage.removeItem(stored)
      }
    }
  } catch {}
}
