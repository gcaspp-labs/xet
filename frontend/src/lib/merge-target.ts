import type { MergeTarget } from '@/lib/conversation'

export const targetKindLabel = (kind: MergeTarget['kind']) =>
  kind === 'pending' ? 'Pendente' : 'Encerrado'

export const targetMoment = (target: MergeTarget) =>
  target.kind === 'pending' ? (target.pendingAt ?? null) : (target.closedAt ?? null)

export const targetSending = (target: MergeTarget | null | undefined) =>
  target?.launch.status === 'sending'

export const mergedTicketPath = (result: { id: number; status: string }) =>
  result.status === 'pending' ? `/chamados/${result.id}` : `/atendimentos/${result.id}`
