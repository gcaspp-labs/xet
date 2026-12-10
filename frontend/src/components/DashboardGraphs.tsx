import { ChartColumn, CircleAlert } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyMedia } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import {
  type DashboardAssignee,
  type DashboardGraphs as DashboardGraphsData,
  type DashboardRingSlice,
  type DashboardVolumePoint,
  useDashboardGraphs,
} from '@/lib/dashboard'

/*
 * Geometria dos gráficos. Alturas, diâmetros e larguras vêm do protótipo aprovado
 * (prototype/792): o design system só tem tokens de espaço de 4px a 30px e de raio a
 * partir de 6px, então esses valores não têm equivalente e ficam aqui, num lugar só.
 */
const chartHeight = 200
const ringSize = 180
const barMaxWidth = 'var(--space-14)'
const notApplicable = 'Não se aplica ao filtro'
const rampSteps = [100, 87, 75, 63, 53, 43, 35, 29]

function sliceColor(slice: DashboardRingSlice, index: number) {
  if (slice.kind === 'unfinished') {
    return 'var(--warning)'
  }
  if (slice.kind === 'others') {
    return 'var(--ink-faint)'
  }
  return `color-mix(in oklab, var(--accent) ${rampSteps[index] ?? 21}%, var(--surface))`
}

function sliceLabel(slice: DashboardRingSlice, repeated: Set<string>) {
  if (slice.kind === 'unfinished') {
    return 'Não finalizados'
  }
  if (slice.kind === 'others') {
    return 'Outros'
  }
  const name = slice.user?.name ?? ''
  return repeated.has(name) && slice.sector ? `${name} · ${slice.sector.name}` : name
}

function repeatedNames(slices: DashboardRingSlice[]) {
  const counts = new Map<string, number>()
  for (const slice of slices) {
    const name = slice.user?.name
    if (slice.kind === 'assignee' && name) {
      counts.set(name, (counts.get(name) ?? 0) + 1)
    }
  }
  return new Set([...counts].filter(([, count]) => count > 1).map(([name]) => name))
}

type RingItem = {
  key: string
  slice: DashboardRingSlice
  label: string
  color: string
  offset: number
  length: number
}

function ringItems(slices: DashboardRingSlice[], total: number): RingItem[] {
  const repeated = repeatedNames(slices)
  let offset = 0
  return slices.map((slice, index) => {
    const share = (slice.count / total) * 100
    const gap = Math.min(0.7, share * 0.35)
    const item = {
      key: `${slice.kind}-${slice.user?.id ?? index}`,
      slice,
      label: sliceLabel(slice, repeated),
      color: sliceColor(slice, index),
      offset,
      length: Math.max(share - gap, 0.15),
    }
    offset += share
    return item
  })
}

function Ring({ items, total, unit }: { items: RingItem[]; total: number; unit: 'day' | 'hour' }) {
  return (
    <div className="relative shrink-0" style={{ width: ringSize, height: ringSize }}>
      <svg
        viewBox="0 0 120 120"
        className="size-full -rotate-90"
        role="img"
        aria-label={`Atendimentos por atendente: ${items
          .map((item) => `${item.label}, ${item.slice.count}`)
          .join('; ')}. Total ${total}.`}
      >
        <circle cx="60" cy="60" r="46" fill="none" stroke="var(--surface-2)" strokeWidth="20" />
        {items.map((item) => (
          <circle
            key={item.key}
            cx="60"
            cy="60"
            r="46"
            fill="none"
            pathLength={100}
            stroke={item.color}
            strokeWidth="20"
            strokeDasharray={`${item.length} ${100 - item.length}`}
            strokeDashoffset={-item.offset}
          />
        ))}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="kpi-value leading-tight">{total}</span>
        <span className="caption max-w-[104px] text-balance text-ink-faint">
          {unit === 'hour' ? 'chamados hoje' : 'chamados'}
        </span>
      </div>
    </div>
  )
}

function RingLegend({ items }: { items: RingItem[] }) {
  return (
    <ul className="grid w-full min-w-0 gap-x-5 gap-y-2">
      {items.map((item) => (
        <li key={item.key} className="flex min-w-0 items-baseline gap-2 body-sm">
          <span
            className="mt-[3px] size-2.5 shrink-0 rounded-[2px]"
            style={{ backgroundColor: item.color }}
            aria-hidden
          />
          <span className="min-w-0 flex-1 truncate">{item.label}</span>
          <span className="mono-num shrink-0 text-right">{item.slice.count}</span>
          <span className="mono-num w-9 shrink-0 text-right text-ink-faint">
            {item.slice.percent}%
          </span>
        </li>
      ))}
    </ul>
  )
}

