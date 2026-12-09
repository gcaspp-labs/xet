import type { User } from '@/lib/auth'
import type { TicketDetail } from '@/lib/conversation'

export function worksInSector(sectorId: number, user: User) {
  return user.role === 'admin' || user.sectorId === sectorId
}

export function worksIn(ticket: TicketDetail, user: User) {
  return worksInSector(ticket.sector.id, user)
}

export function conducts(ticket: TicketDetail, user: User) {
  return ticket.status === 'in_progress' && ticket.assignee?.id === user.id
}

export function canMarkPending(ticket: TicketDetail, user: User) {
  return conducts(ticket, user)
}

export function canResumePending(ticket: TicketDetail, user: User) {
  return conducts(ticket, user) && (ticket.pendingTickets?.length ?? 0) > 0
}

export function canTransfer(ticket: TicketDetail, user: User) {
  return ticket.status === 'in_progress' && (conducts(ticket, user) || user.role !== 'agent')
}

export function canClose(ticket: TicketDetail, user: User) {
  return ticket.status === 'in_progress' && conducts(ticket, user)
}

export function canCancel(ticket: TicketDetail, user: User) {
  return (
    worksIn(ticket, user) &&
    (ticket.status === 'queued' ||
      (ticket.status === 'in_progress' && (conducts(ticket, user) || user.role !== 'agent')))
  )
}

export function canCancelFromQueue(sectorId: number, user: User) {
  return worksInSector(sectorId, user)
}

export function canResume(ticket: TicketDetail, user: User) {
  return ticket.status === 'pending' && worksIn(ticket, user)
}

export function canReturn(ticket: TicketDetail, user: User) {
  return (
    worksIn(ticket, user) &&
    ticket.status === 'in_progress' &&
    (conducts(ticket, user) || user.role !== 'agent')
  )
}

export function canCorrect(ticket: TicketDetail, user: User) {
  return (
    ticket.status === 'closed' &&
    ticket.closureType !== 'cancelled' &&
    ticket.closureType !== 'transferred' &&
    ticket.closureType !== 'merged' &&
    worksIn(ticket, user) &&
    (ticket.closedBy?.id === user.id || user.role !== 'agent')
  )
}
