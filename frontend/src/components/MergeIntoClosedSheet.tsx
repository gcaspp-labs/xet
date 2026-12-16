import { CircleAlert } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { MergeTargetCard, MergeTargetLaunchChip } from '@/components/QueueMergeSheet'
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
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'
import {
  type MergeTarget,
  type MergeTargetLaunch,
  type TicketDetail,
  useMergeIntoClosed,
  useMergeTargets,
} from '@/lib/conversation'
import { formatDateTime, formatElapsed } from '@/lib/format'
import { MAX_TEXT_LENGTH } from '@/lib/limits'
import { clearTicketOutbox } from '@/lib/message-outbox'

function TargetLine({
  target,
  selected,
  last,
  onChoose,
}: {
  target: MergeTarget
  selected: boolean
  last: boolean
  onChoose: () => void
}) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 rounded-(--radius-9) border border-line px-3 py-2.5 has-[:checked]:border-primary has-[:checked]:bg-accent-soft/40">
      <input
        type="radio"
        name="merge-target"
        className="mt-1 size-4 shrink-0 accent-(--accent)"
        checked={selected}
        onChange={onChoose}
      />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="mono-num body-strong">{target.protocol}</span>
          <Badge variant="tag">{target.kind === 'pending' ? 'Pendente' : 'Encerrado'}</Badge>
          {last && <Badge variant="tag">Último</Badge>}
          <span className="mono-num caption ml-auto text-ink-soft">
            {target.kind === 'pending'
              ? target.pendingAt
                ? formatDateTime(target.pendingAt)
                : '—'
              : target.closedAt
                ? formatDateTime(target.closedAt)
                : '—'}
          </span>
        </span>
        {target.kind === 'pending' ? (
          <>
            <span className="body break-words">{target.reason ?? 'Sem motivo'}</span>
            <span className="caption text-ink-faint">
              por {target.pendingByName ?? 'sem responsável'} ·{' '}
              {target.pendingAt ? formatElapsed(target.pendingAt) : '—'}
            </span>
          </>
        ) : (
          <>
            <span className="body break-words">{target.subject ?? 'Sem assunto'}</span>
            <span className="flex flex-wrap items-center gap-1.5">
              {target.modules.length > 0 ? (
                target.modules.map((moduleName) => (
                  <Badge key={moduleName} variant="tag">
                    {moduleName}
                  </Badge>
                ))
              ) : (
                <Badge variant="tag">Sem módulo</Badge>
              )}
              <MergeTargetLaunchChip launch={target.launch} />
              <span className="caption text-ink-faint">
                {target.assigneeName ?? 'Sem responsável'}
              </span>
            </span>
            {target.launch.status === 'launched' && (
              <span className="caption text-ink-soft">
                Lançado em{' '}
                <span className="mono-num">
                  {target.launch.launchedAt ? formatDateTime(target.launch.launchedAt) : '—'}
                </span>
              </span>
            )}
            {target.launch.status === 'failed' && (
              <span className="caption text-destructive">
                Motivo: {target.launch.errorReason ?? 'o lançamento falhou.'}
              </span>
            )}
          </>
        )}
      </span>
    </label>
  )
}

function resolutionNote(launch: MergeTargetLaunch): string {
  switch (launch.status) {
    case 'launched':
      return `Já lançado no 4R${launch.legacyNumber ? ` (nº ${launch.legacyNumber}${launch.launchedAt ? `, em ${formatDateTime(launch.launchedAt)}` : ''})` : ''}. A edição não é reenviada ao 4R.`
    case 'manual':
      return `Lançado manualmente no 4R${launch.legacyNumber ? ` (nº ${launch.legacyNumber})` : ''}. A edição não é reenviada ao 4R.`
    case 'failed':
      return `Erro: ${launch.errorReason ?? 'falha na última tentativa.'} A resolução nova vale para o próximo envio ao 4R.`
    case 'sending':
      return 'O envio ao 4R está em andamento agora. A mesclagem fica bloqueada até o envio terminar.'
    case 'none':
      return 'Sem lançamento no 4R. Este atendimento não vai ao legado, então a edição fica registrada só no XET.'
    default:
      return 'A lançar. A resolução nova vale para o próximo envio ao 4R.'
  }
}

