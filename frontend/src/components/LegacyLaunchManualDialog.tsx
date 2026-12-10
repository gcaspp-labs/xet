import { TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { FormDialog } from '@/components/FormDialog'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { ApiError } from '@/lib/api'
import { useMarkLegacyLaunchManual, useUnmarkLegacyLaunchManual } from '@/lib/legacy-launch'

// The same dialog marks Lançado manualmente in the Atendimentos list and in the
// error list of Configurações › Sistema legado, without a variation per screen.
export type LegacyLaunchManualTarget = {
  ticketId: number
  protocol: string
  contact: string
}

type LegacyLaunchManualDialogProps = {
  target: LegacyLaunchManualTarget | null
  onOpenChange: (open: boolean) => void
  onError: (message: string, target: LegacyLaunchManualTarget) => void
  onSuccess?: (target: LegacyLaunchManualTarget) => void
}

function errorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : 'Erro inesperado. Tente novamente.'
}

export function MarkLegacyLaunchManualDialog({
  target,
  onOpenChange,
  onError,
  onSuccess,
}: LegacyLaunchManualDialogProps) {
  const [number, setNumber] = useState('')
  const mark = useMarkLegacyLaunchManual()

  function close() {
    if (mark.isPending) {
      return
    }
    setNumber('')
    onOpenChange(false)
  }

  return (
    <FormDialog
      open={target !== null}
      onOpenChange={(open) => (open ? undefined : close())}
      title="Lançado manualmente"
      description={target ? `${target.protocol} · ${target.contact}` : undefined}
      submitLabel="Marcar como lançado"
      pending={mark.isPending}
      onSubmit={(event) => {
        event.preventDefault()
        if (!target) {
          return
        }
        const legacyNumber = number.trim()
        mark.mutate(
          {
            ticketId: target.ticketId,
            legacyNumber: legacyNumber === '' ? undefined : legacyNumber,
          },
          {
            onSuccess: () => {
              setNumber('')
              onOpenChange(false)
              toast.success('Chamado marcado como Lançado manualmente')
              onSuccess?.(target)
            },
            onError: (error) => {
              setNumber('')
              onOpenChange(false)
              onError(errorMessage(error), target)
            },
          },
        )
      }}
    >
      <p className="body">
        O chamado sai da esteira do robô e do lote, e não será lançado de novo. O Andamento passa a
        contar este chamado junto com os lançados.
      </p>
      <Field>
        <FieldLabel htmlFor="legacy-launch-manual-number">Número no 4R (opcional)</FieldLabel>
        <Input
          id="legacy-launch-manual-number"
          value={number}
          onChange={(event) => setNumber(event.target.value)}
          placeholder="Ex.: 004821"
          inputMode="numeric"
        />
        <FieldDescription>
          Se você já lançou no 4R e tem o número do atendimento, informe. Pode ficar em branco.
        </FieldDescription>
      </Field>
    </FormDialog>
  )
}

export function UndoLegacyLaunchManualDialog({
  target,
  onOpenChange,
  onError,
}: LegacyLaunchManualDialogProps) {
  const unmark = useUnmarkLegacyLaunchManual()

  function close() {
    if (unmark.isPending) {
      return
    }
    onOpenChange(false)
  }

  return (
    <FormDialog
      open={target !== null}
      onOpenChange={(open) => (open ? undefined : close())}
      title="Desfazer Lançado manualmente"
      description={target ? `${target.protocol} · ${target.contact}` : undefined}
      submitLabel="Voltar para Não enviado"
      pending={unmark.isPending}
      onSubmit={(event) => {
        event.preventDefault()
        if (!target) {
          return
        }
        unmark.mutate(target.ticketId, {
          onSuccess: () => {
            onOpenChange(false)
            toast.success('Lançado manualmente desfeito')
          },
          onError: (error) => {
            onOpenChange(false)
            onError(errorMessage(error), target)
          },
        })
      }}
    >
      <p className="body">
        O chamado volta para Não enviado. Ele pode entrar no lote de novo e o robô pode lançá-lo no
        4R.
      </p>
      <Alert variant="warning">
        <TriangleAlert strokeWidth={1.7} aria-hidden />
        <AlertDescription>
          Só desfaça se o atendimento não foi lançado no 4R. O sistema não confere o 4R.
        </AlertDescription>
      </Alert>
    </FormDialog>
  )
}
