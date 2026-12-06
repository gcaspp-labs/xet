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
import { type FormEvent, useEffect, useState } from 'react'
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

// O × do chamado na fila abre esta janela (#683, spec #681): o último atendimento encerrado do
// mesmo contato, setor e canal WhatsApp, o que a mesclagem faz, e as ações Cancelar chamado e
// Mesclar com este atendimento. Não é mais o cancelamento direto da #395. A janela mostra a
// situação do único lançamento do destino no lugar do resumo por estado do protótipo (#667 fora).
//
// O destino é o que estava na tela quando a janela abriu: se outro atendimento for encerrado com
// ela aberta, o aviso aparece e o cartão não troca; a mesclagem manda esse id, e o backend aceita
// se ele ainda for elegível. Enquanto o robô envia o destino ao 4R, a mesclagem fica bloqueada.

type Situacao = {
  rotulo: string
  tone: 'success' | 'warning' | 'danger' | 'neutral'
  icone: typeof CircleCheck
}

const situacoes: Record<MergeTargetLaunch['status'], Situacao> = {
  launched: { rotulo: 'Lançado', tone: 'success', icone: CircleCheck },
  pending: { rotulo: 'A lançar', tone: 'neutral', icone: Clock },
  failed: { rotulo: 'Erro', tone: 'danger', icone: CircleAlert },
  sending: { rotulo: 'Enviando', tone: 'warning', icone: SendHorizontal },
  none: { rotulo: 'Sem lançamento', tone: 'neutral', icone: CircleSlash },
}

// O chip da situação do lançamento do destino, reaproveitado pela janela de depois de assumir
// (#684). Lançado leva o número, e a data fica na linha abaixo do cartão.
export function MergeTargetLaunchChip({ launch }: { launch: MergeTargetLaunch }) {
  const info = situacoes[launch.status]
  const Icone = info.icone
  return (
    <Badge tone={info.tone}>
      <Icone strokeWidth={1.7} className="size-3" aria-hidden />
      {info.rotulo}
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
  ultimo = false,
}: {
  target: MergeTarget
  ultimo?: boolean
}) {
  const lancado = target.launch.status === 'launched'
  const comErro = target.launch.status === 'failed'
  return (
    <div className="flex items-start gap-2.5 rounded-(--radius-9) border border-line bg-card px-3 py-2.5">
      <div className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-strong">
        <MessagesSquare strokeWidth={1.7} className="size-[17px]" aria-hidden />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mono-num body-strong">{target.protocol}</span>
          {ultimo && <Badge variant="tag">Último encerrado</Badge>}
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
            target.modules.map((modulo) => (
              <Badge key={modulo} variant="tag">
                {modulo}
              </Badge>
            ))
          ) : (
            <Badge variant="tag">Sem módulo</Badge>
          )}
          <MergeTargetLaunchChip launch={target.launch} />
        </div>
        {lancado && (
          <p className="caption text-ink-soft">
            Lançado em{' '}
            <span className="mono-num">
              {target.launch.launchedAt ? formatDateTime(target.launch.launchedAt) : '—'}
            </span>
          </p>
        )}
        {comErro && (
          <p className="caption text-destructive">
            Motivo: {target.launch.errorReason ?? 'o lançamento falhou.'}
          </p>
        )}
      </div>
    </div>
  )
}

