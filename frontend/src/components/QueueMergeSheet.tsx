import {
  Ban,
  Check,
  CircleAlert,
  CircleCheck,
  CircleSlash,
  Clock,
  MessagesSquare,
  SendHorizontal,
} from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'
import {
  type MergeTarget,
  type MergeTargetLaunch,
  useCancelTicket,
  useMergeIntoClosed,
  useMergeTargets,
} from '@/lib/conversation'
import { formatDateTime } from '@/lib/format'
import { clearTicketOutbox } from '@/lib/message-outbox'

// O × do chamado na fila abre esta janela (#683, spec #681): o último atendimento encerrado do
// mesmo contato, setor e canal WhatsApp, o que a mesclagem faz, e as ações Cancelar chamado e
// Mesclar com este atendimento. Não é mais o cancelamento direto da #395. A janela mostra a
// situação do único lançamento do destino no lugar do resumo por estado do protótipo (#667 fora).
//
// O destino é o que estava na tela quando a janela abriu: se outro atendimento for encerrado depois
// dele com a janela aberta, o aviso aparece e o cartão não troca; a mesclagem manda esse id, e o
// backend aceita se ele ainda for elegível. Enquanto o robô envia o destino ao 4R, a mesclagem fica
// bloqueada.

type LaunchStatusInfo = {
  label: string
  tone: 'success' | 'warning' | 'danger' | 'neutral'
  icon: typeof CircleCheck
}

const launchStatuses: Record<MergeTargetLaunch['status'], LaunchStatusInfo> = {
  launched: { label: 'Lançado', tone: 'success', icon: CircleCheck },
  pending: { label: 'A lançar', tone: 'neutral', icon: Clock },
  failed: { label: 'Erro', tone: 'danger', icon: CircleAlert },
  sending: { label: 'Enviando', tone: 'warning', icon: SendHorizontal },
  none: { label: 'Sem lançamento', tone: 'neutral', icon: CircleSlash },
}

// O chip da situação do lançamento do destino, reaproveitado pela janela de depois de assumir
// (#684). Lançado leva o número, e a data fica na linha abaixo do cartão.
export function MergeTargetLaunchChip({ launch }: { launch: MergeTargetLaunch }) {
  const status = launchStatuses[launch.status]
  const Icon = status.icon
  return (
    <Badge tone={status.tone}>
      <Icon strokeWidth={1.7} className="size-3" aria-hidden />
      {status.label}
      {launch.status === 'launched' && launch.legacyNumber && (
        <span className="mono-num">nº {launch.legacyNumber}</span>
      )}
    </Badge>
  )
}

// O cartão do atendimento encerrado que recebe a conversa: protocolo, encerramento, assunto,
// módulos, responsável e a situação do lançamento, para confirmar o destino antes da ação que não
// se desfaz.
export function MergeTargetCard({
  target,
  latest = false,
}: {
  target: MergeTarget
  latest?: boolean
}) {
  const launched = target.launch.status === 'launched'
  const hasError = target.launch.status === 'failed'
  return (
    <div className="flex items-start gap-2.5 rounded-(--radius-9) border border-line bg-card px-3 py-2.5">
      <div className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-strong">
        <MessagesSquare strokeWidth={1.7} className="size-[17px]" aria-hidden />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mono-num body-strong">{target.protocol}</span>
          {latest && <Badge variant="tag">Último encerrado</Badge>}
        </div>
        <p className="caption text-ink-soft">
          Encerrado em{' '}
          <span className="mono-num">
            {target.closedAt ? formatDateTime(target.closedAt) : '—'}
          </span>
          {target.assigneeName ? ` · por ${target.assigneeName}` : ' · sem responsável'}
        </p>
        <p className="body break-words">{target.subject ?? 'Sem assunto'}</p>
        <div className="flex flex-wrap items-center gap-1.5">
          {target.modules.length > 0 ? (
            target.modules.map((module) => (
              <Badge key={module} variant="tag">
                {module}
              </Badge>
            ))
          ) : (
            <Badge variant="tag">Sem módulo</Badge>
          )}
          <MergeTargetLaunchChip launch={target.launch} />
        </div>
        {launched && (
          <p className="caption text-ink-soft">
            Lançado em{' '}
            <span className="mono-num">
              {target.launch.launchedAt ? formatDateTime(target.launch.launchedAt) : '—'}
            </span>
          </p>
        )}
        {hasError && (
          <p className="caption text-destructive">
            Motivo: {target.launch.errorReason ?? 'o lançamento falhou.'}
          </p>
        )}
      </div>
    </div>
  )
}

