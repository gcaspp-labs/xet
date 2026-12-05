import {
  CheckCircle2,
  History,
  RefreshCw,
  RotateCcw,
  TriangleAlert,
  Upload,
  WifiOff,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { FormDialog } from '@/components/FormDialog'
import { Pagination } from '@/components/Pagination'
import { PageContent, Topbar } from '@/components/Topbar'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyMedia } from '@/components/ui/empty'
import { Field, FieldContent, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useIsMobile } from '@/hooks/use-mobile'
import { formatDate, formatTime } from '@/lib/format'
import { useQueryState } from '@/lib/paging'
import {
  type LegacyLaunchError,
  type LegacyLaunchSettings,
  type LegacyLaunchStatus,
  useEnqueueLegacyLaunchBatch,
  useLegacyLaunchBatchCount,
  useLegacyLaunchSettings,
  useLegacyLaunchStatus,
  useRetryLegacyLaunch,
  useUpdateLegacyLaunchSettings,
} from '@/lib/legacy-launch'
import { cn } from '@/lib/utils'

// Configurações › Sistema legado (spec #410, lote fase 1; protótipo aprovado na
// variante A, seções empilhadas). A chave do lançamento automático (#418) é o
// primeiro cartão; o alerta de pausa (#422) é o topo da página.

// Data do lote no formato da tela, sem passar por fuso: o valor já é AAAA-MM-DD.
const formatDay = (day: string) => day.split('-').reverse().join('/')

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

// Ordinal das tentativas: 1ª, 2ª…
const ordinal = (n: number) => `${n}ª`

// A lista de lançamentos com erro pagina no navegador, de 10 em 10 (exceção à
// regra 7 de interface.md, decidida na #655). A página fica no endereço, como as
// listas do Painel (regra 9).
const pageSize = 10
const pageParam = 'pagina'

function Metrica({
  rotulo,
  valor,
  cor,
}: {
  rotulo: string
  valor: number
  cor: 'success' | 'danger' | 'neutral'
}) {
  return (
    <div className="min-w-0">
      <p className="overline flex items-center gap-1.5 text-ink-faint">
        <span
          className={cn(
            'size-1.5 shrink-0 rounded-full',
            cor === 'success' && 'bg-success',
            cor === 'danger' && 'bg-danger',
            cor === 'neutral' && 'bg-ink-faint',
          )}
          aria-hidden
        />
        {rotulo}
      </p>
      <p className={cn('kpi-value', cor === 'danger' && valor > 0 && 'text-danger')}>{valor}</p>
    </div>
  )
}

function BarraAndamento({
  lancados,
  comErro,
  aLancar,
  total,
}: {
  lancados: number
  comErro: number
  aLancar: number
  total: number
}) {
  const pct = (n: number) => (total > 0 ? `${(n / total) * 100}%` : '0%')
  return (
    <div
      role="img"
      aria-label={`${lancados} lançados, ${comErro} com erro e ${aLancar} a lançar, de ${total}`}
      className="flex h-2 w-full overflow-hidden rounded-(--radius-pill) bg-surface-2"
    >
      <div className="h-full bg-success" style={{ width: pct(lancados) }} />
      <div className="h-full bg-danger" style={{ width: pct(comErro) }} />
    </div>
  )
}

function ContagemDoLote({ since, count }: { since: string; count: number }) {
  if (since === '') {
    return (
      <p className="body text-ink-soft">
        Escolha a data para ver quantos chamados vão entrar no lote.
      </p>
    )
  }
  if (count === 0) {
    return (
      <p className="body text-ink-soft">
        Nenhum chamado encerrado desde {formatDay(since)} está esperando lançamento.
      </p>
    )
  }
  if (count === 1) {
    return (
      <p className="body">
        <strong className="mono-num font-semibold">1</strong> chamado encerrado desde{' '}
        {formatDay(since)} ainda não lançado.
      </p>
    )
  }
  return (
    <p className="body">
      <strong className="mono-num font-semibold">{count}</strong> chamados encerrados desde{' '}
      {formatDay(since)} ainda não lançados.
    </p>
  )
}

