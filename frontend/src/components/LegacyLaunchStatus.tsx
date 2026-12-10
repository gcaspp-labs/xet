import { CircleAlert, CircleCheck, ListPlus, RotateCcw, Undo2 } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  type LegacyLaunchManualTarget,
  MarkLegacyLaunchManualDialog,
  UndoLegacyLaunchManualDialog,
} from '@/components/LegacyLaunchManualDialog'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ApiError } from '@/lib/api'
import type { ClosedTicketLegacyLaunch, LegacyLaunchRowState } from '@/lib/closed-tickets'
import { useEnqueueLegacyLaunch, useRetryLegacyLaunch } from '@/lib/legacy-launch'
import { cn } from '@/lib/utils'

const stateMeta: Record<
  LegacyLaunchRowState,
  { label: string; tone: 'neutral' | 'warning' | 'success' | 'danger' }
> = {
  notSent: { label: 'Não enviado', tone: 'neutral' },
  queued: { label: 'Na fila', tone: 'neutral' },
  sending: { label: 'Enviando', tone: 'warning' },
  launched: { label: 'Lançado', tone: 'success' },
  manual: { label: 'Lançado manualmente', tone: 'success' },
  failed: { label: 'Erro', tone: 'danger' },
  notApplicable: { label: 'Não se aplica', tone: 'neutral' },
}

const dateFormat = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})
const timeFormat = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  hour: '2-digit',
  minute: '2-digit',
})
const dayFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' })

function formatLaunchedAt(value: string) {
  const moment = new Date(value)
  const day =
    dayFormat.format(moment) === dayFormat.format(new Date()) ? 'Hoje' : dateFormat.format(moment)
  return `${day} ${timeFormat.format(moment)}`
}

const cardWidth = 320

type Anchor = { top: number; right: number }

function ReasonCard({ reason, anchor }: { reason: string; anchor: Anchor }) {
  const width = Math.min(cardWidth, window.innerWidth - 24)
  const left = Math.max(12, Math.min(anchor.right - width, window.innerWidth - width - 12))
  const card = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState<number | null>(null)

  useLayoutEffect(() => {
    if (card.current) {
      setHeight(card.current.offsetHeight)
    }
  }, [reason, width])

  const maxHeight = window.innerHeight - 24
  const top =
    height === null
      ? anchor.top + 4
      : Math.max(12, Math.min(anchor.top + 4, window.innerHeight - height - 12))

  return createPortal(
    <div
      ref={card}
      aria-hidden
      className="fixed z-[70] flex flex-col gap-1 overflow-y-auto rounded-(--radius-12) border border-line bg-card p-3 shadow-lg"
      style={{ top, left, width, maxHeight }}
    >
      <p className="overline text-ink-faint">Motivo do erro</p>
      <p className="text-[calc(12.5px*var(--text-scale))] break-words">{reason}</p>
    </div>,
    document.body,
  )
}

export function LegacyLaunchNotice({ message }: { message: string | null }) {
  if (!message) {
    return null
  }
  return (
    <Alert variant="warning">
      <CircleAlert strokeWidth={1.7} aria-hidden />
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  )
}