export function MergeIntoClosedSheet({
  ticket,
  open,
  onOpenChange,
}: {
  ticket: TicketDetail
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const navigate = useNavigate()
  const targets = useMergeTargets(ticket.id, open)
  const merge = useMergeIntoClosed(ticket.id, ticket.sector.id)
  const [step, setStep] = useState<'target' | 'question' | 'edit'>('target')
  const [chosen, setChosen] = useState<number | null>(null)
  const [resolution, setResolution] = useState('')
  const [resolutionFor, setResolutionFor] = useState<number | null>(null)
  const [missing, setMissing] = useState(false)
  const targetList = targets.data ?? []
  const selected = targetList.find((item) => item.id === chosen) ?? targetList[0] ?? null
  const sending = selected?.kind === 'closed' && selected.launch.status === 'sending'

  if (open && step !== 'target' && chosen !== null && targets.data && selected?.id !== chosen) {
    setStep('target')
    setChosen(null)
  }

  const changeOpen = (next: boolean) => {
    if (!next) {
      setStep('target')
      setChosen(null)
      setResolution('')
      setResolutionFor(null)
      setMissing(false)
      merge.reset()
    }
    onOpenChange(next)
  }

  const succeeded = (merged: { id: number; status: 'closed' | 'pending' }) => {
    toast.success('Chamado mesclado')
    clearTicketOutbox(ticket.id)
    changeOpen(false)
    void navigate(
      merged.status === 'pending' ? `/chamados/${merged.id}` : `/atendimentos/${merged.id}`,
    )
  }

  const refused = () => {
    void targets.refetch()
  }

  const mergeWithoutEditing = () => {
    if (merge.isPending || selected === null || sending) {
      return
    }
    merge.mutate(
      { targetTicketId: selected.id, targetKind: selected.kind, via: 'assigned' },
      { onSuccess: succeeded, onError: refused },
    )
  }

  const submittedEdit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (merge.isPending || selected === null || sending) {
      return
    }
    if (resolution.trim() === '') {
      setMissing(true)
      return
    }
    setMissing(false)
    merge.mutate(
      { targetTicketId: selected.id, targetKind: selected.kind, via: 'assigned', resolution },
      { onSuccess: succeeded, onError: refused },
    )
  }

  const error = merge.error?.message

  return (
    <Dialog
      open={open}
      disablePointerDismissal
      onOpenChange={(next, details) => {
        if (details.reason === 'escape-key') {
          details.cancel()
          return
        }
        changeOpen(next)
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="w-[640px]"
        onKeyDown={(event) => event.key === 'Escape' && event.preventDefault()}
      >
        {step === 'target' && (
          <>
            <DialogHeader>
              <DialogTitle>Mesclar com atendimento encerrado ou pendente</DialogTitle>
              <DialogDescription>
                Só o responsável pelo chamado pode mesclar. O destino escolhido continua encerrado
                ou pendente, e a conversa deste chamado passa para ele.
              </DialogDescription>
            </DialogHeader>
            <form
              id="merge-target-form"
              onSubmit={(event) => {
                event.preventDefault()
                if (selected === null || sending || merge.isPending) return
                setChosen(selected.id)
                if (selected.kind === 'pending') {
                  merge.mutate(
                    { targetTicketId: selected.id, targetKind: 'pending', via: 'assigned' },
                    { onSuccess: succeeded, onError: refused },
                  )
                  return
                }
                setStep('question')
              }}
              className="min-h-0 flex-1 overflow-y-auto"
            >
              <div className="flex flex-col gap-3 px-5 py-[18px]">
                {error && (
                  <Alert variant="warning">
                    <CircleAlert strokeWidth={1.7} aria-hidden />
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}
                <p className="caption text-ink-soft">
                  Atendimentos encerrados e pendentes de {ticket.contact.name} neste setor e com a
                  mesma origem (WhatsApp). O mais recente vem marcado como último. Atendimentos
                  avulsos não entram.
                </p>
                {targets.isPending ? (
                  <FieldDescription>
                    Carregando atendimentos encerrados ou pendentes…
                  </FieldDescription>
                ) : targetList.length === 0 ? (
                  <FieldDescription>
                    Este contato não tem atendimento encerrado ou pendente para mesclar.
                  </FieldDescription>
                ) : (
                  <fieldset className="flex flex-col gap-2">
                    <legend className="label mb-1 text-ink-soft">Atendimento de destino</legend>
                    {targetList.map((item, index) => (
                      <TargetLine
                        key={item.id}
                        target={item}
                        selected={selected?.id === item.id}
                        last={index === 0}
                        onChoose={() => setChosen(item.id)}
                      />
                    ))}
                  </fieldset>
                )}
                {sending && (
                  <Alert variant="warning">
                    <CircleAlert strokeWidth={1.7} aria-hidden />
                    <AlertDescription>
                      Este atendimento está sendo enviado ao sistema legado agora. Tente mesclar de
                      novo em alguns minutos.
                    </AlertDescription>
                  </Alert>
                )}
                <div className="flex flex-col gap-1 rounded-(--radius-9) bg-surface-2 px-3 py-2.5">
                  <p className="caption text-ink-soft">
                    O último segue a ordem de encerramento ou de quando ficou pendente. Corrigir
                    horários depois não muda essa escolha, e não há limite de tempo para o destino.
                  </p>
                  <p className="caption text-ink-faint">
                    A mesclagem não cria outro atendimento e não pode ser desfeita.
                  </p>
                </div>
              </div>
            </form>
            <DialogFooter>
              <Button variant="ghost" onClick={() => changeOpen(false)}>
                Cancelar
              </Button>
              <Button
                type="submit"
                form="merge-target-form"
                disabled={selected === null || sending || merge.isPending}
              >
                Continuar
              </Button>
            </DialogFooter>
          </>
        )}

        {step === 'question' && selected && selected.kind === 'closed' && (
          <>
            <DialogHeader>
              <DialogTitle>Editar a resolução?</DialogTitle>
              <DialogDescription>
                O atendimento {selected.protocol} continua encerrado, com a resolução atual. Você
                pode editar essa resolução antes de mesclar; nada mais no atendimento muda.
              </DialogDescription>
            </DialogHeader>
            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 py-[18px]">
              {error && (
                <Alert variant="warning">
                  <CircleAlert strokeWidth={1.7} aria-hidden />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              <MergeTargetCard target={selected} latest={selected.id === targetList[0]?.id} />
              <div className="flex flex-col gap-1.5 rounded-(--radius-9) bg-surface-2 px-3 py-2.5">
                <p className="body-strong">O que a edição muda</p>
                <p className="caption text-ink-soft">
                  Só a resolução. Assunto, módulos, órgão e horários ficam como estão.
                </p>
                <p className="caption text-ink-soft">
                  Você pode editar mesmo sem ter sido o responsável pelo atendimento anterior. A
                  auditoria registra quem alterou, quando e o valor anterior.
                </p>
                <p className="caption text-ink-faint">
                  Nada é reenviado ao 4R e o cliente não recebe mensagem.
                </p>
              </div>
            </div>
            <DialogFooter className="flex-wrap">
              <Button variant="ghost" disabled={merge.isPending} onClick={() => changeOpen(false)}>
                Cancelar
              </Button>
              <span className="flex-1" />
              <Button
                variant="outline"
                disabled={sending || merge.isPending}
                onClick={mergeWithoutEditing}
              >
                Mesclar sem editar
              </Button>
              <Button
                disabled={sending || merge.isPending}
                onClick={() => {
                  if (resolutionFor !== selected.id) {
                    setResolution(selected.resolution ?? '')
                    setResolutionFor(selected.id)
                  }
                  setMissing(false)
                  setStep('edit')
                }}
              >
                Editar resolução
              </Button>
            </DialogFooter>
          </>
        )}

        {step === 'edit' && selected && (
          <>
            <DialogHeader>
              <DialogTitle>Editar a resolução</DialogTitle>
              <DialogDescription>
                O atendimento {selected.protocol} continua encerrado. Só a resolução muda; assunto,
                módulos, órgão e horários ficam como estão.
              </DialogDescription>
            </DialogHeader>
            <form
              id="merge-edit-form"
              onSubmit={submittedEdit}
              noValidate
              className="min-h-0 flex-1 overflow-y-auto"
            >
              <div className="flex flex-col gap-3 px-5 py-[18px]">
                {error && (
                  <Alert variant="warning">
                    <CircleAlert strokeWidth={1.7} aria-hidden />
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}
                <div className="flex flex-wrap items-center gap-2 rounded-(--radius-9) border border-line bg-card px-3 py-2">
                  <span className="caption text-ink-soft">Destino</span>
                  <span className="mono-num body-strong">{selected.protocol}</span>
                  <span className="mono-num caption text-ink-soft">
                    {selected.closedAt ? formatDateTime(selected.closedAt) : '—'}
                  </span>
                  <span className="ml-auto">
                    <Badge tone="success">Encerrado</Badge>
                  </span>
                </div>
                <Field data-invalid={missing}>
                  <FieldLabel htmlFor="merge-edit-resolution">Resolução do atendimento</FieldLabel>
                  <Textarea
                    id="merge-edit-resolution"
                    rows={3}
                    maxLength={MAX_TEXT_LENGTH}
                    aria-invalid={missing}
                    value={resolution}
                    onChange={(event) => {
                      setResolution(event.target.value)
                      if (missing) setMissing(false)
                    }}
                  />
                  {missing ? (
                    <FieldError>Preencha a resolução.</FieldError>
                  ) : (
                    <FieldDescription>
                      A resolução atual deste atendimento. Se ela ficar igual, a mesclagem conta
                      como sem edição e nenhuma alteração é registrada.
                    </FieldDescription>
                  )}
                </Field>
                <div className="flex flex-col gap-1.5 rounded-(--radius-9) bg-surface-2 px-3 py-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="body-strong">Situação no 4R</p>
                    <MergeTargetLaunchChip launch={selected.launch} />
                  </div>
                  <p className="caption text-ink-soft">{resolutionNote(selected.launch)}</p>
                </div>
              </div>
            </form>
            <DialogFooter className="flex-wrap">
              <Button variant="ghost" disabled={merge.isPending} onClick={() => changeOpen(false)}>
                Cancelar
              </Button>
              <span className="flex-1" />
              <Button
                variant="outline"
                disabled={sending || merge.isPending}
                onClick={mergeWithoutEditing}
              >
                Mesclar sem editar
              </Button>
              <Button type="submit" form="merge-edit-form" disabled={sending || merge.isPending}>
                Mesclar e editar a resolução
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
