import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { type Sector, useSectors } from '@/lib/admin'
import { type Unread, alertNewMessage, alertQueueEntry, readStamp } from '@/lib/alerts'
import type { User } from '@/lib/auth'
import { legacyLaunchSettingsQuery, useLegacyFailedCount } from '@/lib/legacy-launch'
import { type TicketSummary, ticketsQuery } from '@/lib/tickets'

export type QueuedTicket = TicketSummary & { sectorId: number }

const knownQueue = new Map<number, Set<number>>()

const knownUnread = new Map<string, Unread>()

const unreadKey = (sectorId: number, ticketId: number) => `${sectorId}:${ticketId}`

let openTicketId: number | null = null

export function setOpenTicket(ticketId: number | null) {
  openTicketId = ticketId
}

function isOpenAndVisible(ticketId: number) {
  return openTicketId === ticketId && document.visibilityState === 'visible'
}

export function resetAlertBaselines() {
  knownQueue.clear()
  knownUnread.clear()
}

function myUnread(ticket: TicketSummary, userId: number) {
  return ticket.status === 'in_progress' && ticket.assignee?.id === userId
    ? ticket.unreadCount
    : undefined
}

function lastActivity(ticket: TicketSummary) {
  return new Date(lastMessageAt(ticket)).getTime()
}

function lastMessageAt(ticket: TicketSummary) {
  return ticket.lastMessage?.sentAt ?? ticket.arrivedAt
}

export function isDown(sector: Sector) {
  return sector.active && sector.connectionStatus !== 'connected'
}

function sectorOfTicketsKey(key: readonly unknown[]) {
  return key.length === 3 &&
    key[0] === 'sectors' &&
    typeof key[1] === 'number' &&
    key[2] === 'tickets'
    ? key[1]
    : undefined
}

export function useNotifications(user: User) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { data: sectors = [] } = useSectors()
  const isAdmin = user.role === 'admin'
  const canConnect = isAdmin || user.role === 'supervisor'

  const watched = useMemo(
    () => sectors.filter((s) => !isAdmin && s.active && s.id === user.sectorId),
    [sectors, isAdmin, user.sectorId],
  )
  const results = useQueries({ queries: watched.map((s) => ticketsQuery(s.id)) })

  const queue = useMemo(() => {
    const items: QueuedTicket[] = []
    watched.forEach((sector, index) => {
      for (const ticket of results[index]?.data ?? []) {
        if (ticket.status === 'queued') {
          items.push({ ...ticket, sectorId: sector.id })
        }
      }
    })
    return items.sort((a, b) => lastActivity(b) - lastActivity(a))
  }, [watched, results])

  const down = useMemo(() => (canConnect ? sectors.filter(isDown) : []), [sectors, canConnect])

  const legacySettings = useQuery({
    ...legacyLaunchSettingsQuery,
    enabled: isAdmin,
    retry: false,
    refetchInterval: 30_000,
  })
  const paused = isAdmin && legacySettings.data?.paused === true
  const pausedReason = paused ? (legacySettings.data?.pausedReason ?? null) : null

  const legacyFailures = useLegacyFailedCount(user.role === 'agent')
  const legacyFailed = legacyFailures.data?.failed ?? 0

  const unread = useMemo(
    () =>
      watched.reduce(
        (total, _, index) =>
          total +
          (results[index]?.data ?? []).reduce(
            (sum, ticket) => sum + (myUnread(ticket, user.id) ?? 0),
            0,
          ),
        0,
      ),
    [watched, results, user.id],
  )

  const watchedIds = useRef(new Set<number>())
  useEffect(() => {
    watchedIds.current = new Set(watched.map((s) => s.id))
  }, [watched])

  const navigateRef = useRef(navigate)
  useEffect(() => {
    navigateRef.current = navigate
  }, [navigate])

  useEffect(() => {
    const seed = (sectorId: number, tickets: TicketSummary[]) => {
      knownQueue.set(
        sectorId,
        new Set(tickets.filter((t) => t.status === 'queued').map((t) => t.id)),
      )
      for (const ticket of tickets) {
        const count = myUnread(ticket, user.id)
        if (count !== undefined) {
          knownUnread.set(unreadKey(sectorId, ticket.id), {
            count,
            readAt: readStamp(ticket.readAt),
          })
        }
      }
    }
    for (const [key, data] of queryClient.getQueriesData<TicketSummary[]>({
      queryKey: ['sectors'],
    })) {
      const sectorId = sectorOfTicketsKey(key)
      if (sectorId !== undefined && data) {
        seed(sectorId, data)
      }
    }
    const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
      if (event.type !== 'updated' || event.action.type !== 'success') {
        return
      }
      const sectorId = sectorOfTicketsKey(event.query.queryKey)
      if (sectorId === undefined || !watchedIds.current.has(sectorId)) {
        return
      }
      const tickets = (event.query.state.data as TicketSummary[] | undefined) ?? []
      const queued = tickets.filter((t) => t.status === 'queued')
      const before = knownQueue.get(sectorId)
      if (!before) {
        seed(sectorId, tickets)
        return
      }
      knownQueue.set(sectorId, new Set(queued.map((t) => t.id)))
      for (const ticket of queued) {
        if (!before.has(ticket.id)) {
          toast(`Chamado recebido: ${ticket.contact.name}`, { id: `queue-${ticket.id}` })
          alertQueueEntry(ticket.id, ticket.contact.name, () => {
            void navigateRef.current(`/chamados/${ticket.id}`)
          })
        }
      }
      const seen = new Set<string>()
      for (const ticket of tickets) {
        const count = myUnread(ticket, user.id)
        if (count === undefined) {
          continue
        }
        const key = unreadKey(sectorId, ticket.id)
        seen.add(key)
        const previous = knownUnread.get(key)
        const current: Unread = { count, readAt: readStamp(ticket.readAt) }
        if (previous !== undefined && current.readAt < previous.readAt) {
          continue
        }
        knownUnread.set(key, current)
        if (
          previous !== undefined &&
          (count > previous.count || (count > 0 && current.readAt > previous.readAt)) &&
          !isOpenAndVisible(ticket.id)
        ) {
          alertNewMessage(ticket.id, current, ticket.contact.name, () => {
            void navigateRef.current(`/chamados/${ticket.id}`)
          })
        }
      }
      for (const key of knownUnread.keys()) {
        if (key.startsWith(`${sectorId}:`) && !seen.has(key)) {
          knownUnread.delete(key)
        }
      }
    })
    return () => {
      unsubscribe()
      knownQueue.clear()
      knownUnread.clear()
    }
  }, [queryClient, user.id])

  return {
    queue,
    down,
    paused,
    pausedReason,
    legacyFailed,
    count: queue.length + down.length + (paused ? 1 : 0) + (legacyFailed > 0 ? 1 : 0),
    unread,
  }
}
