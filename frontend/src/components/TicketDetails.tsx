import { CircleAlert, CircleCheck, Clock, RotateCcw, type LucideIcon } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { Link } from 'react-router'
import { PhoneCopy } from '@/components/PhoneCopy'
import { PhoneTag } from '@/components/TicketChannel'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  type Correction,
  type CorrectionChange,
  type LegacyLaunch,
  type TicketDetail,
  useCorrections,
  useTicketModules,
} from '@/lib/conversation'
import { ApiError } from '@/lib/api'
import { formatDateTime, organizationLabel, ticketStatusLabel } from '@/lib/format'
import { useRetryLegacyLaunch } from '@/lib/legacy-launch'
import { cn } from '@/lib/utils'

type ShownField = Exclude<CorrectionChange['field'], 'spoke_with'>

const correctionFields: Record<ShownField, string> = {
  subject: 'Assunto',
  resolution: 'Resolução',
  organization: 'Órgão',
  modules: 'Módulos',
  started_at: 'Início',
  ended_at: 'Fim',
  classification: 'Classificação',
}

type ShownChange = CorrectionChange & { field: ShownField }

function isShown(change: CorrectionChange): change is ShownChange {
  return change.field !== 'spoke_with'
}

function correctionValue(field: ShownField, value: CorrectionChange['from']) {
  if (value === null || value.length === 0) {
    return 'Não informado'
  }
  if (Array.isArray(value)) {
    return value.join(', ')
  }
  return field === 'started_at' || field === 'ended_at' ? formatDateTime(value) : value
}

