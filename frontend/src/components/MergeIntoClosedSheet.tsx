import { CircleAlert, CircleCheck, CircleSlash, Clock, SendHorizontal } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { FormDialog } from '@/components/FormDialog'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { FieldDescription } from '@/components/ui/field'
import {
  type MergeTarget,
  type MergeTargetLaunch,
  type TicketDetail,
  useMergeIntoClosed,
  useMergeTargets,
} from '@/lib/conversation'
import { formatDateTime } from '@/lib/format'

// Situação do lançamento do destino como a lista a mostra (#684, spec #681): a mesma leitura da
// janela da Fila, inclusive para o atendente, que na ficha não veria o lançamento.
const launchStatuses: Record<
  MergeTargetLaunch['status'],
  { label: string; tone: 'success' | 'warning' | 'danger' | 'neutral'; icon: typeof CircleCheck }
> = {
  launched: { label: 'Lançado', tone: 'success', icon: CircleCheck },
  pending: { label: 'A lançar', tone: 'neutral', icon: Clock },
  failed: { label: 'Erro', tone: 'danger', icon: CircleAlert },
  sending: { label: 'Enviando', tone: 'warning', icon: SendHorizontal },
  none: { label: 'Sem lançamento', tone: 'neutral', icon: CircleSlash },
}

function LaunchChip({ launch }: { launch: MergeTargetLaunch }) {
  const info = launchStatuses[launch.status]
  const Icon = info.icon
  return (
    <Badge tone={info.tone}>
      <Icon strokeWidth={1.7} className="size-3" aria-hidden />
      {info.label}
      {launch.status === 'launched' && launch.legacyNumber && (
        <span className="mono-num">nº {launch.legacyNumber}</span>
      )}
    </Badge>
  )
}

// Uma linha da escolha: protocolo, encerramento, assunto, módulos, situação do lançamento e
// responsável, como o protótipo A revisado (653-36/653-37).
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
          {last && <Badge variant="tag">Último encerrado</Badge>}
          <span className="mono-num caption ml-auto text-ink-soft">
            {target.closedAt ? formatDateTime(target.closedAt) : '—'}
          </span>
        </span>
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
          <LaunchChip launch={target.launch} />
          <span className="caption text-ink-faint">{target.assigneeName ?? 'Sem responsável'}</span>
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
      </span>
    </label>
  )
}

// Janela "Mesclar em encerrado" do chamado em atendimento (#684, spec #681): o responsável escolhe
// um atendimento encerrado do mesmo contato, setor e canal WhatsApp, com o último já marcado, e a
// conversa deste chamado passa para ele. Nesta etapa a janela mescla sem editar a resolução; o
// backend confere de novo quem pode mesclar, se o destino continua elegível e se o robô não o
// reservou.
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
  const [chosen, setChosen] = useState<number | null>(null)
  const targetList = targets.data ?? []
  // O último encerrado (o primeiro da API) vem marcado; uma escolha que sumiu da lista dá lugar a
  // ele de novo.
  const selected = targetList.find((item) => item.id === chosen)?.id ?? targetList[0]?.id ?? null
  const sending = targetList.find((item) => item.id === selected)?.launch.status === 'sending'

  const changeOpen = (next: boolean) => {
    if (!next) {
      setChosen(null)
      merge.reset()
    }
    onOpenChange(next)
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (merge.isPending || selected === null || sending) {
      return
    }
    merge.mutate(
      { targetTicketId: selected, via: 'assigned' },
      {
        onSuccess: (merged) => {
          toast.success('Chamado mesclado')
          changeOpen(false)
          // A ficha do atendimento que recebeu a conversa abre no lugar do chamado.
          void navigate(`/atendimentos/${merged.id}`)
        },
        // A recusa pode ser o destino que deixou de valer (enviado ao 4R, corrigido, mesclado): a
        // lista recarrega para a escolha mostrar o estado de agora, como a janela do pendente.
        onError: () => {
          void targets.refetch()
        },
      },
    )
  }

  return (
    <FormDialog
      locked
      open={open}
      onOpenChange={changeOpen}
      title="Mesclar com atendimento encerrado"
      description="Só o responsável pelo chamado pode mesclar. O atendimento escolhido continua encerrado, e a conversa deste chamado passa para ele."
      submitLabel="Mesclar"
      pending={merge.isPending}
      submitDisabled={selected === null || sending}
      error={merge.error?.message}
      onSubmit={submit}
    >
      <p className="caption text-ink-soft">
        Atendimentos encerrados de {ticket.contact.name} neste setor e com a mesma origem
        (WhatsApp). O último encerrado vem marcado. Registros por telefone não entram.
      </p>
      {targets.isPending ? (
        <FieldDescription>Carregando atendimentos encerrados…</FieldDescription>
      ) : targetList.length === 0 ? (
        <FieldDescription>
          Este contato não tem atendimento encerrado para mesclar.
        </FieldDescription>
      ) : (
        <fieldset className="flex flex-col gap-2">
          <legend className="label mb-1 text-ink-soft">Atendimento de destino</legend>
          {targetList.map((item, index) => (
            <TargetLine
              key={item.id}
              target={item}
              selected={selected === item.id}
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
            Este atendimento está sendo enviado ao sistema legado agora. Tente mesclar de novo em
            alguns minutos.
          </AlertDescription>
        </Alert>
      )}
      <div className="flex flex-col gap-1 rounded-(--radius-9) bg-surface-2 px-3 py-2.5">
        <p className="caption text-ink-soft">
          O último segue a ordem de encerramento. Corrigir horários depois não muda essa escolha, e
          não há limite de tempo para o destino.
        </p>
        <p className="caption text-ink-faint">
          A mesclagem não cria outro atendimento e não pode ser desfeita.
        </p>
      </div>
    </FormDialog>
  )
}