const efeitos = (protocolo: string) => [
  `A conversa deste chamado passa para o ${protocolo} e não surge outro atendimento.`,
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
        {efeitos(protocol).map((item) => (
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
  const targets = useMergeTargets(ticket.id, open)
  const merge = useMergeIntoClosed(ticket.id, ticket.sectorId)
  const cancel = useCancelTicket()
  const [etapa, setEtapa] = useState<'mesclar' | 'cancelar'>('mesclar')
  const [motivo, setMotivo] = useState('')
  // O primeiro encerrado e o destino fixado quando a janela abriu; a lista pode recarregar depois
  // (outro atendimento encerrado) sem trocar o cartão.
  const [inicial, setInicial] = useState<{ primeiro: number; destino: MergeTarget } | null>(null)
  const lista = targets.data
  useEffect(() => {
    if (!open || inicial || !lista || lista.length === 0) {
      return
    }
    // A lista chega da API: o destino é fixado quando ela chega, e uma recarga posterior (outro
    // atendimento encerrado) não troca o cartão (#683).
    // eslint-disable-next-line react/set-state-in-effect
    setInicial({ primeiro: lista[0].id, destino: lista[0] })
  }, [open, inicial, lista])
  // O destino é o fixado na abertura, mas os dados dele acompanham a recarga: o robô pode reservar
  // o lançamento com a janela aberta, e a mesclagem precisa bloquear sem fechar e abrir de novo.
  const destino = inicial
    ? (lista?.find((item) => item.id === inicial.destino.id) ?? inicial.destino)
    : null
  const enviando = destino?.launch.status === 'sending'
  const outro =
    inicial && lista && lista.length > 0 && lista[0].id !== inicial.primeiro ? lista[0] : null
  const carregando = targets.isPending
  const semDestino = !carregando && !targets.isError && lista?.length === 0

  const fechar = (aberto: boolean) => {
    if (!aberto) {
      setEtapa('mesclar')
      setMotivo('')
      setInicial(null)
      merge.reset()
      cancel.reset()
    }
    onOpenChange(aberto)
  }

  const mesclar = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!destino || enviando || merge.isPending) {
      return
    }
    merge.mutate(
      { targetTicketId: destino.id, via: 'queue' },
      {
        onSuccess: (resultado) => {
          toast.success('Chamado mesclado')
          fechar(false)
          // A ficha do atendimento que recebeu a conversa abre no lugar da fila.
          void navigate(`/atendimentos/${resultado.id}`)
        },
      },
    )
  }

  const cancelar = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (cancel.isPending) {
      return
    }
    cancel.mutate(
      { ticketId: ticket.id, sectorId: ticket.sectorId, reason: motivo.trim() },
      {
        onSuccess: () => {
          toast.success('Chamado cancelado')
          fechar(false)
        },
      },
    )
  }

  const erro = etapa === 'cancelar' ? cancel.error?.message : merge.error?.message

  return (
    <Dialog
      open={open}
      disablePointerDismissal
      onOpenChange={(aberto, detalhes) => {
        // Janela de ação: o Esc não fecha (interface.md, regra 4). A saída é Fechar ou Voltar.
        if (detalhes.reason === 'escape-key') {
          detalhes.cancel()
          return
        }
        fechar(aberto)
      }}
    >
      <DialogContent
        showCloseButton={false}
        onKeyDown={(event) => event.key === 'Escape' && event.preventDefault()}
      >
        {etapa === 'cancelar' ? (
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
              onSubmit={cancelar}
              noValidate
              className="min-h-0 flex-1 overflow-y-auto"
            >
              <div className="flex flex-col gap-4 px-5 py-[18px]">
                {erro && (
                  <Alert variant="warning">
                    <CircleAlert strokeWidth={1.7} aria-hidden />
                    <AlertDescription>{erro}</AlertDescription>
                  </Alert>
                )}
                <Field>
                  <FieldLabel htmlFor="queue-cancel-reason">Motivo (opcional)</FieldLabel>
                  <Textarea
                    id="queue-cancel-reason"
                    autoFocus
                    maxLength={2000}
                    value={motivo}
                    onChange={(event) => setMotivo(event.target.value)}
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
                  setEtapa('mesclar')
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
              onSubmit={mesclar}
              noValidate
              className="min-h-0 flex-1 overflow-y-auto"
            >
              <div className="flex flex-col gap-4 px-5 py-[18px]">
                {erro && (
                  <Alert variant="warning">
                    <CircleAlert strokeWidth={1.7} aria-hidden />
                    <AlertDescription>{erro}</AlertDescription>
                  </Alert>
                )}
                {carregando && (
                  <p className="caption text-ink-soft">Carregando atendimentos encerrados…</p>
                )}
                {targets.isError && (
                  <Alert variant="warning">
                    <CircleAlert strokeWidth={1.7} aria-hidden />
                    <AlertDescription>{targets.error.message}</AlertDescription>
                  </Alert>
                )}
                {outro && destino && (
                  <Alert variant="warning">
                    <CircleAlert strokeWidth={1.7} aria-hidden />
                    <AlertDescription>
                      Enquanto esta janela estava aberta, outro atendimento de {ticket.contactName}{' '}
                      foi encerrado ({outro.protocol}). O destino continua o {destino.protocol}.
                    </AlertDescription>
                  </Alert>
                )}
                {enviando && (
                  <Alert variant="warning">
                    <SendHorizontal strokeWidth={1.7} aria-hidden />
                    <AlertDescription>
                      Este atendimento está sendo enviado ao 4R agora. Aguarde o envio ao 4R para
                      mesclar.
                    </AlertDescription>
                  </Alert>
                )}
                {semDestino && (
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
                      origem (WhatsApp). Registros por telefone não entram. Você ainda pode cancelar
                      o chamado.
                    </p>
                  </div>
                )}
                {semDestino && (
                  <div className="rounded-(--radius-9) bg-surface-2 px-3 py-2.5">
                    <p className="caption text-ink-soft">
                      O chamado continua na fila se você fechar esta janela. Cancelar o chamado não
                      lança o atendimento nem o reabre.
                    </p>
                  </div>
                )}
                {destino && <MergeTargetCard target={destino} ultimo />}
                {destino && <MergeEffects protocol={destino.protocol} />}
              </div>
            </form>
            <DialogFooter className="flex-wrap">
              <Button variant="ghost" disabled={merge.isPending} onClick={() => fechar(false)}>
                Fechar
              </Button>
              <span className="flex-1" />
              <Button
                variant="destructive"
                disabled={merge.isPending}
                onClick={() => {
                  merge.reset()
                  setEtapa('cancelar')
                }}
              >
                Cancelar chamado
              </Button>
              {destino && (
                <Button
                  type="submit"
                  form="queue-merge-form"
                  disabled={enviando || merge.isPending}
                >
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