function CorrectionHistory({ corrections: all }: { corrections: Correction[] }) {
  const corrections = all
    .map((c) => ({ ...c, changes: c.changes.filter(isShown) }))
    .filter((c) => c.changes.length > 0)
  return (
    <section>
      <h3 className="overline text-ink-soft">Histórico de alterações</h3>
      {corrections.length === 0 ? (
        <p className="caption text-ink-faint">Nenhuma correção.</p>
      ) : (
        <ol aria-label="Histórico de alterações" className="mt-1 flex flex-col gap-2">
          {corrections.map((correction) => (
            <li
              key={correction.id}
              className="rounded-(--radius-7) border border-line-soft bg-card px-3 py-2"
            >
              <p className="caption text-ink-faint">
                {correction.actor?.name ?? 'Sistema'} ·{' '}
                <span className="mono-num">{formatDateTime(correction.createdAt)}</span>
              </p>
              <p className="whitespace-pre-wrap break-words">Motivo: {correction.reason}</p>
              <dl className="mt-1 flex flex-col gap-1">
                {correction.changes.map((change) => (
                  <div key={change.field}>
                    <dt className="label text-ink-soft">{correctionFields[change.field]}</dt>
                    <dd className="caption break-words">
                      <span className="text-ink-faint line-through">
                        {correctionValue(change.field, change.from)}
                      </span>{' '}
                      → {correctionValue(change.field, change.to)}
                    </dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

const launchBand: Record<
  LegacyLaunch['status'],
  {
    label: string
    tone: 'success' | 'danger' | 'neutral'
    icon: LucideIcon
    band: string
    caption: (launch: LegacyLaunch) => ReactNode
  }
> = {
  failed: {
    label: 'Erro',
    tone: 'danger',
    icon: CircleAlert,
    band: 'bg-danger-soft text-danger',
    caption: (launch) => launch.errorReason ?? 'O lançamento falhou. Tente de novo.',
  },
  launched: {
    label: 'Lançado',
    tone: 'success',
    icon: CircleCheck,
    band: 'bg-success-soft text-success',
    caption: (launch) => (
      <>
        nº <span className="mono-num">{launch.legacyNumber}</span> em{' '}
        <span className="mono-num">
          {launch.launchedAt ? formatDateTime(launch.launchedAt) : '—'}
        </span>
      </>
    ),
  },
  manual: {
    label: 'Lançado manualmente',
    tone: 'success',
    icon: CircleCheck,
    band: 'bg-success-soft text-success',
    caption: (launch) => (
      <>
        {launch.legacyNumber && (
          <>
            nº <span className="mono-num">{launch.legacyNumber}</span> ·{' '}
          </>
        )}
        Marcado por {launch.markedBy?.name ?? '—'} em{' '}
        <span className="mono-num">{launch.markedAt ? formatDateTime(launch.markedAt) : '—'}</span>
      </>
    ),
  },
  pending: {
    label: 'Na fila',
    tone: 'neutral',
    icon: Clock,
    band: 'bg-surface-2 text-foreground',
    caption: () => 'Aguardando o lançamento.',
  },
}

function LegacyLaunchBanner({
  ticketId,
  launch,
  readOnly = false,
}: {
  ticketId: number
  launch: LegacyLaunch
  readOnly?: boolean
}) {
  const retry = useRetryLegacyLaunch()
  const [notice, setNotice] = useState<string | null>(null)
  const failed = launch.status === 'failed'
  const band = launchBand[launch.status]
  const Icon = band.icon

  function tryAgain() {
    setNotice(null)
    retry.mutate(ticketId, {
      onError: (error) =>
        setNotice(error instanceof ApiError ? error.message : 'Erro inesperado. Tente novamente.'),
    })
  }

  return (
    <div
      role="status"
      aria-label="Lançamento no 4R"
      className={cn('flex flex-col gap-2 rounded-(--radius-9) px-3 py-2.5', band.band)}
    >
      <div className="flex items-start gap-2">
        <Icon strokeWidth={1.7} className="mt-0.5 size-[15px] shrink-0" aria-hidden />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="body-strong flex flex-wrap items-center gap-2">
            Lançamento no 4R <Badge tone={band.tone}>{band.label}</Badge>
          </p>
          <p className="caption break-words">{band.caption(launch)}</p>
        </div>
      </div>
      {failed && !readOnly && (
        <div className="flex flex-col items-start gap-1.5 pl-[23px]">
          <Button variant="outline" size="sm" onClick={tryAgain} disabled={retry.isPending}>
            <RotateCcw strokeWidth={1.7} aria-hidden />
            Tentar de novo
          </Button>
          {notice && (
            <p role="alert" className="caption">
              {notice}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

function DetailsTab({ ticket, readOnly = false }: { ticket: TicketDetail; readOnly?: boolean }) {
  const status = ticketStatusLabel(ticket.status, ticket.closureType)
  const cancelled = ticket.closureType === 'cancelled'
  const merged = ticket.closureType === 'merged'
  const closed = ticket.status === 'closed' && !cancelled && !merged
  const { data: modules = [] } = useTicketModules(ticket.id, closed)
  const { data: corrections } = useCorrections(ticket.id, closed)
  const row = (label: string, value: ReactNode) => (
    <div>
      <dt className="label text-ink-soft">{label}</dt>
      <dd>{value}</dd>
    </div>
  )
  return (
    <div className="flex flex-col gap-3">
      {ticket.legacyLaunch && (
        <LegacyLaunchBanner ticketId={ticket.id} launch={ticket.legacyLaunch} readOnly={readOnly} />
      )}
      <dl className="flex flex-col gap-3">
        {(ticket.previous || ticket.next) && !readOnly && <TransferChain ticket={ticket} />}
        {row('Protocolo', <span className="mono-num">{ticket.protocol}</span>)}
        {row('Situação', <Badge tone={status.tone}>{status.label}</Badge>)}
        {row('Canal', ticket.channel === 'phone' ? <PhoneTag /> : 'WhatsApp')}
        {row('Setor', ticket.sector.name)}
        {row(
          'Contato',
          <>
            {ticket.contact.name}
            <PhoneCopy phone={ticket.contact.phone} />
          </>,
        )}
        {row(
          'Órgão',
          ticket.organization
            ? organizationLabel(ticket.organization.name, ticket.organization.municipality.name)
            : 'Não cadastrado',
        )}
        {row('Responsável', ticket.assignee?.name ?? 'Sem responsável')}
        {row('Chegada', <span className="mono-num">{formatDateTime(ticket.arrivedAt)}</span>)}
        {ticket.assignedAt &&
          row('Assumido em', <span className="mono-num">{formatDateTime(ticket.assignedAt)}</span>)}
        {ticket.closedAt &&
          row(
            cancelled ? 'Cancelado em' : merged ? 'Mesclado em' : 'Encerrado em',
            <span className="mono-num">{formatDateTime(ticket.closedAt)}</span>,
          )}
        {closed && (
          <>
            {row('Assunto', ticket.subject)}
            {row(
              'Resolução',
              <span className="whitespace-pre-wrap break-words">{ticket.resolution}</span>,
            )}
            {row('Classificação', ticket.classification?.name ?? 'Sem classificação')}
            {row(
              'Módulos',
              <span className="flex flex-wrap gap-1">
                {modules.map((module) => (
                  <Badge key={module.id} variant="tag">
                    {module.name}
                  </Badge>
                ))}
              </span>,
            )}
            {row('Início', <span className="mono-num">{formatDateTime(ticket.startedAt)}</span>)}
            {ticket.endedAt &&
              row('Fim', <span className="mono-num">{formatDateTime(ticket.endedAt)}</span>)}
          </>
        )}
        {corrections && <CorrectionHistory corrections={corrections} />}
      </dl>
    </div>
  )
}

function TransferChain({ ticket }: { ticket: TicketDetail }) {
  const { previous, next } = ticket
  const step = (children: ReactNode, current = false) => (
    <li className="relative pb-3 last:pb-0">
      <span
        aria-hidden
        className={cn(
          'absolute top-1.5 -left-4.5 size-2.5 rounded-full border-2',
          current ? 'border-primary bg-primary' : 'border-line bg-card',
        )}
      />
      {children}
    </li>
  )
  return (
    <section aria-label="Cadeia de transferências">
      <h3 className="overline text-ink-soft">Transferências</h3>
      <ol className="mt-2 flex flex-col border-l border-line-soft pl-3">
        {previous &&
          step(
            <section aria-label="Chamado anterior" className="flex flex-col gap-0.5">
              <p>
                {previous.sectorName} · <span className="mono-num">{previous.protocol}</span>
              </p>
              <p className="caption text-ink-faint">
                Origem
                {previous.closedByName && ` · transferido por ${previous.closedByName}`}
              </p>
              {previous.reason && (
                <p className="caption whitespace-pre-wrap break-words">
                  <span className="text-ink-soft">Motivo: </span>
                  {previous.reason}
                </p>
              )}
              {previous.subject && (
                <p className="caption">
                  <span className="text-ink-soft">Assunto: </span>
                  {previous.subject}
                </p>
              )}
              {previous.resolution && (
                <p className="caption whitespace-pre-wrap break-words">
                  <span className="text-ink-soft">Resolução: </span>
                  {previous.resolution}
                </p>
              )}
              <Link
                to={`/atendimentos/${previous.id}`}
                className="caption text-primary hover:underline"
              >
                Ver chamado anterior
              </Link>
            </section>,
          )}
        {step(
          <p>
            {ticket.sector.name} · <span className="mono-num">{ticket.protocol}</span>
            <span className="caption block text-ink-faint">Este atendimento</span>
          </p>,
          true,
        )}
        {next &&
          step(
            <p>
              {next.sectorName} · <span className="mono-num">{next.protocol}</span>
              <span className="caption block text-ink-faint">
                Destino · chamado novo neste setor
              </span>
            </p>,
          )}
      </ol>
    </section>
  )
}

export { DetailsTab }
