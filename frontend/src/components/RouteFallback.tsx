import { CircleAlert, RotateCw } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'

export function RouteLoading({ focus = false }: { focus?: boolean }) {
  const container = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (label.current) label.current.textContent = 'Carregando…'
    })
    return () => cancelAnimationFrame(frame)
  }, [])

  useEffect(() => {
    if (focus) container.current?.focus()
  }, [focus])

  return (
    <div
      ref={container}
      role="status"
      aria-live="polite"
      aria-atomic="true"
      tabIndex={-1}
      className="flex min-h-40 items-center justify-center gap-2 p-8 text-ink-soft outline-none"
    >
      <Spinner />
      <span ref={label} />
    </div>
  )
}

export function RouteLoadError({
  onRetry,
  focus = false,
}: {
  onRetry: () => void
  focus?: boolean
}) {
  const container = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!focus) return
    container.current?.querySelector<HTMLButtonElement>('button')?.focus()
  }, [focus])

  return (
    <div
      ref={container}
      className="mx-auto flex w-full max-w-(--content-max) flex-col items-start gap-4 p-4 md:p-8"
    >
      <Alert variant="warning">
        <CircleAlert strokeWidth={1.7} aria-hidden />
        <AlertDescription>
          Não foi possível carregar esta tela. Verifique a conexão e tente novamente.
        </AlertDescription>
      </Alert>
      <Button variant="outline" onClick={onRetry}>
        <RotateCw strokeWidth={1.7} aria-hidden />
        Tentar novamente
      </Button>
    </div>
  )
}
