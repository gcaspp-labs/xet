import { CircleAlert, LoaderCircle, RotateCw } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

export function RouteLoading() {
  return (
    <div
      role="status"
      className="flex min-h-40 items-center justify-center gap-2 p-8 text-ink-soft"
    >
      <LoaderCircle className="size-4 animate-spin" strokeWidth={1.7} aria-hidden />
      <span>Carregando…</span>
    </div>
  )
}

export function RouteLoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="mx-auto flex w-full max-w-(--content-max) flex-col items-start gap-4 p-4 md:p-8">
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
