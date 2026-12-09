import { useSyncExternalStore } from 'react'

const browserKey = 'alerts.browser'
const soundKey = 'alerts.sound'
const claimsKey = 'alerts.claims'
const visibleTabKey = 'alerts.visible-tab'

const claimDuration = 10_000
const hiddenTabDelay = 500
const soundMaxWait = 1_000

export type NotificationBlock = 'unsupported' | 'insecure' | 'denied'

const listeners = new Set<() => void>()

function readFlag(key: string) {
  try {
    return localStorage.getItem(key) === 'on'
  } catch {
    return false
  }
}

let browserWanted = readFlag(browserKey)
let soundWanted = readFlag(soundKey)

function emit() {
  listeners.forEach((listener) => listener())
}

function writeFlag(key: string, on: boolean) {
  try {
    if (on) {
      localStorage.setItem(key, 'on')
    } else {
      localStorage.removeItem(key)
    }
  } catch {}
}

function permission(): NotificationPermission | 'unsupported' {
  return 'Notification' in window ? Notification.permission : 'unsupported'
}

function notificationBlock(): NotificationBlock | undefined {
  const state = permission()
  if (state === 'unsupported') {
    return 'unsupported'
  }
  if (!window.isSecureContext) {
    return 'insecure'
  }
  return state === 'denied' ? 'denied' : undefined
}

function browserEnabled() {
  return browserWanted && permission() === 'granted' && window.isSecureContext
}

async function setBrowserAlerts(on: boolean) {
  if (on && permission() === 'default' && window.isSecureContext) {
    await Notification.requestPermission()
  }
  browserWanted = on && permission() === 'granted'
  writeFlag(browserKey, browserWanted)
  emit()
}

function setSoundAlerts(on: boolean) {
  soundWanted = on
  writeFlag(soundKey, on)
  emit()
}

window.addEventListener('storage', (event) => {
  if (event.key === browserKey || event.key === soundKey || event.key === null) {
    browserWanted = readFlag(browserKey)
    soundWanted = readFlag(soundKey)
    emit()
  }
})

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useAlertSettings() {
  const browser = useSyncExternalStore(subscribe, browserEnabled)
  const sound = useSyncExternalStore(subscribe, () => soundWanted)
  const block = useSyncExternalStore(subscribe, notificationBlock)
  return { browser, sound, block, setBrowserAlerts, setSoundAlerts }
}

const queueClaimKey = (ticketId: number) => `${claimsKey}.${ticketId}`

export const readStamp = (readAt: string | null) => (readAt ? Date.parse(readAt) : 0)

export type Unread = { count: number; readAt: number }

const messageKey = (ticketId: number, unread: Unread) =>
  `${ticketId}.${unread.readAt}.${unread.count}`

const messageClaimKey = (ticketId: number, unread: Unread) =>
  `${claimsKey}.message.${messageKey(ticketId, unread)}`

function reserve(key: string) {
  try {
    const now = Date.now()
    if (now - Number(localStorage.getItem(key) ?? 0) < claimDuration) {
      return false
    }
    localStorage.setItem(key, String(now))
    return true
  } catch {
    return true
  }
}

function dropExpiredClaims() {
  try {
    const now = Date.now()
    const expired = Object.keys(localStorage).filter(
      (key) =>
        key.startsWith(`${claimsKey}.`) &&
        now - Number(localStorage.getItem(key) ?? 0) >= claimDuration,
    )
    localStorage.removeItem(claimsKey)
    for (const key of expired) {
      if (!('locks' in navigator)) {
        localStorage.removeItem(key)
        continue
      }
      void navigator.locks.request(key, { ifAvailable: true }, (lock) => {
        if (lock && Date.now() - Number(localStorage.getItem(key) ?? 0) >= claimDuration) {
          localStorage.removeItem(key)
        }
      })
    }
  } catch {}
}

function claim(key: string): Promise<boolean> {
  if (!('locks' in navigator)) {
    return Promise.resolve(reserve(key))
  }
  return new Promise((resolve) => {
    void navigator.locks.request(key, { ifAvailable: true }, (lock) => {
      const won = lock !== null && reserve(key)
      resolve(won)
      return won ? new Promise((release) => setTimeout(release, claimDuration)) : undefined
    })
  })
}

let releaseVisibleTab: (() => void) | undefined

function syncVisibleTab() {
  if (!('locks' in navigator)) {
    return
  }
  if (document.visibilityState !== 'visible') {
    releaseVisibleTab?.()
    releaseVisibleTab = undefined
  } else if (!releaseVisibleTab) {
    const held = new Promise<void>((resolve) => {
      releaseVisibleTab = resolve
    })
    void navigator.locks.request(visibleTabKey, { mode: 'shared' }, () => held)
  }
}

syncVisibleTab()
document.addEventListener('visibilitychange', syncVisibleTab)

async function someTabVisible() {
  if (!('locks' in navigator)) {
    return false
  }
  const { held } = await navigator.locks.query()
  return held?.some((lock) => lock.name === visibleTabKey) ?? false
}

function notify(title: string, tag: string, contactName: string, onOpen: () => void) {
  try {
    const notification = new Notification(title, { body: contactName, tag })
    notification.onclick = () => {
      window.focus()
      notification.close()
      onOpen()
    }
  } catch {}
}

let audioContext: AudioContext | undefined

function beep(context: AudioContext) {
  const start = context.currentTime
  const oscillator = context.createOscillator()
  const gain = context.createGain()
  oscillator.type = 'sine'
  oscillator.frequency.setValueAtTime(880, start)
  oscillator.frequency.setValueAtTime(1175, start + 0.12)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(0.2, start + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.3)
  oscillator.connect(gain).connect(context.destination)
  oscillator.start(start)
  oscillator.stop(start + 0.3)
}

function playSound() {
  try {
    const context = (audioContext ??= new AudioContext())
    const requestedAt = Date.now()
    context
      .resume()
      .then(() => {
        if (Date.now() - requestedAt < soundMaxWait) {
          beep(context)
        }
      })
      .catch(() => {})
  } catch {}
}

export function alertQueueEntry(ticketId: number, contactName: string, onOpen: () => void) {
  raiseAlert('Chamado recebido', queueClaimKey(ticketId), `ticket-${ticketId}`, contactName, onOpen)
}

export function alertNewMessage(
  ticketId: number,
  unread: Unread,
  contactName: string,
  onOpen: () => void,
) {
  raiseAlert(
    'Mensagem nova',
    messageClaimKey(ticketId, unread),
    `message-${messageKey(ticketId, unread)}`,
    contactName,
    onOpen,
  )
}

function raiseAlert(
  title: string,
  key: string,
  tag: string,
  contactName: string,
  onOpen: () => void,
) {
  if (!browserEnabled() && !soundWanted) {
    return
  }
  const isHidden = () => document.visibilityState !== 'visible'
  const hiddenOnArrival = isHidden()
  const run = async () => {
    if (!(await claim(key))) {
      return
    }
    dropExpiredClaims()
    if (hiddenOnArrival && isHidden() && browserEnabled() && !(await someTabVisible())) {
      notify(title, tag, contactName, onOpen)
    }
    if (soundWanted) {
      playSound()
    }
  }
  if (hiddenOnArrival) {
    setTimeout(() => void run(), hiddenTabDelay)
  } else {
    void run()
  }
}
