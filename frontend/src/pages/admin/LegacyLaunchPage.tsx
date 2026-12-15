import {
  CheckCircle2,
  History,
  ListPlus,
  RefreshCw,
  RotateCcw,
  TriangleAlert,
  Upload,
  WifiOff,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { ColumnFilterMenu, TextFilterContent } from '@/components/ColumnFilter'
import {
  type ColumnFilterConfig,
  ColumnFilterToolbar,
  MobileColumnFilterPanel,
} from '@/components/ColumnFilterControls'
import { FormDialog } from '@/components/FormDialog'
import {
  type LegacyLaunchManualTarget,
  MarkLegacyLaunchManualDialog,
} from '@/components/LegacyLaunchManualDialog'
import { Pagination } from '@/components/Pagination'
import { TableEmptyRow } from '@/components/TableEmptyRow'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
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
import { useSectors } from '@/lib/admin'
import { type Role, useCurrentUser } from '@/lib/auth'
import { formatDate, formatTime } from '@/lib/format'
import {
  cloneLegacyLaunchErrorFilterValues,
  emptyLegacyLaunchErrorFilterValues,
  filterLegacyLaunchErrors,
  isLegacyLaunchErrorFilterActive,
  type LegacyLaunchError,
  type LegacyLaunchErrorColumnKey,
  type LegacyLaunchErrorFilterValues,
  legacyLaunchErrorColumnLabels,
  legacyLaunchErrorFilterColumns,
  legacyLaunchErrorFilterTagText,
  type LegacyLaunchFilterUser,
  type LegacyLaunchSettings,
  type LegacyLaunchStatus,
  useEnqueueLegacyLaunchBatch,
  useLegacyLaunchBatchCount,
  useLegacyLaunchErrorFilters,
  useLegacyLaunchFilterUsers,
  useLegacyLaunchSettings,
  useLegacyLaunchStatus,
  useRetryLegacyLaunch,
  useUpdateLegacyLaunchSettings,
} from '@/lib/legacy-launch'
import { defaultPageSize, parsePageSize, positiveId, useQueryState } from '@/lib/paging'
import { cn } from '@/lib/utils'

const formatDay = (day: string) => day.split('-').reverse().join('/')

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

const ordinal = (n: number) => `${n}ª`

const pageParam = 'pagina'
const filterParam = 'usuario'

type LegacyLaunchRefusal = { ticketId: number; message: string }

function Metric({
  label,
  value,
  tone,
}: {
  label: string
  value: number
  tone: 'success' | 'danger' | 'neutral'
}) {
  return (
    <div className="min-w-0">
      <p className="overline flex items-center gap-1.5 text-ink-faint">
        <span
          className={cn(
            'size-1.5 shrink-0 rounded-full',
            tone === 'success' && 'bg-success',
            tone === 'danger' && 'bg-danger',
            tone === 'neutral' && 'bg-ink-faint',
          )}
          aria-hidden
        />
        {label}
      </p>
      <p className={cn('kpi-value', tone === 'danger' && value > 0 && 'text-danger')}>{value}</p>
    </div>
  )
}

function ProgressBar({
  launched,
  withError,
  queued,
  total,
}: {
  launched: number
  withError: number
  queued: number
  total: number
}) {
  const pct = (n: number) => (total > 0 ? `${(n / total) * 100}%` : '0%')
  return (
    <div
      role="img"
      aria-label={`${launched} lançados, ${withError} com erro e ${queued} na fila, de ${total}`}
      className="flex h-2 w-full overflow-hidden rounded-(--radius-pill) bg-surface-2"
    >
      <div className="h-full bg-success" style={{ width: pct(launched) }} />
      <div className="h-full bg-danger" style={{ width: pct(withError) }} />
    </div>
  )
}

function UserFilter({
  isAttendant,
  users,
  chosen,
  onChange,
}: {
  isAttendant: boolean
  users: LegacyLaunchFilterUser[]
  chosen: number | undefined
  onChange: (userId: number | undefined) => void
}) {
  if (isAttendant) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className="label text-ink-soft">Quem encerrou</span>
        <Badge tone="neutral">Meus chamados</Badge>
      </div>
    )
  }
  const items = [{ value: 'all', label: 'Todos os usuários' }].concat(
    users.map((item) => ({
      value: String(item.id),
      label: item.active ? item.name : `${item.name} (inativo)`,
    })),
  )
  return (
    <Field className="w-full">
      <FieldLabel htmlFor="legado-quem-encerrou">Quem encerrou</FieldLabel>
      <Select
        items={items}
        value={chosen === undefined ? 'all' : String(chosen)}
        onValueChange={(next) => next && onChange(next === 'all' ? undefined : Number(next))}
      >
        <SelectTrigger id="legado-quem-encerrou">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  )
}

