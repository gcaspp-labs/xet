import { CircleAlert, CircleCheck, Ellipsis, ListPlus, RotateCcw, Undo2 } from 'lucide-react'
import { type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  type LegacyLaunchManualTarget,
  MarkLegacyLaunchManualDialog,
  UndoLegacyLaunchManualDialog,
} from '@/components/LegacyLaunchManualDialog'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ApiError } from '@/lib/api'
import type { ClosedTicketLegacyLaunch } from '@/lib/closed-tickets'
import {
  legacyLaunchStateMeta,
  useEnqueueLegacyLaunch,
  useRetryLegacyLaunch,
} from '@/lib/legacy-launch'
import { cn } from '@/lib/utils'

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

function FloatingCard({
  title,
  anchor,
  children,
}: {
  title: string
  anchor: Anchor
  children: ReactNode
}) {
  const width = Math.min(cardWidth, window.innerWidth - 24)
  const left = Math.max(12, Math.min(anchor.right - width, window.innerWidth - width - 12))
  const card = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState<number | null>(null)

  useLayoutEffect(() => {
    const element = card.current
    if (!element) {
      return
    }
    const measure = () => setHeight(element.offsetHeight)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [width])

  const maxHeight = window.innerHeight - 24
  const top =
    height === null
      ? anchor.top + 4
      : Math.max(12, Math.min(anchor.top + 4, window.innerHeight - height - 12))

  return createPortal(
    <div
      ref={card}
      aria-hidden
      data-detail-card
      className="fixed z-[70] flex flex-col gap-1 overflow-y-auto rounded-(--radius-12) border border-line bg-card p-3 shadow-lg"
      style={{ top, left, width, maxHeight }}
    >
      <p className="overline text-ink-faint">{title}</p>
      {children}
    </div>,
    document.body,
  )
}

function hasDetail(launch: ClosedTicketLegacyLaunch) {
  return launch.state === 'launched' || launch.state === 'manual'
}

function launchedWhen(launch: ClosedTicketLegacyLaunch) {
  const value = launch.state === 'launched' ? launch.launchedAt : launch.markedAt
  return value ? formatLaunchedAt(value) : null
}

function detailSrText(launch: ClosedTicketLegacyLaunch) {
  const when = launchedWhen(launch)
  if (launch.state === 'launched') {
    return [
      'Lançado no legado.',
      launch.legacyNumber && `nº ${launch.legacyNumber}.`,
      when && `${when}.`,
    ]
      .filter(Boolean)
      .join(' ')
  }
  if (launch.state === 'manual') {
    return [
      'Lançado manualmente no legado.',
      launch.legacyNumber && `nº ${launch.legacyNumber}.`,
      launch.markedBy && `Marcado por ${launch.markedBy.name}.`,
      when && `${when}.`,
    ]
      .filter(Boolean)
      .join(' ')
  }
  return ''
}

function LaunchDetailBody({ launch }: { launch: ClosedTicketLegacyLaunch }) {
  const launched = launch.state === 'launched'
  return (
    <div className="flex flex-col gap-0.5 text-[calc(12.5px*var(--text-scale))]">
      {launch.legacyNumber && (
        <p>
          <span className="text-ink-soft">nº</span>{' '}
          <span className="mono-num">{launch.legacyNumber}</span>
        </p>
      )}
      {!launched && launch.markedBy && (
        <p>
          Marcado por <span className="font-medium">{launch.markedBy.name}</span>
        </p>
      )}
      <p className="mono-num text-ink-soft">{launchedWhen(launch) ?? '—'}</p>
    </div>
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
  const detailId = useId()
  const meta = legacyLaunchStateMeta[launch.state]
  const failed = launch.state === 'failed'
  const manual = launch.state === 'manual'
  const detail = hasDetail(launch)
  const interactive = failed || detail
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

  function show() {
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

  function openDialog(next: 'mark' | 'undo') {
    onNotice?.(null)
    setDialog(next)
  }

  const actions: {
    key: string
    label: string
    icon: typeof ListPlus
    disabled?: boolean
    run: () => void
  }[] = []
  if (launch.state === 'notSent' && canManage) {
    actions.push({
      key: 'queue',
      label: 'Colocar na fila',
      icon: ListPlus,
      disabled: pending,
      run: putInQueue,
    })
  }
  if (failed && launch.canRetry) {
    actions.push({
      key: 'retry',
      label: 'Tentar de novo',
      icon: RotateCcw,
      disabled: pending,
      run: tryAgain,
    })
  }
  if (canMark) {
    actions.push({
      key: 'mark',
      label: 'Lançado manualmente',
      icon: CircleCheck,
      run: () => openDialog('mark'),
    })
  }
  if (manual && canManage) {
    actions.push({ key: 'undo', label: 'Desfazer', icon: Undo2, run: () => openDialog('undo') })
  }

  const ariaLabel = failed
    ? 'Erro no lançamento no legado, ver motivo'
    : manual
      ? 'Lançado manualmente no legado, ver detalhes'
      : 'Lançado no legado, ver detalhes'

  return (
    <div ref={cell} className="relative flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-1">
        {mobile && <span className="caption shrink-0 text-ink-faint">No legado</span>}
        {interactive ? (
          <button
            type="button"
            aria-describedby={detailId}
            aria-expanded={open}
            aria-label={ariaLabel}
            onClick={mobile ? () => (open ? setOpen(false) : show()) : show}
            onMouseEnter={mobile ? undefined : show}
            onMouseLeave={mobile ? undefined : () => setOpen(false)}
            onFocus={mobile ? undefined : show}
            onBlur={
              mobile
                ? undefined
                : (event) => {
                    if (!cell.current?.contains(event.relatedTarget as Node | null)) {
                      setOpen(false)
                    }
                  }
            }
            className="cursor-pointer rounded-(--radius-pill) outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <Badge tone={meta.tone}>{meta.label}</Badge>
          </button>
        ) : (
          <Badge tone={meta.tone}>{meta.label}</Badge>
        )}

        {actions.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button size="icon" variant="ghost" aria-label="Ações do status no legado" />}
            >
              <Ellipsis strokeWidth={1.7} aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-48">
              {actions.map((action) => (
                <DropdownMenuItem key={action.key} disabled={action.disabled} onClick={action.run}>
                  <action.icon strokeWidth={1.7} aria-hidden />
                  {action.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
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
          <span id={detailId} className="sr-only">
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
          {open && !mobile && anchor && (
            <FloatingCard title="Motivo do erro" anchor={anchor}>
              <p className="text-[calc(12.5px*var(--text-scale))] break-words">{reason}</p>
            </FloatingCard>
          )}
        </>
      )}

      {detail && (
        <>
          <span id={detailId} className="sr-only">
            {detailSrText(launch)}
          </span>
          {open && mobile && (
            <div
              aria-hidden
              data-inline-detail
              className={cn(
                'mt-1 flex w-full flex-col gap-0.5 rounded-(--radius-9) px-2.5 py-2',
                'bg-success-soft text-success',
              )}
            >
              <span className="overline">Lançamento no legado</span>
              <LaunchDetailBody launch={launch} />
            </div>
          )}
          {open && !mobile && anchor && (
            <FloatingCard title="Lançamento no legado" anchor={anchor}>
              <LaunchDetailBody launch={launch} />
            </FloatingCard>
          )}
        </>
      )}
    </div>
  )
}