function RingCardBody({
  graphs,
  assignees,
}: {
  graphs: DashboardGraphsData
  assignees: DashboardAssignee[]
}) {
  if (!graphs.ring.applicable) {
    return <NotApplicable height={chartHeight + 20} />
  }
  if (graphs.ring.total <= 0) {
    return (
      <NoData height={chartHeight + 20}>
        Nenhum atendimento encerrado ou não finalizado no período. O anel aparece quando houver
        movimento.
      </NoData>
    )
  }
  const visible = new Set(
    graphs.ring.slices
      .filter((slice) => slice.kind === 'assignee')
      .map((slice) => `${slice.sector?.id}-${slice.user?.id}`),
  )
  const outsiders = assignees
    .filter(
      (row) => (row.resolved.value ?? 0) > 0 && !visible.has(`${row.sector.id}-${row.user.id}`),
    )
    .map((row) => row.user.name)
  const others = graphs.ring.slices.some((slice) => slice.kind === 'others')
  const items = ringItems(graphs.ring.slices, graphs.ring.total)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col items-center gap-5 sm:flex-row">
        <Ring items={items} total={graphs.ring.total} unit={graphs.volume.unit} />
        <RingLegend items={items} />
      </div>
      <div className="flex flex-col gap-1">
        <p className="caption text-ink-faint">
          <span className="body-strong text-ink-soft">Não finalizados</span>: chegaram no período e
          continuam na fila, em atendimento ou pendentes.
        </p>
        {others && outsiders.length > 0 && (
          <p className="caption text-ink-faint">
            <span className="body-strong text-ink-soft">Outros</span>: os atendentes fora dos 8 que
            mais encerraram ({outsiders.join(', ')}).
          </p>
        )}
      </div>
    </div>
  )
}

function VolumeAxis({ top }: { top: number }) {
  const marks = [4, 3, 2, 1, 0].map((step) => Math.round((top * step) / 4))
  return (
    <div
      className="flex w-6 shrink-0 flex-col justify-between text-right caption mono-num text-ink-faint"
      style={{ height: chartHeight }}
      aria-hidden
    >
      {marks.map((mark, index) => (
        <span key={index}>{mark}</span>
      ))}
    </div>
  )
}

function volumeLabel(point: DashboardVolumePoint, unit: 'day' | 'hour') {
  if (unit === 'hour') {
    return `${Number(point.at.slice(11, 13))}h`
  }
  return `${point.at.slice(8, 10)}/${point.at.slice(5, 7)}`
}

function showsLabel(index: number, count: number, dense: boolean) {
  return dense ? index % 5 === 0 || index === count - 1 : true
}

// `invisible` esconde o rótulo sem tirar a coluna dele: com `hidden` a coluna some e os
// rótulos que sobram dividem a largura inteira, saindo de cima das barras.
function labelVisibility(index: number, count: number, unit: 'day' | 'hour', dense: boolean) {
  if (unit === 'hour') {
    if (index % 4 === 0) return ''
    return index % 2 === 0 ? 'invisible sm:visible' : 'invisible'
  }
  if (!showsLabel(index, count, dense)) {
    return 'invisible'
  }
  // Com todos os dias no eixo, o celular esconde um a cada dois; de 5 em 5 dias há
  // espaço para todos, inclusive o último (é ele que mostra o dia de hoje).
  return !dense && index % 2 === 1 ? 'max-sm:invisible' : ''
}