function BatchCount({ since, count, scope }: { since: string; count: number; scope: string }) {
  if (since === '') {
    return (
      <p className="body text-ink-soft">
        Escolha a data para ver quantos chamados vão entrar no lote.
      </p>
    )
  }
  if (count === 0) {
    return (
      <div>
        <p className="body text-ink-soft">
          Nenhum chamado encerrado desde {formatDay(since)} está esperando lançamento.
        </p>
        <p className="caption mt-1 text-ink-faint">{scope}</p>
      </div>
    )
  }
  if (count === 1) {
    return (
      <div>
        <p className="body">
          <strong className="mono-num font-semibold">1</strong> chamado encerrado desde{' '}
          {formatDay(since)} ainda não lançado.
        </p>
        <p className="caption mt-1 text-ink-faint">{scope}</p>
      </div>
    )
  }
  return (
    <div>
      <p className="body">
        <strong className="mono-num font-semibold">{count}</strong> chamados encerrados desde{' '}
        {formatDay(since)} ainda não lançados.
      </p>
      <p className="caption mt-1 text-ink-faint">{scope}</p>
    </div>
  )
}

function AutomaticCard({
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

function BatchPanel({
  since,
  onSinceChange,
  count,
  counting,
  countError,
  scope,
  onCountRetry,
  onUpload,
}: {
  since: string
  onSinceChange: (value: string) => void
  count: number
  counting: boolean
  countError: boolean
  scope: string
  onCountRetry: () => void
  onUpload: () => void
}) {
  return (
    <>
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
            <BatchCount since={since} count={count} scope={scope} />
          )}
        </div>
      </div>
      <p className="caption text-ink-faint">
        Os chamados já lançados não entram de novo. O lote roda em segundo plano, um lançamento por
        vez.
      </p>
      <Button
        className="self-start"
        disabled={since === '' || count === 0 || counting || countError}
        onClick={onUpload}
      >
        <Upload strokeWidth={1.7} aria-hidden />
        Subir lote
      </Button>
    </>
  )
}

function ProgressPanel({
  status,
  loading,
  outdated,
}: {
  status: LegacyLaunchStatus | undefined
  loading: boolean
  outdated: boolean
}) {
  const launched = status?.launched ?? 0
  const withError = (status?.failed ?? 0) + (status?.waitingRetry ?? 0)
  const queued = status?.pending ?? 0
  const total = launched + withError + queued
  const started = total > 0
  const waiting = status?.waitingRetry ?? 0
  const done = queued === 0 && waiting === 0
  const waitAttempts = Math.max(1, status?.waitingRetryAttempt ?? 0)

  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="title-panel">Andamento</p>
          <p className="caption text-ink-soft">
            {outdated
              ? 'Últimos dados recebidos antes da falha de conexão.'
              : started
                ? 'Atualiza sozinho a cada 5 segundos.'
                : 'O lote aparece aqui depois que você confirmar.'}
          </p>
        </div>
        {started && !loading && (
          <Badge tone={done ? 'success' : 'warning'}>{done ? 'Concluído' : 'Em andamento'}</Badge>
        )}
      </div>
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
            <Metric label="Lançado" value={launched} tone="success" />
            <Metric label="Erro" value={withError} tone="danger" />
            <Metric label="Na fila" value={queued} tone="neutral" />
          </div>
          <ProgressBar launched={launched} withError={withError} queued={queued} total={total} />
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
          <p className="caption text-ink-faint">
            Lançado inclui os marcados como Lançado manualmente, que saem da esteira do robô.
          </p>
        </>
      )}
    </>
  )
}

