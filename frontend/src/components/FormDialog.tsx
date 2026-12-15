import { cn } from 'cn'
import { TriangleAlert } from 'lucide-react'
import { type FormEventHandler, type ReactNode, useEffect, useId, useRef } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { FieldGroup } from '@/components/ui/field'

export type FormQuestion = {
  id?: string
  body: ReactNode
  onBack: () => void
  onSkip: () => void
  onConfirm: () => void
}

export function FormDialog({
  open,
  onOpenChange,
  title,
  description,
  submitLabel,
  cancelLabel = 'Cancelar',
  pending,
  submitDisabled = false,
  error,
  onSubmit,
  children,
  extra,
  back,
  locked = false,
  wide = false,
  question,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  submitLabel?: string
  cancelLabel?: string
  pending: boolean
  submitDisabled?: boolean
  error?: string
  onSubmit: FormEventHandler<HTMLFormElement>
  children: ReactNode
  extra?: ReactNode
  back?: { label: string; onClick: () => void }
  locked?: boolean
  wide?: boolean
  question?: FormQuestion | null
}) {
  const formId = useId()
  const questionRef = useRef<HTMLDivElement>(null)
  const asking = !!question
  const questionId = question ? (question.id ?? 'question') : null
  useEffect(() => {
    if (questionId) {
      questionRef.current?.focus()
    }
  }, [questionId])
  return (
    <Dialog
      open={open}
      disablePointerDismissal={locked}
      onOpenChange={(next, details) => {
        if (locked && details.reason === 'escape-key') {
          details.cancel()
          return
        }
        onOpenChange(next)
      }}
    >
      <DialogContent
        className={cn(wide && 'w-[min(720px,92vw)] max-w-[92vw]')}
        showCloseButton={!locked}
        onKeyDown={(event) => locked && event.key === 'Escape' && event.preventDefault()}
      >
        <DialogHeader className={locked ? undefined : 'pr-12'}>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <div data-slot="dialog-body" className="min-h-0 flex-1 overflow-y-auto">
          {question && (
            <div
              ref={questionRef}
              tabIndex={-1}
              data-slot="form-question"
              className="flex flex-col gap-3 px-5 py-[18px] outline-none"
            >
              {question.body}
            </div>
          )}
          <form
            id={formId}
            onSubmit={onSubmit}
            noValidate
            hidden={asking}
            className="px-5 py-[18px]"
          >
            <FieldGroup className="gap-[15px]">
              {error && (
                <Alert variant="warning">
                  <TriangleAlert strokeWidth={1.7} aria-hidden />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              {children}
            </FieldGroup>
          </form>
          {!asking && extra}
        </div>
        {question ? (
          <DialogFooter>
            <Button variant="ghost" disabled={pending} onClick={question.onBack}>
              Voltar
            </Button>
            <Button variant="outline" disabled={pending} onClick={question.onSkip}>
              Não adicionar
            </Button>
            <Button disabled={pending} onClick={question.onConfirm}>
              Adicionar
            </Button>
          </DialogFooter>
        ) : (
          <DialogFooter>
            {back && (
              <Button variant="ghost" disabled={pending} onClick={back.onClick}>
                {back.label}
              </Button>
            )}
            <DialogClose render={<Button variant="ghost" />}>{cancelLabel}</DialogClose>
            {submitLabel && (
              <Button type="submit" form={formId} disabled={pending || submitDisabled}>
                {submitLabel}
              </Button>
            )}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}