export function LegacyLaunchStatus({
  ticketId,
  protocol,
  contact,
  launch,
  canManage,
  mobile = false,
  onNotice,
}: {
  ticketId: number
  protocol: string
  contact: string
  launch: ClosedTicketLegacyLaunch
  canManage: boolean
  mobile?: boolean
  onNotice?: (message: string | null) => void
}) {
  const enqueue = useEnqueueLegacyLaunch()
  const retry = useRetryLegacyLaunch()
  const [open, setOpen] = useState(false)
  const [anchor, setAnchor] = useState<Anchor | null>(null)
  const [dialog, setDialog] = useState<'mark' | 'undo' | null>(null)
  const cell = useRef<HTMLDivElement>(null)
  const reasonId = useId()
  const meta = stateMeta[launch.state]
  const failed = launch.state === 'failed'
  const manual = launch.state === 'manual'
  const reason = launch.errorReason ?? 'O lançamento falhou. Tente de novo.'
  const pending = enqueue.isPending || retry.isPending
  const target: LegacyLaunchManualTarget = { ticketId, protocol, contact }
  const canMark = launch.state === 'notSent' || failed

  function locate() {
    const rect = cell.current?.getBoundingClientRect()
    if (rect) {
      setAnchor({ top: rect.bottom, right: rect.right })
    }
  }

  function openReason() {
    locate()
    setOpen(true)
  }

  function notify(error: unknown) {
    onNotice?.(error instanceof ApiError ? error.message : 'Erro inesperado. Tente novamente.')
  }

  useEffect(() => {
    if (!open) {
      return
    }
    const outside = (event: Event) => {
      if (!cell.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', key)
    window.addEventListener('scroll', locate, true)
    window.addEventListener('resize', locate)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', key)
      window.removeEventListener('scroll', locate, true)
      window.removeEventListener('resize', locate)
    }
  }, [open])

  function putInQueue() {
    onNotice?.(null)
    enqueue.mutate(ticketId, { onError: notify })
  }

  function tryAgain() {
    onNotice?.(null)
    retry.mutate(ticketId, { onError: notify })
  }

  return (
    <div ref={cell} className="relative z-10 flex flex-col gap-1.5">
      <div
        className={cn(
          'flex gap-2',
          mobile ? 'flex-wrap items-center' : 'flex-col items-start gap-1.5',
        )}
      >
        {mobile && <span className="caption shrink-0 text-ink-faint">No legado</span>}
        {failed ? (
          <button
            type="button"
            aria-describedby={reasonId}
            aria-expanded={open}
            aria-label="Erro no lançamento no legado, ver motivo"
            onClick={openReason}
            onMouseEnter={openReason}
            onMouseLeave={() => setOpen(false)}
            onFocus={openReason}
            onBlur={(event) => {
              if (!cell.current?.contains(event.relatedTarget as Node | null)) {
                setOpen(false)
              }
            }}
            className="rounded-(--radius-pill) outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <Badge tone={meta.tone}>{meta.label}</Badge>
          </button>
        ) : (
          <Badge tone={meta.tone}>{meta.label}</Badge>
        )}

        {launch.state === 'launched' && (
          <span className="flex flex-col text-ink-soft">
            <span className="caption mono-num whitespace-nowrap">
              nº {launch.legacyNumber ?? '—'}
            </span>
            <span className="caption mono-num whitespace-nowrap">
              {launch.launchedAt ? formatLaunchedAt(launch.launchedAt) : '—'}
            </span>
          </span>
        )}

        {manual && (
          <span className="flex flex-col text-ink-soft">
            <span className="caption whitespace-nowrap">
              {launch.legacyNumber && (
                <>
                  nº <span className="mono-num">{launch.legacyNumber}</span>
                  {' · '}
                </>
              )}
              <span>{launch.markedBy?.name ?? '—'}</span>
            </span>
            <span className="caption mono-num whitespace-nowrap">
              {launch.markedAt ? formatLaunchedAt(launch.markedAt) : '—'}
            </span>
          </span>
        )}

        {launch.state === 'notSent' && canManage && (
          <Button
            size="sm"
            variant="outline"
            aria-label="Colocar na fila"
            onClick={putInQueue}
            disabled={pending}
          >
            <ListPlus strokeWidth={1.7} aria-hidden />
            Colocar na fila
          </Button>
        )}

        {failed && canManage && (
          <Button
            size="sm"
            variant="outline"
            aria-label="Tentar de novo"
            onClick={tryAgain}
            disabled={pending}
          >
            <RotateCcw strokeWidth={1.7} aria-hidden />
            Tentar de novo
          </Button>
        )}

        {canMark && (
          <Button
            size="sm"
            variant="outline"
            aria-label="Lançado manualmente"
            onClick={() => {
              onNotice?.(null)
              setDialog('mark')
            }}
          >
            <CircleCheck strokeWidth={1.7} aria-hidden />
            Lançado manualmente
          </Button>
        )}

        {manual && canManage && (
          <Button
            size="sm"
            variant="ghost"
            aria-label="Desfazer"
            onClick={() => {
              onNotice?.(null)
              setDialog('undo')
            }}
          >
            <Undo2 strokeWidth={1.7} aria-hidden />
            Desfazer
          </Button>
        )}
      </div>

      <MarkLegacyLaunchManualDialog
        target={dialog === 'mark' ? target : null}
        onOpenChange={(open) => setDialog(open ? 'mark' : null)}
        onError={(message) => onNotice?.(message)}
      />
      <UndoLegacyLaunchManualDialog
        target={dialog === 'undo' ? target : null}
        onOpenChange={(open) => setDialog(open ? 'undo' : null)}
        onError={(message) => onNotice?.(message)}
      />

      {failed && (
        <>
          <span id={reasonId} className="sr-only">
            {reason}
          </span>
          {open && mobile && (
            <div
              aria-hidden
              className="mt-1 flex w-full flex-col gap-0.5 rounded-(--radius-9) bg-danger-soft px-2.5 py-2 text-danger"
            >
              <span className="overline">Motivo do erro</span>
              <span className="text-[calc(12.5px*var(--text-scale))] break-words">{reason}</span>
            </div>
          )}
          {open && !mobile && anchor && <ReasonCard reason={reason} anchor={anchor} />}
        </>
      )}
    </div>
  )
}