const effects = (protocol: string) => [
  `A conversa deste chamado passa para o ${protocol} e não surge outro atendimento.`,
  'O atendimento continua encerrado. O fim passa para o momento da mesclagem; o início não muda.',
  'Nada é enviado ao 4R: nem lançamento novo, nem reenvio de lançamento já concluído.',
  'O cliente não recebe nenhuma mensagem automática.',
]

// A lista do que a mesclagem faz, também reaproveitada pela janela de depois de assumir (#684).
export function MergeEffects({ protocol }: { protocol: string }) {
  return (
    <div className="flex flex-col gap-2 rounded-(--radius-9) bg-surface-2 px-3 py-2.5">
      <p className="body-strong">O que vai acontecer</p>
      <ul className="flex flex-col gap-1.5">
        {effects(protocol).map((item) => (
          <li key={item} className="caption flex items-start gap-1.5 text-ink-soft">
            <Check
              strokeWidth={1.7}
              className="mt-0.5 size-[15px] shrink-0 text-success"
              aria-hidden
            />
            <span className="min-w-0 flex-1">{item}</span>
          </li>
        ))}
      </ul>
      <p className="caption flex items-start gap-1.5 text-warning-ink">
        <CircleAlert strokeWidth={1.7} className="mt-0.5 size-[15px] shrink-0" aria-hidden />A
        mesclagem não pode ser desfeita.
      </p>
    </div>
  )
}

export type QueueMergeTicket = {
  id: number
  contactName: string
  sectorId: number
}

// Um atendimento encerrado depois do destino fixado, pelo horário de encerramento. Sem horário dos
// dois lados, não dá para afirmar que foi depois: o aviso não aparece.
const closedAfter = (candidate: MergeTarget, pinned: MergeTarget) =>
  candidate.closedAt !== null &&
  pinned.closedAt !== null &&
  new Date(candidate.closedAt).getTime() > new Date(pinned.closedAt).getTime()