function Attempts({ item }: { item: LegacyLaunchError }) {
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

function ErrorsCard({
  errors,
  loading,
  outdated,
  canRetry,
  retryingId,
  onRetry,
  onMarkManual,
}: {
  errors: LegacyLaunchError[]
  loading: boolean
  outdated: boolean
  canRetry: boolean
  retryingId: number | undefined
  onRetry: (ticketId: number) => void
  onMarkManual: (item: LegacyLaunchError) => void
}) {
  const isMobile = useIsMobile()
  const { params, update } = useQueryState()
  const filter = useLegacyLaunchErrorFilters()
  const [panelOpen, setPanelOpen] = useState(false)
  const asked = Math.max(1, Math.trunc(Number(params.get(pageParam))) || 1)
  const pageSize = parsePageSize(params.get('tamanho'))
  const filtered = filterLegacyLaunchErrors(errors, filter.values)
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const current = Math.min(asked, totalPages)
  const shown = filtered.slice((current - 1) * pageSize, current * pageSize)
  const activeCount = legacyLaunchErrorFilterColumns.filter((column) =>
    isLegacyLaunchErrorFilterActive(column, filter.values),
  ).length
  const filterConfig: ColumnFilterConfig<
    LegacyLaunchErrorColumnKey,
    LegacyLaunchErrorFilterValues,
    undefined
  > = {
    columns: legacyLaunchErrorFilterColumns,
    sortableColumns: [],
    labels: legacyLaunchErrorColumnLabels,
    isActive: isLegacyLaunchErrorFilterActive,
    tagText: (column, values) => legacyLaunchErrorFilterTagText(column, values),
    useLookups: () => undefined,
    empty: emptyLegacyLaunchErrorFilterValues,
    clone: cloneLegacyLaunchErrorFilterValues,
    renderFields: (column, values, onChange) => (
      <TextFilterContent
        placeholder={column === 'protocolo' ? 'Parte do protocolo' : 'Parte do contato'}
        value={column === 'protocolo' ? values.protocol : values.contact}
        onChange={(value) =>
          onChange(
            column === 'protocolo' ? { ...values, protocol: value } : { ...values, contact: value },
          )
        }
      />
    ),
  }
  const retryLabel = (item: LegacyLaunchError) => `Tentar de novo o protocolo ${item.protocol}`
  const manualLabel = (item: LegacyLaunchError) =>
    `Lançado manualmente o protocolo ${item.protocol}`
  const actions = (item: LegacyLaunchError) => (
    <div className="flex flex-wrap items-center gap-1 sm:flex-nowrap">
      {canRetry && (
        <Button
          variant="ghost"
          size="sm"
          aria-label={retryLabel(item)}
          disabled={retryingId === item.ticketId}
          onClick={() => onRetry(item.ticketId)}
        >
          <RotateCcw strokeWidth={1.7} aria-hidden />
          Tentar de novo
        </Button>
      )}
      <Button
        variant="outline"
        size="sm"
        aria-label={manualLabel(item)}
        onClick={() => onMarkManual(item)}
      >
        <ListPlus strokeWidth={1.7} aria-hidden />
        Lançado manualmente
      </Button>
    </div>
  )
  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Lançamentos com erro</CardTitle>
          <CardDescription>
            {canRetry
              ? 'Corrija o cadastro e clique em Tentar de novo. O chamado volta para Na fila. Ou marque Lançado manualmente se você já lançou no 4R.'
              : 'Estes chamados ainda não foram lançados. Se você já lançou no 4R, marque Lançado manualmente. O supervisor resolve os erros de cadastro.'}
          </CardDescription>
        </CardHeader>
        {!loading && (isMobile || activeCount > 0) && (
          <div className="px-4 pt-3">
            <ColumnFilterToolbar
              config={filterConfig}
              values={filter.values}
              isMobile={isMobile}
              onOpenPanel={() => setPanelOpen(true)}
              onClearFilter={filter.clearFilter}
              onClearAll={filter.clearAll}
            />
          </div>
        )}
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
              {outdated
                ? 'A lista de erros não pôde ser atualizada.'
                : 'Nenhum lançamento com erro.'}
            </EmptyDescription>
          </Empty>
        ) : (
          <>
            {isMobile ? (
              shown.length === 0 ? (
                <p className="body px-4 py-8 text-center text-ink-faint">
                  Nenhum lançamento encontrado.
                </p>
              ) : (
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
                        <p className="caption text-ink-faint">Encerrado por {item.closedBy}</p>
                      </div>
                      <p className="caption shrink-0 text-ink-soft">
                        {item.kind === 'mapping_missing'
                          ? 'Não tentado'
                          : plural(item.attempts, 'tentativa', 'tentativas')}
                      </p>
                    </div>
                    <p className="body">{item.reason}</p>
                    {actions(item)}
                  </div>
                ))
              )
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    {legacyLaunchErrorFilterColumns.map((column) => {
                      const active = isLegacyLaunchErrorFilterActive(column, filter.values)
                      return (
                        <ColumnFilterMenu
                          key={column}
                          label={legacyLaunchErrorColumnLabels[column]}
                          columnKey={column}
                          active={active}
                          sortable={false}
                          canClear={active}
                          initialDraft={() => cloneLegacyLaunchErrorFilterValues(filter.values)}
                          onApply={(draft) => filter.applyColumn(column, draft)}
                          onClear={() => filter.clearFilter(column)}
                          renderContent={(draft, setDraft) => (
                            <TextFilterContent
                              placeholder={
                                column === 'protocolo' ? 'Parte do protocolo' : 'Parte do contato'
                              }
                              value={column === 'protocolo' ? draft.protocol : draft.contact}
                              onChange={(value) =>
                                setDraft(
                                  column === 'protocolo'
                                    ? { ...draft, protocol: value }
                                    : { ...draft, contact: value },
                                )
                              }
                            />
                          )}
                        />
                      )
                    })}
                    <TableHead>Motivo</TableHead>
                    <TableHead className="w-24">Tentativas</TableHead>
                    <TableHead className="w-0">
                      <span className="sr-only">Ações</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shown.length === 0 ? (
                    <TableEmptyRow colSpan={5}>Nenhum lançamento encontrado.</TableEmptyRow>
                  ) : (
                    shown.map((item) => (
                      <TableRow key={item.ticketId}>
                        <TableCell className="mono-num align-top whitespace-nowrap">
                          {item.protocol}
                        </TableCell>
                        <TableCell className="align-top">
                          <p className="body-strong">{item.contact}</p>
                          {item.organization && (
                            <p className="caption text-ink-faint">{item.organization}</p>
                          )}
                          <p className="caption text-ink-faint">Encerrado por {item.closedBy}</p>
                        </TableCell>
                        <TableCell className="min-w-64 whitespace-normal align-top">
                          {item.reason}
                        </TableCell>
                        <TableCell className="mono-num align-top text-ink-soft">
                          <Attempts item={item} />
                        </TableCell>
                        <TableCell className="align-top whitespace-nowrap">
                          {actions(item)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            )}
            <Pagination
              page={current}
              pageSize={pageSize}
              total={filtered.length}
              noun={['lançamento', 'lançamentos']}
              onPage={(page) => update({ [pageParam]: page === 1 ? null : String(page) })}
              onPageSize={(size) =>
                update({
                  tamanho: size === defaultPageSize ? null : String(size),
                  [pageParam]: null,
                })
              }
            />
          </>
        )}
      </Card>
      {panelOpen && (
        <MobileColumnFilterPanel
          config={filterConfig}
          values={filter.values}
          onApply={filter.applyValues}
          onClose={() => setPanelOpen(false)}
        />
      )}
    </>
  )
}

