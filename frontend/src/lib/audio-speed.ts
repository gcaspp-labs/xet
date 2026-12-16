import { useSyncExternalStore } from 'react'

export const audioSpeeds = [1, 1.5, 2] as const
export type AudioSpeed = (typeof audioSpeeds)[number]

const storageKey = 'audio-speed'
const listeners = new Set<() => void>()

export function nextAudioSpeed(speed: AudioSpeed): AudioSpeed {
  const index = audioSpeeds.indexOf(speed)
  return audioSpeeds[(index + 1) % audioSpeeds.length]
}

export function audioSpeedLabel(speed: AudioSpeed): string {
  return `${String(speed).replace('.', ',')}×`
}

function readSpeed(): AudioSpeed {
  try {
    const stored = Number(localStorage.getItem(storageKey))
    return audioSpeeds.find((speed) => speed === stored) ?? 1
  } catch {
    return 1
  }
}

let current = readSpeed()

function applySpeed(speed: AudioSpeed) {
  current = speed
  listeners.forEach((listener) => listener())
}

function setAudioSpeed(speed: AudioSpeed) {
  try {
    if (speed === 1) {
      localStorage.removeItem(storageKey)
    } else {
      localStorage.setItem(storageKey, String(speed))
    }
  } catch {}
  applySpeed(speed)
}

function onStorage(event: StorageEvent) {
  if (event.key === storageKey || event.key === null) {
    applySpeed(readSpeed())
  }
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) {
    window.addEventListener('storage', onStorage)
  }
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      window.removeEventListener('storage', onStorage)
    }
  }
}

export function useAudioSpeed() {
  const speed = useSyncExternalStore(subscribe, () => current)
  return [speed, setAudioSpeed] as const
}