export function QueueMergeSheet({
  ticket,
  open,
  onOpenChange,
}: {
  ticket: QueueMergeTicket
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const navigate = useNavigate()
  const targetsQuery = useMergeTargets(ticket.id, open)
  const merge = useMergeIntoClosed(ticket.id, ticket.sectorId)
  const cancel = useCancelTicket()
  const [step, setStep] = useState<'merge' | 'cancel'>('merge')
  const [reason, setReason] = useState('')
  const targets = targetsQuery.data
  // O destino é fixado no primeiro resultado que chega. A lista pode recarregar com a janela aberta
  // (outro atendimento encerrado, robô reservando o envio), mas o cartão não troca; os dados do
  // mesmo destino acompanham a recarga para o bloqueio do envio aparecer (#683). Ajuste de estado
  // no render, como o resto do app, em vez de setState dentro de um effect.
  const [pinned, setPinned] = useState<MergeTarget | null>(null)
  if (open && pinned === null && targets && targets.length > 0) {
    setPinned(targets[0])
  }
  // O destino é o fixado, com os dados atualizados da recarga quando ele ainda está na lista.
  const target = pinned ? (targets?.find((item) => item.id === pinned.id) ?? pinned) : null
  const sending = target?.launch.status === 'sending'
  // O aviso de outro encerrado só aparece quando o destino fixado continua na lista e o primeiro da
  // recarga foi encerrado depois dele. Se o destino sair da lista por outro motivo, nada de aviso.
  const targetListed = pinned ? (targets?.some((item) => item.id === pinned.id) ?? false) : false
  const first = targets?.[0] ?? null
  const other =
    pinned && targetListed && first && first.id !== pinned.id && closedAfter(first, pinned)
      ? first
      : null
  const loading = targetsQuery.isPending
  const noTarget = !loading && !targetsQuery.isError && targets?.length === 0

  const close = (nextOpen: boolean) => {
    if (!nextOpen) {
      setStep('merge')
      setReason('')
      setPinned(null)
      merge.reset()
      cancel.reset()
    }
    onOpenChange(nextOpen)
  }

  const submitMerge = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!target || sending || merge.isPending) {
      return
    }
    merge.mutate(
      { targetTicketId: target.id, via: 'queue' },
      {
        onSuccess: (result) => {
          toast.success('Chamado mesclado')
          close(false)
          // A ficha do atendimento que recebeu a conversa abre no lugar da fila.
          void navigate(`/atendimentos/${result.id}`)
        },
      },
    )
  }

  const submitCancel = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (cancel.isPending) {
      return
    }
    cancel.mutate(
      { ticketId: ticket.id, sectorId: ticket.sectorId, reason: reason.trim() },
      {
        onSuccess: () => {
          toast.success('Chamado cancelado')
          // O chamado acabou: o que ficou com falha nele não fica guardado no navegador.
          clearTicketOutbox(ticket.id)
          close(false)
        },
      },
    )
  }

  const error = step === 'cancel' ? cancel.error?.message : merge.error?.message

  return (
    <Dialog
      open={open}
      disablePointerDismissal
      onOpenChange={(nextOpen, details) => {
        // Janela de ação: o Esc não fecha (interface.md, regra 4). A saída é Fechar ou Voltar.
        if (details.reason === 'escape-key') {
          details.cancel()
          return
        }
        close(nextOpen)
      }}
    >
      <DialogContent
        showCloseButton={false}
        onKeyDown={(event) => event.key === 'Escape' && event.preventDefault()}
      >
        {step === 'cancel' ? (
          <>
            <DialogHeader>
              <DialogTitle>Cancelar chamado</DialogTitle>
              <DialogDescription>
                Para spam, golpes e engano. O chamado fica no histórico sem lançar o atendimento e
                não é corrigido nem reaberto.
              </DialogDescription>
            </DialogHeader>
            <form
              id="queue-cancel-form"
              onSubmit={submitCancel}
              noValidate
              className="min-h-0 flex-1 overflow-y-auto"
            >
              <div className="flex flex-col gap-4 px-5 py-[18px]">
                {error && (
                  <Alert variant="warning">
                    <CircleAlert strokeWidth={1.7} aria-hidden />
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}
                <Field>
                  <FieldLabel htmlFor="queue-cancel-reason">Motivo (opcional)</FieldLabel>
                  <Textarea
                    id="queue-cancel-reason"
                    autoFocus
                    maxLength={2000}
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                  />
                  <FieldDescription>
                    Sem o motivo, a conversa mostra só quem cancelou e quando.
                  </FieldDescription>
                </Field>
                <p className="caption text-ink-soft">
                  O chamado continua no histórico como Cancelado, sem mesclar nada.
                </p>
              </div>
            </form>
            <DialogFooter>
              <Button
                variant="ghost"
                disabled={cancel.isPending}
                onClick={() => {
                  cancel.reset()
                  setStep('merge')
                }}
              >
                Voltar
              </Button>
              <Button
                type="submit"
                form="queue-cancel-form"
                variant="destructive"
                disabled={cancel.isPending}
              >
                <Ban strokeWidth={1.7} aria-hidden />
                Cancelar chamado
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Mesclar com o último encerrado</DialogTitle>
              <DialogDescription>
                {ticket.contactName} voltou a falar depois do encerramento. Este chamado pode entrar
                no último atendimento encerrado do mesmo contato, setor e origem.
              </DialogDescription>
            </DialogHeader>
            <form
              id="queue-merge-form"
              onSubmit={submitMerge}
              noValidate
              className="min-h-0 flex-1 overflow-y-auto"
            >
              <div className="flex flex-col gap-4 px-5 py-[18px]">
                {error && (
                  <Alert variant="warning">
                    <CircleAlert strokeWidth={1.7} aria-hidden />
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}
                {loading && (
                  <p className="caption text-ink-soft">Carregando atendimentos encerrados…</p>
                )}
                {targetsQuery.isError && (
                  <Alert variant="warning">
                    <CircleAlert strokeWidth={1.7} aria-hidden />
                    <AlertDescription>{targetsQuery.error.message}</AlertDescription>
                  </Alert>
                )}
                {other && target && (
                  <Alert variant="warning">
                    <CircleAlert strokeWidth={1.7} aria-hidden />
                    <AlertDescription>
                      Enquanto esta janela estava aberta, outro atendimento de {ticket.contactName}{' '}
                      foi encerrado ({other.protocol}). O destino continua o {target.protocol}.
                    </AlertDescription>
                  </Alert>
                )}
                {sending && (
                  <Alert variant="warning">
                    <SendHorizontal strokeWidth={1.7} aria-hidden />
                    <AlertDescription>
                      Este atendimento está sendo enviado ao 4R agora. Aguarde o envio ao 4R para
                      mesclar.
                    </AlertDescription>
                  </Alert>
                )}
                {noTarget && (
                  <div className="flex flex-col items-start gap-2 rounded-(--radius-9) border border-line bg-card px-4 py-4">
                    <div className="flex items-center gap-2">
                      <CircleAlert
                        strokeWidth={1.7}
                        className="size-[17px] text-warning"
                        aria-hidden
                      />
                      <p className="body-strong">Nenhum atendimento encerrado para mesclar</p>
                    </div>
                    <p className="caption text-ink-soft">
                      {ticket.contactName} não tem atendimento encerrado neste setor com a mesma
                      origem (WhatsApp). Atendimentos avulsos não entram. Você ainda pode cancelar o
                      chamado.
                    </p>
                  </div>
                )}
                {noTarget && (
                  <div className="rounded-(--radius-9) bg-surface-2 px-3 py-2.5">
                    <p className="caption text-ink-soft">
                      O chamado continua na fila se você fechar esta janela. Cancelar o chamado não
                      lança o atendimento nem o reabre.
                    </p>
                  </div>
                )}
                {target && <MergeTargetCard target={target} latest />}
                {target && <MergeEffects protocol={target.protocol} />}
              </div>
            </form>
            <DialogFooter className="flex-wrap">
              <Button variant="ghost" disabled={merge.isPending} onClick={() => close(false)}>
                Fechar
              </Button>
              <span className="flex-1" />
              <Button
                variant="destructive"
                disabled={merge.isPending}
                onClick={() => {
                  merge.reset()
                  setStep('cancel')
                }}
              >
                Cancelar chamado
              </Button>
              {target && (
                <Button type="submit" form="queue-merge-form" disabled={sending || merge.isPending}>
                  <MessagesSquare strokeWidth={1.7} aria-hidden />
                  Mesclar com este atendimento
                </Button>
              )}
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

// Abertura da janela do × a partir de um chamado da fila: o bloco que Chamados e a lista Fila do
// Dashboard repetiam (chave, aberto, fechar limpando o estado). A #684 reusa.
export function QueueMergeDialog({
  ticket,
  onClose,
}: {
  ticket: QueueMergeTicket | null
  onClose: () => void
}) {
  if (!ticket) {
    return null
  }
  return (
    <QueueMergeSheet
      key={ticket.id}
      ticket={ticket}
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onClose()
        }
      }}
    />
  )
}