function NetworkAlert({ onRetry }: { onRetry: () => void }) {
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

function PauseAlert({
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
            o que faltava continua Na fila.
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

function launchScopeTexts({
  role,
  sectorName,
  chosenName,
}: {
  role: Role | undefined
  sectorName: string | undefined
  chosenName: string | undefined
}): { scope: string; subtitle: string | undefined } {
  const isAttendant = role === 'agent'
  let scope: string
  if (isAttendant) {
    scope = 'Contagem dos chamados que você encerrou.'
  } else if (chosenName !== undefined) {
    scope = `Contagem dos chamados de ${chosenName}.`
  } else if (role === 'supervisor') {
    scope = 'Contagem dos chamados do seu setor.'
  } else {
    scope = 'Contagem dos chamados de todos os usuários.'
  }

  let subtitle: string | undefined
  if (role === undefined) {
    subtitle = undefined
  } else if (isAttendant) {
    subtitle = 'Você vê só os chamados que você encerrou.'
  } else if (role === 'supervisor') {
    if (sectorName === undefined) {
      subtitle = undefined
    } else if (chosenName !== undefined) {
      subtitle = `Você vê os chamados que ${chosenName} encerrou, no setor ${sectorName}.`
    } else {
      subtitle = `Você vê os chamados do setor ${sectorName}.`
    }
  } else if (chosenName !== undefined) {
    subtitle = `Você vê os chamados que ${chosenName} encerrou.`
  } else {
    subtitle = 'Você vê os chamados de todos os usuários.'
  }

  return { scope, subtitle }
}

export default function LegacyLaunchPage() {
  const { data: user } = useCurrentUser()
  const sectors = useSectors(user?.role === 'supervisor')
  const isAdmin = user?.role === 'admin'
  const isAttendant = user?.role === 'agent'
  const { params, update } = useQueryState()
  const askedUser = isAttendant ? undefined : positiveId(params.get(filterParam))
  const filterUsers = useLegacyLaunchFilterUsers(user != null && user.role !== 'agent')
  const chosenUser =
    askedUser !== undefined && filterUsers.data?.some((item) => item.id === askedUser)
      ? askedUser
      : undefined
  // With a user in the address, wait for the list that proves it belongs to the
  // scope before querying, so the numbers never flash from everyone to one person.
  const filterReady =
    isAttendant || askedUser === undefined || filterUsers.data !== undefined || filterUsers.isError
  const [since, setSince] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [manualRefusal, setManualRefusal] = useState<LegacyLaunchRefusal>()
  const [settingsError, setSettingsError] = useState<string>()
  const [manualTarget, setManualTarget] = useState<LegacyLaunchManualTarget>()
  const status = useLegacyLaunchStatus(chosenUser, filterReady)
  const settings = useLegacyLaunchSettings(isAdmin)
  const updateSettings = useUpdateLegacyLaunchSettings()
  const count = useLegacyLaunchBatchCount(since, chosenUser, filterReady)
  const enqueue = useEnqueueLegacyLaunchBatch()
  const retry = useRetryLegacyLaunch()

  const countValue = count.data?.count ?? 0
  const canUpload = since !== '' && countValue > 0 && !count.isFetching && !count.isError

  // A user in the address who left the scope is dropped, so the screen and the
  // address keep telling the same story.
  useEffect(() => {
    if (
      askedUser !== undefined &&
      filterUsers.data !== undefined &&
      !filterUsers.data.some((item) => item.id === askedUser)
    ) {
      update({ [filterParam]: null, [pageParam]: null }, true)
    }
  }, [askedUser, filterUsers.data, update])

  const errors = status.data?.errors
  const stillInErrors = (refusal: LegacyLaunchRefusal | undefined) =>
    refusal !== undefined &&
    (errors === undefined || errors.some((item) => item.ticketId === refusal.ticketId))
  const retryRefusal: LegacyLaunchRefusal | undefined =
    retry.isError && retry.variables !== undefined && retry.error !== null
      ? { ticketId: retry.variables, message: retry.error.message }
      : undefined
  const visibleRetryRefusal = stillInErrors(retryRefusal) ? retryRefusal : undefined
  const visibleManualRefusal = stillInErrors(manualRefusal) ? manualRefusal : undefined

  const chosenName = filterUsers.data?.find((item) => item.id === chosenUser)?.name
  const sectorName = sectors.data?.find((item) => item.id === user?.sectorId)?.name
  const { scope, subtitle: scopeSubtitle } = launchScopeTexts({
    role: user?.role,
    sectorName,
    chosenName,
  })

  const chooseUser = (userId: number | undefined) => {
    update({
      [filterParam]: userId === undefined ? null : String(userId),
      [pageParam]: null,
    })
  }

  const clearRefusals = () => {
    retry.reset()
    setManualRefusal(undefined)
  }

  const upload = () => {
    enqueue.mutate(
      { since, userId: chosenUser },
      {
        onSuccess: ({ created }) => {
          setConfirming(false)
          clearRefusals()
          toast.success(created === 0 ? 'Nada novo para enviar' : 'Lote enviado')
        },
      },
    )
  }

  const retryLaunch = (ticketId: number) => {
    retry.mutate(ticketId, {
      onSuccess: () => {
        setManualRefusal(undefined)
        toast.success('Chamado de volta para Na fila')
      },
    })
  }

  const openManual = (item: LegacyLaunchError) => {
    setManualRefusal(undefined)
    setManualTarget(item)
  }

  const toggleAutomatic = (enabled: boolean) => {
    setSettingsError(undefined)
    updateSettings.mutate(
      { automaticEnabled: enabled },
      {
        onSuccess: () => {
          clearRefusals()
          toast.success(
            enabled ? 'Lançamento automático ligado' : 'Lançamento automático desligado',
          )
        },
        onError: (error) => setSettingsError(error.message),
      },
    )
  }

  const resumeLaunch = () => {
    updateSettings.mutate(
      { resume: true },
      {
        onSuccess: () => {
          clearRefusals()
          toast.success('Lançamentos retomados')
        },
        onError: (error) => toast.error(error.message),
      },
    )
  }

  return (
    <>
      <Topbar
        breadcrumb="Configurações"
        title="Sistema legado"
        subtitle={
          scopeSubtitle !== undefined && <p className="caption text-ink-soft">{scopeSubtitle}</p>
        }
      />
      <PageContent>
        {status.isError && <NetworkAlert onRetry={() => void status.refetch()} />}
        {isAdmin && (
          <PauseAlert
            paused={status.data?.paused}
            resuming={updateSettings.isPending}
            onResume={resumeLaunch}
          />
        )}
        {isAdmin && (
          <AutomaticCard
            settings={settings.data}
            loading={settings.isPending}
            failed={settings.isError}
            saving={updateSettings.isPending}
            error={settingsError}
            onRetry={() => void settings.refetch()}
            onChange={toggleAutomatic}
          />
        )}
        <Card>
          <CardHeader>
            <CardTitle>Lançamento no 4R</CardTitle>
            <CardDescription>
              {isAttendant
                ? 'Acompanhe o lote e lance os chamados que você encerrou.'
                : 'Escolha quem encerrou, a data e acompanhe o lote. O filtro vale para tudo neste painel.'}
            </CardDescription>
            <CardAction className="w-[calc(240px*var(--text-scale))] max-w-full">
              <UserFilter
                isAttendant={isAttendant}
                users={filterUsers.data ?? []}
                chosen={chosenUser}
                onChange={chooseUser}
              />
            </CardAction>
          </CardHeader>
          <CardContent className="p-0">
            <div className="grid lg:grid-cols-2 lg:divide-x lg:divide-line-soft">
              <section
                aria-label="Lançar em lote"
                className="flex flex-col gap-3 border-b border-line-soft p-5 lg:border-b-0"
              >
                <div>
                  <p className="title-panel">Lançar em lote</p>
                  <p className="caption text-ink-soft">
                    Escolha desde quando lançar os chamados já encerrados.
                  </p>
                </div>
                <BatchPanel
                  since={since}
                  onSinceChange={(value) => {
                    setSince(value)
                    update({ [pageParam]: null }, true)
                  }}
                  count={countValue}
                  counting={count.isFetching}
                  countError={count.isError}
                  scope={scope}
                  onCountRetry={() => void count.refetch()}
                  onUpload={() => setConfirming(true)}
                />
              </section>
              <section aria-label="Andamento" className="flex flex-col gap-3 p-5">
                <ProgressPanel
                  status={status.data}
                  loading={status.isPending}
                  outdated={status.isError}
                />
              </section>
            </div>
          </CardContent>
        </Card>
        {visibleRetryRefusal && (
          <Alert variant="warning">
            <TriangleAlert strokeWidth={1.7} aria-hidden />
            <AlertDescription>{visibleRetryRefusal.message}</AlertDescription>
          </Alert>
        )}
        {visibleManualRefusal && (
          <Alert variant="warning">
            <TriangleAlert strokeWidth={1.7} aria-hidden />
            <AlertDescription>{visibleManualRefusal.message}</AlertDescription>
          </Alert>
        )}
        <ErrorsCard
          errors={status.data?.errors ?? []}
          loading={status.isPending}
          outdated={status.isError}
          canRetry={!isAttendant}
          retryingId={retry.isPending ? retry.variables : undefined}
          onRetry={retryLaunch}
          onMarkManual={openManual}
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

      <MarkLegacyLaunchManualDialog
        target={manualTarget ?? null}
        onOpenChange={(open) => !open && setManualTarget(undefined)}
        onError={(message, refused) => setManualRefusal({ ticketId: refused.ticketId, message })}
        onSuccess={clearRefusals}
      />
    </>
  )
}