function CartaoAutomatico({
  settings,
  loading,
  failed,
  saving,
  error,
  onRetry,
  onChange,
}: {
  settings: LegacyLaunchSettings | undefined
  loading: boolean
  failed: boolean
  saving: boolean
  error: string | undefined
  onRetry: () => void
  onChange: (enabled: boolean) => void
}) {
  const enabled = settings?.automaticEnabled ?? false
  return (
    <Card>
      <CardHeader>
        <CardTitle>Lançamento automático</CardTitle>
        <CardDescription>
          Liga e desliga o lançamento sem deploy. A chave salva assim que você muda.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {loading ? (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-4 w-80 max-w-full" />
          </div>
        ) : failed ? (
          <Alert variant="warning">
            <TriangleAlert strokeWidth={1.7} aria-hidden />
            <AlertDescription className="flex flex-wrap items-center gap-2">
              Não foi possível carregar a chave do lançamento automático.
              <Button variant="outline" size="sm" onClick={onRetry}>
                Tentar de novo
              </Button>
            </AlertDescription>
          </Alert>
        ) : (
          <>
            <Field orientation="horizontal">
              <Switch
                id="legado-automatico"
                checked={enabled}
                disabled={saving}
                onCheckedChange={onChange}
              />
              <FieldContent>
                <FieldLabel htmlFor="legado-automatico">
                  {enabled ? 'Ligado' : 'Desligado'}
                </FieldLabel>
                <FieldDescription>
                  {enabled
                    ? 'Chamados encerrados entram na fila e o robô lança sozinho, de poucos em poucos minutos.'
                    : 'Os chamados encerrados só entram na fila pelo lote. Os que já estão na fila continuam.'}
                </FieldDescription>
              </FieldContent>
            </Field>
            {error && (
              <Alert variant="warning">
                <TriangleAlert strokeWidth={1.7} aria-hidden />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <p className="caption text-ink-faint">
              Os chamados encerrados antes de ligar a chave entram pelo lote.
            </p>
          </>
        )}
      </CardContent>
    </Card>
  )
}

function CartaoLote({
  since,
  onSinceChange,
  count,
  counting,
  countError,
  onCountRetry,
  onUpload,
}: {
  since: string
  onSinceChange: (value: string) => void
  count: number
  counting: boolean
  countError: boolean
  onCountRetry: () => void
  onUpload: () => void
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Lançar em lote</CardTitle>
        <CardDescription>
          Escolha desde quando lançar os chamados que já foram encerrados.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <Field className="w-full sm:w-[calc(190px*var(--text-scale))]">
            <FieldLabel htmlFor="legado-data">Encerrados desde</FieldLabel>
            <Input
              id="legado-data"
              type="date"
              value={since}
              onChange={(event) => onSinceChange(event.target.value)}
            />
          </Field>
          <div className="min-w-0 flex-1 sm:pb-2">
            {countError ? (
              <Alert variant="warning">
                <TriangleAlert strokeWidth={1.7} aria-hidden />
                <AlertDescription className="flex flex-wrap items-center gap-2">
                  Não foi possível contar os chamados.
                  <Button variant="outline" size="sm" onClick={onCountRetry}>
                    Tentar de novo
                  </Button>
                </AlertDescription>
              </Alert>
            ) : counting ? (
              <Skeleton className="h-4 w-64 max-w-full" />
            ) : (
              <ContagemDoLote since={since} count={count} />
            )}
          </div>
        </div>
        <p className="caption text-ink-faint">
          Os chamados já lançados não entram de novo. O lote roda em segundo plano, um lançamento
          por vez.
        </p>
        <Button
          className="self-start"
          disabled={since === '' || count === 0 || counting || countError}
          onClick={onUpload}
        >
          <Upload strokeWidth={1.7} aria-hidden />
          Subir lote
        </Button>
      </CardContent>
    </Card>
  )
}

function CartaoAndamento({
  status,
  loading,
  outdated,
}: {
  status: LegacyLaunchStatus | undefined
  loading: boolean
  outdated: boolean
}) {
  const launched = status?.launched ?? 0
  const comErro = (status?.failed ?? 0) + (status?.waitingRetry ?? 0)
  const aLancar = status?.pending ?? 0
  const total = launched + comErro + aLancar
  const started = total > 0
  const waiting = status?.waitingRetry ?? 0
  // Concluído só quando não sobra nada A lançar nem esperando nova tentativa
  // automática: um erro passageiro ainda vai voltar sozinho.
  const done = aLancar === 0 && waiting === 0
  const waitAttempts = Math.max(1, status?.waitingRetryAttempt ?? 0)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Andamento</CardTitle>
        <CardDescription>
          {outdated
            ? 'Últimos dados recebidos antes da falha de conexão.'
            : started
              ? 'Atualiza sozinho a cada 5 segundos.'
              : 'O lote aparece aqui depois que você confirmar.'}
        </CardDescription>
        {started && !loading && (
          <CardAction>
            <Badge tone={done ? 'success' : 'warning'}>{done ? 'Concluído' : 'Em andamento'}</Badge>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {loading ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-2 w-full" />
            <Skeleton className="h-3 w-56" />
          </div>
        ) : !status && outdated ? (
          <Empty className="py-6">
            <EmptyMedia>
              <WifiOff strokeWidth={1.7} aria-hidden />
            </EmptyMedia>
            <EmptyDescription>Não foi possível carregar o andamento.</EmptyDescription>
          </Empty>
        ) : !started ? (
          <Empty className="py-6">
            <EmptyMedia>
              <History strokeWidth={1.7} aria-hidden />
            </EmptyMedia>
            <EmptyDescription>Nada lançado ainda. Escolha a data e suba um lote.</EmptyDescription>
          </Empty>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-3">
              <Metrica rotulo="Lançado" valor={launched} cor="success" />
              <Metrica rotulo="Erro" valor={comErro} cor="danger" />
              <Metrica rotulo="A lançar" valor={aLancar} cor="neutral" />
            </div>
            <BarraAndamento lancados={launched} comErro={comErro} aLancar={aLancar} total={total} />
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
              <p className="caption text-ink-faint">
                {plural(total, 'chamado no lote', 'chamados no lote')}
              </p>
              {waiting > 0 && (
                <p className="caption flex items-center gap-1.5 text-warning-ink">
                  <RefreshCw strokeWidth={1.7} className="size-[15px]" aria-hidden />
                  {waiting} aguardando nova tentativa automática ({ordinal(waitAttempts)} de{' '}
                  {status?.errors[0]?.maxAttempts ?? 5})
                </p>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}

function Tentativas({ item }: { item: LegacyLaunchError }) {
  if (item.kind === 'mapping_missing') {
    return (
      <>
        <span aria-hidden>—</span>
        <span className="sr-only">Não tentado no legado</span>
      </>
    )
  }
  return <>{item.attempts}</>
}

function CartaoErros({
  errors,
  loaded,
  loading,
  outdated,
  retryingId,
  onRetry,
}: {
  errors: LegacyLaunchError[]
  loaded: boolean
  loading: boolean
  outdated: boolean
  retryingId: number | undefined
  onRetry: (ticketId: number) => void
}) {
  const isMobile = useIsMobile()
  const { params, update } = useQueryState()
  const asked = Math.max(1, Math.trunc(Number(params.get(pageParam))) || 1)
  const totalPages = Math.max(1, Math.ceil(errors.length / pageSize))
  // Página além da última mostra a última; fora isso, a página escolhida se
  // mantém quando o status é atualizado a cada 5 s. Quando um Tentar de novo
  // esvazia a última página, o endereço é corrigido para a anterior, sem nova
  // entrada no histórico (regra 9 de interface.md). A espera de carregar e a
  // consulta que falhou antes do primeiro dado não corrigem nada: a lista ainda
  // não chegou, e a página pedida no endereço fica como está.
  const current = Math.min(asked, totalPages)
  const shown = errors.slice((current - 1) * pageSize, current * pageSize)
  useEffect(() => {
    if (loaded && !loading && asked > totalPages) {
      update({ [pageParam]: totalPages === 1 ? null : String(totalPages) }, true)
    }
  }, [loaded, loading, asked, totalPages, update])
  const tentarLabel = (item: LegacyLaunchError) => `Tentar de novo o protocolo ${item.protocol}`
  return (
    <Card>
      <CardHeader>
        <CardTitle>Lançamentos com erro</CardTitle>
        <CardDescription>
          Corrija o cadastro e clique em Tentar de novo. O chamado volta para A lançar.
        </CardDescription>
      </CardHeader>
      {loading ? (
        <CardContent className="flex flex-col gap-3">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-4 w-64" />
          <Skeleton className="h-4 w-40" />
        </CardContent>
      ) : errors.length === 0 ? (
        <Empty className="py-8">
          <EmptyMedia>
            <CheckCircle2 strokeWidth={1.7} aria-hidden />
          </EmptyMedia>
          <EmptyDescription>
            {outdated ? 'A lista de erros não pôde ser atualizada.' : 'Nenhum lançamento com erro.'}
          </EmptyDescription>
        </Empty>
      ) : (
        <>
          {isMobile ? (
            shown.map((item) => (
              <div
                key={item.ticketId}
                className="flex flex-col gap-2 border-b border-line-soft px-4 py-3 last:border-0"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="mono-num body-strong">{item.protocol}</p>
                    <p className="body">{item.contact}</p>
                    {item.organization && (
                      <p className="caption text-ink-faint">{item.organization}</p>
                    )}
                  </div>
                  <p className="caption shrink-0 text-ink-soft">
                    {item.kind === 'mapping_missing'
                      ? 'Não tentado'
                      : plural(item.attempts, 'tentativa', 'tentativas')}
                  </p>
                </div>
                <p className="body">{item.reason}</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="self-start"
                  aria-label={tentarLabel(item)}
                  disabled={retryingId === item.ticketId}
                  onClick={() => onRetry(item.ticketId)}
                >
                  <RotateCcw strokeWidth={1.7} aria-hidden />
                  Tentar de novo
                </Button>
              </div>
            ))
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Protocolo</TableHead>
                  <TableHead>Contato</TableHead>
                  <TableHead>Motivo</TableHead>
                  <TableHead className="w-24">Tentativas</TableHead>
                  <TableHead className="w-0">
                    <span className="sr-only">Ações</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((item) => (
                  <TableRow key={item.ticketId}>
                    <TableCell className="mono-num align-top whitespace-nowrap">
                      {item.protocol}
                    </TableCell>
                    <TableCell className="align-top">
                      <p className="body-strong">{item.contact}</p>
                      {item.organization && (
                        <p className="caption text-ink-faint">{item.organization}</p>
                      )}
                    </TableCell>
                    <TableCell className="min-w-64 whitespace-normal align-top">
                      {item.reason}
                    </TableCell>
                    <TableCell className="mono-num align-top text-ink-soft">
                      <Tentativas item={item} />
                    </TableCell>
                    <TableCell className="align-top whitespace-nowrap">
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={tentarLabel(item)}
                        disabled={retryingId === item.ticketId}
                        onClick={() => onRetry(item.ticketId)}
                      >
                        <RotateCcw strokeWidth={1.7} aria-hidden />
                        Tentar de novo
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          <Pagination
            page={current}
            pageSize={pageSize}
            total={errors.length}
            noun={['lançamento', 'lançamentos']}
            onPage={(page) => update({ [pageParam]: page === 1 ? null : String(page) })}
          />
        </>
      )}
    </Card>
  )
}

function AlertaRede({ onRetry }: { onRetry: () => void }) {
  return (
    <Alert variant="warning" className="px-4 py-3">
      <WifiOff strokeWidth={1.7} aria-hidden />
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1">
          <AlertTitle className="body-strong">Não foi possível atualizar o lote</AlertTitle>
          <AlertDescription>
            Verifique a conexão com o servidor. Os números abaixo são os últimos recebidos.
          </AlertDescription>
        </div>
        <Button variant="outline" size="sm" className="shrink-0" onClick={onRetry}>
          Tentar de novo
        </Button>
      </div>
    </Alert>
  )
}

// Alerta de pausa (#422): o robô parou de lançar por falhas seguidas, e a fila
// fica parada até o administrador retomar. Nada foi perdido: o que faltava
// continua A lançar.
function AlertaPausa({
  paused,
  resuming,
  onResume,
}: {
  paused: LegacyLaunchStatus['paused'] | undefined
  resuming: boolean
  onResume: () => void
}) {
  if (!paused) {
    return null
  }
  return (
    <Alert variant="warning" className="px-4 py-3">
      <TriangleAlert strokeWidth={1.7} aria-hidden />
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1">
          <AlertTitle className="body-strong">Lançamento pausado</AlertTitle>
          <AlertDescription>
            {paused.reason} em {formatDate(paused.at)} às {formatTime(paused.at)}. Nada foi perdido:
            o que faltava continua A lançar.
          </AlertDescription>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="shrink-0"
          disabled={resuming}
          onClick={onResume}
        >
          Retomar lançamentos
        </Button>
      </div>
    </Alert>
  )
}

export default function LegacyLaunchPage() {
  const [since, setSince] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [retryError, setRetryError] = useState<string>()
  const [settingsError, setSettingsError] = useState<string>()
  const status = useLegacyLaunchStatus()
  const settings = useLegacyLaunchSettings()
  const updateSettings = useUpdateLegacyLaunchSettings()
  const count = useLegacyLaunchBatchCount(since)
  const enqueue = useEnqueueLegacyLaunchBatch()
  const retry = useRetryLegacyLaunch()

  const countValue = count.data?.count ?? 0
  const canUpload = since !== '' && countValue > 0 && !count.isFetching && !count.isError

  const upload = () => {
    enqueue.mutate(
      { since },
      {
        onSuccess: ({ created }) => {
          setConfirming(false)
          toast.success(created === 0 ? 'Nada novo para enviar' : 'Lote enviado')
        },
      },
    )
  }

  const retryLaunch = (ticketId: number) => {
    setRetryError(undefined)
    retry.mutate(ticketId, {
      onSuccess: () => toast.success('Chamado de volta para A lançar'),
      onError: (error) => setRetryError(error.message),
    })
  }

  const toggleAutomatic = (enabled: boolean) => {
    setSettingsError(undefined)
    updateSettings.mutate(
      { automaticEnabled: enabled },
      {
        onSuccess: () =>
          toast.success(
            enabled ? 'Lançamento automático ligado' : 'Lançamento automático desligado',
          ),
        onError: (error) => setSettingsError(error.message),
      },
    )
  }

  const resumeLaunch = () => {
    updateSettings.mutate(
      { resume: true },
      {
        onSuccess: () => toast.success('Lançamentos retomados'),
        onError: (error) => toast.error(error.message),
      },
    )
  }

  return (
    <>
      <Topbar breadcrumb="Configurações" title="Sistema legado" />
      <PageContent>
        {status.isError && <AlertaRede onRetry={() => void status.refetch()} />}
        <AlertaPausa
          paused={status.data?.paused}
          resuming={updateSettings.isPending}
          onResume={resumeLaunch}
        />
        <CartaoAutomatico
          settings={settings.data}
          loading={settings.isPending}
          failed={settings.isError}
          saving={updateSettings.isPending}
          error={settingsError}
          onRetry={() => void settings.refetch()}
          onChange={toggleAutomatic}
        />
        <CartaoLote
          since={since}
          onSinceChange={setSince}
          count={countValue}
          counting={count.isFetching}
          countError={count.isError}
          onCountRetry={() => void count.refetch()}
          onUpload={() => setConfirming(true)}
        />
        <CartaoAndamento
          status={status.data}
          loading={status.isPending}
          outdated={status.isError}
        />
        {retryError && (
          <Alert variant="warning">
            <TriangleAlert strokeWidth={1.7} aria-hidden />
            <AlertDescription>{retryError}</AlertDescription>
          </Alert>
        )}
        <CartaoErros
          errors={status.data?.errors ?? []}
          loaded={status.data !== undefined}
          loading={status.isPending}
          outdated={status.isError}
          retryingId={retry.isPending ? retry.variables : undefined}
          onRetry={retryLaunch}
        />
      </PageContent>

      {confirming && (
        <FormDialog
          open
          onOpenChange={(open) => !open && setConfirming(false)}
          title="Subir lote"
          submitLabel="Subir lote"
          pending={enqueue.isPending}
          error={enqueue.error?.message}
          onSubmit={(event) => {
            event.preventDefault()
            if (canUpload) {
              upload()
            }
          }}
        >
          <div className="flex flex-col gap-3">
            {countValue === 1 ? (
              <p className="body">
                O chamado encerrado desde <strong>{formatDay(since)}</strong> que ainda não foi
                lançado vai entrar na fila do robô.
              </p>
            ) : (
              <p className="body">
                Os <strong className="mono-num font-semibold">{countValue}</strong> chamados
                encerrados desde <strong>{formatDay(since)}</strong> que ainda não foram lançados
                vão entrar na fila do robô.
              </p>
            )}
            <p className="body text-ink-soft">
              O lançamento acontece em segundo plano, um por vez. Acompanhe nesta tela; os chamados
              que já foram lançados não entram de novo.
            </p>
          </div>
        </FormDialog>
      )}
    </>
  )
}
