import { type QueryClient, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { closedTicketsKey } from '@/lib/closed-tickets'
import { connectionKey } from '@/lib/connection'
import { historyKey, mergeTargetsPrefix, ticketKey } from '@/lib/conversation'
import { dashboardAssigneesKey, dashboardKey } from '@/lib/dashboard'
import { contactsKey } from '@/lib/directory'
import { resetAlertBaselines } from '@/lib/notifications'
import {
  ticketsKey,
  workloadKey,
  pendingTicketsKey,
  queueTicketsAllKey,
  pendingTicketsAllKey,
} from '@/lib/tickets'

type RealtimeEvent =
  { type: 'ticket'; sectorId: number; ticketId: number } | { type: 'connection'; sectorId: number }

const sessionEnded = 1008

const minDelay = 1000
const maxDelay = 30000

function handle(queryClient: QueryClient, event: RealtimeEvent) {
  switch (event.type) {
    case 'ticket':
      void queryClient.invalidateQueries({ queryKey: ticketsKey(event.sectorId) })
      void queryClient.invalidateQueries({ queryKey: pendingTicketsKey(event.sectorId) })
      void queryClient.invalidateQueries({ queryKey: queueTicketsAllKey })
      void queryClient.invalidateQueries({ queryKey: pendingTicketsAllKey })
      void queryClient.invalidateQueries({ queryKey: workloadKey(event.sectorId) })
      void queryClient.invalidateQueries({ queryKey: closedTicketsKey })
      void queryClient.invalidateQueries({ queryKey: dashboardKey })
      void queryClient.invalidateQueries({ queryKey: dashboardAssigneesKey(event.sectorId) })
      void queryClient.invalidateQueries({ queryKey: ticketKey(event.ticketId) })
      void queryClient.invalidateQueries({ queryKey: historyKey })
      void queryClient.invalidateQueries({ queryKey: mergeTargetsPrefix })
      void queryClient.invalidateQueries({ queryKey: contactsKey })
      break
    case 'connection':
      void queryClient.invalidateQueries({ queryKey: ['sectors'], exact: true })
      void queryClient.invalidateQueries({ queryKey: connectionKey(event.sectorId) })
      break
  }
}

export function useRealtime() {
  const queryClient = useQueryClient()
  const [online, setOnline] = useState(true)

  useEffect(() => {
    let socket: WebSocket | null = null
    let timer: ReturnType<typeof setTimeout> | undefined
    let delay = minDelay
    let reconnecting = false
    let stopped = false

    const connect = () => {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
      socket = new WebSocket(`${protocol}//${window.location.host}/api/ws`)
      socket.onopen = () => {
        delay = minDelay
        setOnline(true)
        if (reconnecting) {
          resetAlertBaselines()
          void queryClient.invalidateQueries()
        }
      }
      socket.onmessage = (message) => {
        handle(queryClient, JSON.parse(String(message.data)) as RealtimeEvent)
      }
      socket.onclose = (event) => {
        if (stopped) {
          return
        }
        if (event.code === sessionEnded) {
          void queryClient.invalidateQueries({ queryKey: ['auth', 'me'] })
          return
        }
        reconnecting = true
        setOnline(false)
        resetAlertBaselines()
        timer = setTimeout(connect, delay)
        delay = Math.min(delay * 2, maxDelay)
      }
    }

    window.addEventListener('offline', resetAlertBaselines)

    connect()
    return () => {
      stopped = true
      window.removeEventListener('offline', resetAlertBaselines)
      clearTimeout(timer)
      socket?.close()
    }
  }, [queryClient])

  return online
}