function VolumeChart({
  points,
  unit,
  dense,
}: {
  points: DashboardVolumePoint[]
  unit: 'day' | 'hour'
  dense: boolean
}) {
  const max = points.reduce((top, point) => Math.max(top, point.arrived, point.left), 0)
  const top = Math.max(4, Math.ceil(max / 4) * 4)
  const arrived = points.reduce((total, point) => total + point.arrived, 0)
  const left = points.reduce((total, point) => total + point.left, 0)
  return (
    <figure
      className="flex w-full gap-2"
      role="img"
      aria-label={`Volume por ${unit === 'hour' ? 'hora' : 'dia'}: Entraram ${arrived} e Saíram ${left}.`}
    >
      <VolumeAxis top={top} />
      <div className="min-w-0 flex-1">
        <div
          className="relative border-y border-line-soft"
          style={{ height: chartHeight }}
          aria-hidden
        >
          {[25, 50, 75].map((percent) => (
            <span
              key={percent}
              className="absolute inset-x-0 border-t border-line-soft"
              style={{ top: `${percent}%` }}
            />
          ))}
          <div className="absolute inset-0 flex items-end gap-[2px]">
            {points.map((point) => (
              <div
                key={point.at}
                className="flex h-full min-w-0 flex-1 items-end justify-center gap-[2px]"
                title={`${volumeLabel(point, unit)}: ${point.arrived} entraram, ${point.left} saíram`}
              >
                <span
                  className="w-full rounded-t-[2px] bg-primary"
                  style={{ height: `${(point.arrived / top) * 100}%`, maxWidth: barMaxWidth }}
                />
                <span
                  className="w-full rounded-t-[2px] bg-ink-faint"
                  style={{ height: `${(point.left / top) * 100}%`, maxWidth: barMaxWidth }}
                />
              </div>
            ))}
          </div>
        </div>
        <div className="mt-1 flex gap-[2px]" aria-hidden>
          {points.map((point, index) => (
            <span key={point.at} className="flex min-w-0 flex-1 justify-center">
              <span
                className={`whitespace-nowrap caption text-ink-faint ${labelVisibility(
                  index,
                  points.length,
                  unit,
                  dense,
                )}`}
              >
                {volumeLabel(point, unit)}
              </span>
            </span>
          ))}
        </div>
      </div>
    </figure>
  )
}

function NotApplicable({ height }: { height: number }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1 text-center" style={{ height }}>
      <p className="kpi-value text-ink-faint">—</p>
      <p className="body-strong text-muted-foreground">{notApplicable}</p>
      <p className="caption max-w-xs text-ink-faint">
        Os gráficos são uma visão do setor. Atendente, módulo e canal não entram neles.
      </p>
    </div>
  )
}

function NoData({ height, children }: { height: number; children: string }) {
  return (
    <Empty className="border-0" style={{ height }}>
      <EmptyMedia>
        <ChartColumn strokeWidth={1.7} aria-hidden />
      </EmptyMedia>
      <EmptyDescription>{children}</EmptyDescription>
    </Empty>
  )
}

function VolumeLegend() {
  return (
    <div className="flex items-center gap-3 caption text-muted-foreground">
      <span className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-[2px] bg-primary" aria-hidden />
        Entraram
      </span>
      <span className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-[2px] bg-ink-faint" aria-hidden />
        Saíram
      </span>
    </div>
  )
}

function VolumeCardBody({ graphs }: { graphs: DashboardGraphsData }) {
  if (!graphs.volume.applicable) {
    return <NotApplicable height={chartHeight} />
  }
  if (graphs.volume.points.length === 0) {
    return (
      <NoData height={chartHeight}>
        Nenhum chamado no período. O gráfico aparece quando houver movimento.
      </NoData>
    )
  }
  return (
    <VolumeChart
      points={graphs.volume.points}
      unit={graphs.volume.unit}
      dense={graphs.volume.unit === 'day' && graphs.volume.points.length > 14}
    />
  )
}

export function DashboardGraphs({
  search,
  enabled,
  assignees,
}: {
  search: string
  enabled: boolean
  assignees: DashboardAssignee[]
}) {
  const { data, error } = useDashboardGraphs(search, enabled)
  if (error) {
    return (
      <Alert variant="warning">
        <CircleAlert strokeWidth={1.7} aria-hidden />
        <AlertDescription>{error.message}</AlertDescription>
      </Alert>
    )
  }
  if (!data) {
    return (
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-[280px] w-full" />
        <Skeleton className="h-[280px] w-full" />
      </div>
    )
  }
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card role="region" aria-labelledby="dashboard-ring-title">
        <CardHeader>
          <CardTitle id="dashboard-ring-title">Atendimentos por atendente</CardTitle>
          <CardDescription>
            Chamados que cada pessoa encerrou no período, mais os não finalizados
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RingCardBody graphs={data} assignees={assignees} />
        </CardContent>
      </Card>
      <Card role="region" aria-labelledby="dashboard-volume-title">
        <CardHeader>
          <CardTitle id="dashboard-volume-title">Volume</CardTitle>
          <CardDescription>
            {data.volume.unit === 'hour'
              ? 'Entraram e saíram por hora'
              : 'Entraram e saíram por dia'}
          </CardDescription>
          <CardAction>
            <VolumeLegend />
          </CardAction>
        </CardHeader>
        <CardContent>
          <VolumeCardBody graphs={data} />
        </CardContent>
      </Card>
    </div>
  )
}
