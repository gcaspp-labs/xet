// PROTÓTIPO #792 — descartável, não vai para a main.
// Dashboard para supervisor e administrador: Volume e o anel Atendimentos por atendente acima
// da tabela por atendente, dentro da seção "No período" (spec #789, rodadas 5 e 6).
//   ?prototype=792&variant=A|B|C&periodo=hoje|7d|30d&estado=normal|filtro|vazio
//   &perfil=admin|supervisor&tema=claro|escuro&texto=normal|maior&aba=volume|atendentes&captura=1
// Dados fictícios (o repositório é público).
import {
  Bell,
  BookUser,
  Boxes,
  Building2,
  ChartColumn,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Landmark,
  LayoutDashboard,
  Menu,
  MessagesSquare,
  QrCode,
  Tags,
  Users,
} from 'lucide-react'
import { type CSSProperties, useEffect, useId, useState } from 'react'
import symbol from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo.svg'
import symbolDark from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo-escuro.svg'
import { PageContent, Topbar } from '@/components/Topbar'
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
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from '@/lib/utils'

// --- parâmetros -------------------------------------------------------------

type Variant = 'A' | 'B' | 'C'
type Periodo = 'hoje' | '7d' | '30d'
type Estado = 'normal' | 'filtro' | 'vazio'
type Perfil = 'admin' | 'supervisor'
type Tema = 'claro' | 'escuro'
type Texto = 'normal' | 'maior'

const params = new URLSearchParams(window.location.search)
const captura = params.get('captura') === '1'
const variant = (params.get('variant') ?? 'A') as Variant
const periodoInicial = (params.get('periodo') ?? '7d') as Periodo
const estado = (params.get('estado') ?? 'normal') as Estado
const perfil = (params.get('perfil') ?? 'admin') as Perfil
const tema = (params.get('tema') ?? 'claro') as Tema
const texto = (params.get('texto') ?? 'normal') as Texto
const abaInicial = params.get('aba') ?? 'volume'

const variantLabels: Record<Variant, string> = {
  A: 'A · dois cartões lado a lado',
  B: 'B · um painel, gráficos empilhados',
  C: 'C · um painel com abas',
}
const variantOrder: Variant[] = ['A', 'B', 'C']

function trocarParam(mudancas: Record<string, string | undefined>) {
  const url = new URL(window.location.href)
  url.searchParams.set('prototype', '792')
  for (const [chave, valor] of Object.entries(mudancas)) {
    if (valor) url.searchParams.set(chave, valor)
    else url.searchParams.delete(chave)
  }
  window.location.href = url.toString()
}

// --- dados fictícios --------------------------------------------------------

type VolumePoint = { label: string; entraram: number; sairam: number }

function horas() {
  return Array.from({ length: 12 }, (_, i) => `${i + 7}h`)
}

function dias30() {
  const inicio = new Date(2026, 10, 11) // 11/11/2026
  return Array.from({ length: 30 }, (_, i) => {
    const dia = new Date(inicio)
    dia.setDate(dia.getDate() + i)
    return `${String(dia.getDate()).padStart(2, '0')}/${String(dia.getMonth() + 1).padStart(2, '0')}`
  })
}

const volumeHoje: VolumePoint[] = horas().map((label, i) => {
  const entraram = [1, 3, 4, 5, 6, 2, 4, 5, 3, 4, 2, 1][i]
  const sairam = [0, 1, 3, 4, 5, 3, 2, 4, 3, 3, 2, 1][i]
  return { label, entraram, sairam }
})

const volume7d: VolumePoint[] = [
  { label: '04/12', entraram: 12, sairam: 10 },
  { label: '05/12', entraram: 18, sairam: 16 },
  { label: '06/12', entraram: 15, sairam: 17 },
  { label: '07/12', entraram: 22, sairam: 19 },
  { label: '08/12', entraram: 19, sairam: 21 },
  { label: '09/12', entraram: 9, sairam: 11 },
  { label: '10/12', entraram: 14, sairam: 8 },
]

const entraram30 = [
  14, 17, 13, 20, 18, 9, 7, 15, 18, 14, 21, 19, 10, 8, 16, 19, 15, 22, 20, 11, 9, 17, 20, 16, 24,
  21, 12, 10, 18, 13,
]
const sairam30 = [
  12, 16, 14, 18, 20, 10, 6, 14, 17, 15, 19, 21, 9, 7, 15, 18, 16, 20, 22, 10, 8, 16, 19, 17, 21,
  23, 11, 9, 17, 8,
]
const labels30 = dias30()
const volume30d: VolumePoint[] = labels30.map((label, i) => ({
  label,
  entraram: entraram30[i],
  sairam: sairam30[i],
}))

const volumeDoPeriodo: Record<Periodo, VolumePoint[]> = {
  hoje: volumeHoje,
  '7d': volume7d,
  '30d': volume30d,
}

const periodoLabels: Record<Periodo, string> = {
  hoje: 'Hoje',
  '7d': '7 dias',
  '30d': '30 dias',
}

function detalheDoPeriodo(periodo: Periodo, estado: Estado) {
  if (estado === 'vazio') return '01/11/2026 a 02/11/2026'
  if (periodo === 'hoje') return '10/12/2026'
  if (periodo === '7d') return '04/12/2026 a 10/12/2026'
  return '11/11/2026 a 10/12/2026'
}

type PorPeriodo = Record<Periodo, number>

type Pessoa = {
  nome: string
  setor: string
  emAtendimento: number
  iniciados: number
  encerrados: PorPeriodo
  transferidos: number
  cancelados: number
  tempo: string
}

// Os Encerrados são a fonte do anel: a coluna Encerrados da tabela e a fatia de cada pessoa
// saem do mesmo número, como manda a spec (Encerrados do anel iguais à coluna Encerrados).
const pessoas: Pessoa[] = [
  {
    nome: 'Ana Paula Souza',
    setor: 'Suporte Sistemas',
    emAtendimento: 3,
    iniciados: 9,
    encerrados: { hoje: 4, '7d': 18, '30d': 74 },
    transferidos: 2,
    cancelados: 1,
    tempo: '19 min',
  },
  {
    nome: 'Carlos Menezes',
    setor: 'Suporte Sistemas',
    emAtendimento: 2,
    iniciados: 7,
    encerrados: { hoje: 3, '7d': 14, '30d': 58 },
    transferidos: 1,
    cancelados: 0,
    tempo: '22 min',
  },
  {
    nome: 'Marcos Lima',
    setor: 'Suporte Sistemas',
    emAtendimento: 4,
    iniciados: 6,
    encerrados: { hoje: 2, '7d': 11, '30d': 47 },
    transferidos: 1,
    cancelados: 1,
    tempo: '16 min',
  },
  {
    nome: 'Renata Alves',
    setor: 'Suporte Sistemas',
    emAtendimento: 1,
    iniciados: 4,
    encerrados: { hoje: 2, '7d': 7, '30d': 29 },
    transferidos: 0,
    cancelados: 1,
    tempo: '25 min',
  },
  {
    nome: 'Juliana Prado',
    setor: 'Protocolo',
    emAtendimento: 1,
    iniciados: 5,
    encerrados: { hoje: 2, '7d': 9, '30d': 38 },
    transferidos: 0,
    cancelados: 0,
    tempo: '14 min',
  },
  {
    nome: 'Paulo Henrique',
    setor: 'Ouvidoria',
    emAtendimento: 2,
    iniciados: 3,
    encerrados: { hoje: 1, '7d': 6, '30d': 25 },
    transferidos: 0,
    cancelados: 1,
    tempo: '31 min',
  },
  {
    nome: 'Simone Castro',
    setor: 'Licitação',
    emAtendimento: 1,
    iniciados: 3,
    encerrados: { hoje: 1, '7d': 5, '30d': 21 },
    transferidos: 0,
    cancelados: 0,
    tempo: '18 min',
  },
  {
    nome: 'Rafael Duarte',
    setor: 'Protocolo',
    emAtendimento: 2,
    iniciados: 2,
    encerrados: { hoje: 1, '7d': 4, '30d': 17 },
    transferidos: 1,
    cancelados: 0,
    tempo: '27 min',
  },
  {
    nome: 'Vera Lúcia',
    setor: 'Suporte Sistemas',
    emAtendimento: 0,
    iniciados: 1,
    encerrados: { hoje: 0, '7d': 2, '30d': 9 },
    transferidos: 0,
    cancelados: 0,
    tempo: '12 min',
  },
  {
    nome: 'Diego Ramos',
    setor: 'Ouvidoria',
    emAtendimento: 1,
    iniciados: 2,
    encerrados: { hoje: 1, '7d': 2, '30d': 8 },
    transferidos: 0,
    cancelados: 0,
    tempo: '20 min',
  },
  {
    nome: 'Aline Costa',
    setor: 'Licitação',
    emAtendimento: 1,
    iniciados: 1,
    encerrados: { hoje: 0, '7d': 1, '30d': 4 },
    transferidos: 0,
    cancelados: 0,
    tempo: '15 min',
  },
]

// Chamados que chegaram no período e seguem na fila, em atendimento ou pendentes.
const naoFinalizadosPorSetor: Record<string, PorPeriodo> = {
  'Suporte Sistemas': { hoje: 2, '7d': 5, '30d': 14 },
  Protocolo: { hoje: 1, '7d': 2, '30d': 6 },
  Ouvidoria: { hoje: 1, '7d': 1, '30d': 3 },
  Licitação: { hoje: 0, '7d': 1, '30d': 3 },
}

const setorDoSupervisor = 'Suporte Sistemas'

function pessoasDoPerfil() {
  return perfil === 'admin'
    ? pessoas
    : pessoas.filter((pessoa) => pessoa.setor === setorDoSupervisor)
}

function linhasDoPrototipo(): Pessoa[] {
  if (estado === 'vazio') return []
  if (estado === 'filtro') return pessoasDoPerfil().slice(0, 1)
  return pessoasDoPerfil()
}

function naoFinalizados(periodo: Periodo) {
  const setores = perfil === 'admin' ? Object.keys(naoFinalizadosPorSetor) : [setorDoSupervisor]
  return setores.reduce((soma, setor) => soma + naoFinalizadosPorSetor[setor][periodo], 0)
}

// --- anel -------------------------------------------------------------------

type Fatia = { nome: string; valor: number; cor: string; detalhe?: string }

// Rampa de um tom só, tirada do --accent: oito atendentes com degraus de luminosidade.
// "Outros" e "Não finalizados" saem da rampa, em cores próprias dos tokens.
const degrausDaRampa = [100, 87, 75, 63, 53, 43, 35, 29]

function corDaRampa(indice: number) {
  return `color-mix(in oklab, var(--accent) ${degrausDaRampa[indice] ?? 21}%, var(--surface))`
}

function fatiasDoAnel(periodo: Periodo): Fatia[] {
  const ordenadas = [...pessoasDoPerfil()]
    .filter((pessoa) => pessoa.encerrados[periodo] > 0)
    .sort((a, b) => b.encerrados[periodo] - a.encerrados[periodo])
  const temOutros = ordenadas.length > 8
  const visiveis = temOutros ? ordenadas.slice(0, 8) : ordenadas
  const resto = temOutros ? ordenadas.slice(8) : []
  const fatias: Fatia[] = visiveis.map((pessoa, i) => ({
    nome: pessoa.nome,
    valor: pessoa.encerrados[periodo],
    cor: corDaRampa(i),
  }))
  if (resto.length > 0) {
    fatias.push({
      nome: 'Outros',
      valor: resto.reduce((soma, pessoa) => soma + pessoa.encerrados[periodo], 0),
      cor: 'var(--ink-faint)',
      detalhe: `Outros: ${resto.map((pessoa) => pessoa.nome).join(', ')}.`,
    })
  }
  fatias.push({
    nome: 'Não finalizados',
    valor: naoFinalizados(periodo),
    cor: 'var(--warning)',
    detalhe: 'Chegaram no período e continuam na fila, em atendimento ou pendentes.',
  })
  return fatias
}

function totalDoAnel(fatias: Fatia[]) {
  return fatias.reduce((soma, fatia) => soma + fatia.valor, 0)
}

function rotuloDoTotal(periodo: Periodo) {
  return periodo === 'hoje' ? 'chamados hoje' : 'chamados'
}

function Anel({ fatias, rotulo, tamanho }: { fatias: Fatia[]; rotulo: string; tamanho: number }) {
  const total = totalDoAnel(fatias)
  const deslocamentos: number[] = []
  fatias.reduce((soma, fatia) => {
    deslocamentos.push(soma)
    return soma + (fatia.valor / total) * 100
  }, 0)
  return (
    <div className="relative shrink-0" style={{ width: tamanho, height: tamanho }}>
      <svg
        viewBox="0 0 120 120"
        className="size-full -rotate-90"
        role="img"
        aria-label={`Atendimentos por atendente: ${fatias
          .map((fatia) => `${fatia.nome}, ${fatia.valor}`)
          .join('; ')}. Total ${total}.`}
      >
        <circle cx="60" cy="60" r="46" fill="none" stroke="var(--surface-2)" strokeWidth="20" />
        {fatias.map((fatia, indice) => {
          const parte = (fatia.valor / total) * 100
          // Fresta fina entre as fatias; nunca maior que a própria fatia.
          const fresta = Math.min(0.7, parte * 0.35)
          const comprimento = Math.max(parte - fresta, 0.15)
          return (
            <circle
              key={fatia.nome}
              cx="60"
              cy="60"
              r="46"
              fill="none"
              pathLength={100}
              stroke={fatia.cor}
              strokeWidth="20"
              strokeDasharray={`${comprimento} ${100 - comprimento}`}
              strokeDashoffset={-deslocamentos[indice]}
            />
          )
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="kpi-value leading-tight">{total}</span>
        <span className="caption text-ink-faint">{rotulo}</span>
      </div>
    </div>
  )
}

// Arredonda para inteiro sem perder a soma: as fatias sempre somam 100%.
function porcentagens(fatias: Fatia[]) {
  const total = totalDoAnel(fatias)
  const brutos = fatias.map((fatia) => (fatia.valor / total) * 100)
  const inteiros = brutos.map(Math.floor)
  const sobra = 100 - inteiros.reduce((soma, valor) => soma + valor, 0)
  const ordem = brutos
    .map((valor, indice) => ({ indice, fracao: valor - Math.floor(valor) }))
    .sort((a, b) => b.fracao - a.fracao)
  for (let i = 0; i < sobra; i++) inteiros[ordem[i % ordem.length].indice]++
  return inteiros
}

function LegendaAnel({ fatias, colunas }: { fatias: Fatia[]; colunas: 1 | 2 | 3 }) {
  const percentuais = porcentagens(fatias)
  return (
    <ul
      className={cn(
        'grid w-full min-w-0 gap-x-5 gap-y-2',
        colunas === 2 && 'sm:max-w-[760px] sm:grid-cols-2',
        colunas === 3 && 'sm:max-w-[720px] sm:grid-cols-2 lg:max-w-[900px] lg:grid-cols-3',
      )}
    >
      {fatias.map((fatia, indice) => {
        const porcento = percentuais[indice]
        return (
          <li key={fatia.nome} className="flex min-w-0 items-baseline gap-2 body-sm">
            <span
              className="mt-[3px] size-2.5 shrink-0 rounded-[2px]"
              style={{ backgroundColor: fatia.cor }}
              aria-hidden
            />
            <span className="min-w-0 flex-1 truncate" title={fatia.detalhe}>
              {fatia.nome}
            </span>
            <span className="mono-num shrink-0 text-right">{fatia.valor}</span>
            <span className="mono-num w-9 shrink-0 text-right text-ink-faint">{porcento}%</span>
          </li>
        )
      })}
    </ul>
  )
}

function RodapeDoAnel({ fatias }: { fatias: Fatia[] }) {
  const outros = fatias.find((fatia) => fatia.nome === 'Outros')
  return (
    <div className="flex flex-col gap-1">
      <p className="caption text-ink-faint">
        <span className="body-strong text-ink-soft">Não finalizados</span>: chegaram no período e
        continuam na fila, em atendimento ou pendentes.
      </p>
      {outros && (
        <p className="caption text-ink-faint">
          <span className="body-strong text-ink-soft">Outros</span>: os atendentes fora dos 8 que
          mais encerraram ({outros.detalhe?.replace('Outros: ', '').replace(/\.$/, '')}).
        </p>
      )}
    </div>
  )
}

// --- gráfico de volume ------------------------------------------------------

function LegendVolume() {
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

function eixoVolume(max: number) {
  const topo = Math.max(4, Math.ceil(max / 4) * 4)
  return { topo, marcas: [4, 3, 2, 1, 0].map((i) => Math.round((topo * i) / 4)) }
}

function mostrarRotulo(i: number, denso: boolean) {
  if (!denso) return true
  return i % 5 === 0 || i === 29
}

function VolumeChart({
  pontos,
  denso = false,
  altura = 200,
  barraMax = 14,
}: {
  pontos: VolumePoint[]
  denso?: boolean
  altura?: number
  barraMax?: number
}) {
  const max = Math.max(...pontos.map((ponto) => Math.max(ponto.entraram, ponto.sairam)))
  const { topo, marcas } = eixoVolume(max)
  return (
    <figure
      className="flex w-full gap-2"
      role="img"
      aria-label={`Volume por período: Entraram e Saíram. Total de Entraram ${pontos.reduce(
        (total, ponto) => total + ponto.entraram,
        0,
      )} e de Saíram ${pontos.reduce((total, ponto) => total + ponto.sairam, 0)}.`}
    >
      <div
        className="flex w-6 shrink-0 flex-col justify-between text-right caption mono-num text-ink-faint"
        style={{ height: altura }}
      >
        {marcas.map((marca) => (
          <span key={marca}>{marca}</span>
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <div className="relative border-y border-line-soft" style={{ height: altura }} aria-hidden>
          {[25, 50, 75].map((topoPercento) => (
            <span
              key={topoPercento}
              className="absolute inset-x-0 border-t border-line-soft"
              style={{ top: `${topoPercento}%` }}
            />
          ))}
          <div className="absolute inset-0 flex items-end gap-[2px]">
            {pontos.map((ponto) => (
              <div
                key={ponto.label}
                className="flex h-full min-w-0 flex-1 items-end justify-center gap-[2px]"
                title={`${ponto.label}: ${ponto.entraram} entraram, ${ponto.sairam} saíram`}
              >
                <span
                  className="w-full rounded-t-[2px] bg-primary"
                  style={{ height: `${(ponto.entraram / topo) * 100}%`, maxWidth: barraMax }}
                />
                <span
                  className="w-full rounded-t-[2px] bg-ink-faint"
                  style={{ height: `${(ponto.sairam / topo) * 100}%`, maxWidth: barraMax }}
                />
              </div>
            ))}
          </div>
        </div>
        <div className="mt-1 flex gap-[2px]">
          {pontos.map((ponto, i) => (
            <span
              key={ponto.label}
              className={cn(
                'min-w-0 flex-1 whitespace-nowrap text-center caption text-ink-faint',
                // No celular, dias e horas alternam o rótulo para não encavalar, inclusive no texto Maior.
                !denso && i % 2 === 1 && 'max-sm:hidden',
              )}
            >
              {mostrarRotulo(i, denso) ? ponto.label : ''}
            </span>
          ))}
        </div>
      </div>
    </figure>
  )
}

function NaoSeAplica({ altura }: { altura: number }) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-1 text-center"
      style={{ height: altura }}
    >
      <p className="kpi-value text-ink-faint">—</p>
      <p className="body-strong text-muted-foreground">Não se aplica ao filtro</p>
      <p className="caption max-w-xs text-ink-faint">
        Os gráficos são uma visão do setor. Atendente, módulo e canal não entram neles.
      </p>
    </div>
  )
}

function SemDados({ altura, children }: { altura: number; children: React.ReactNode }) {
  return (
    <Empty className="border-0" style={{ height: altura }}>
      <EmptyMedia>
        <ChartColumn strokeWidth={1.7} aria-hidden />
      </EmptyMedia>
      <EmptyDescription>{children}</EmptyDescription>
    </Empty>
  )
}

function GraficoVolume({
  periodo,
  estado,
  denso,
  altura,
  barraMax,
}: {
  periodo: Periodo
  estado: Estado
  denso?: boolean
  altura?: number
  barraMax?: number
}) {
  const alturaEfetiva = altura ?? 200
  if (estado === 'filtro') return <NaoSeAplica altura={alturaEfetiva} />
  if (estado === 'vazio')
    return (
      <SemDados altura={alturaEfetiva}>
        Nenhum chamado no período. O gráfico aparece quando houver movimento.
      </SemDados>
    )
  return (
    <VolumeChart
      pontos={volumeDoPeriodo[periodo]}
      denso={denso}
      altura={alturaEfetiva}
      barraMax={barraMax}
    />
  )
}

function GraficoAnel({
  periodo,
  estado,
  tamanho,
  colunas,
}: {
  periodo: Periodo
  estado: Estado
  tamanho: number
  colunas: 1 | 2 | 3
}) {
  if (estado === 'filtro') return <NaoSeAplica altura={tamanho + 40} />
  if (estado === 'vazio')
    return (
      <SemDados altura={tamanho + 40}>
        Nenhum atendimento encerrado ou não finalizado no período. O anel aparece quando houver
        movimento.
      </SemDados>
    )
  const fatias = fatiasDoAnel(periodo)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
        <Anel fatias={fatias} rotulo={rotuloDoTotal(periodo)} tamanho={tamanho} />
        <LegendaAnel fatias={fatias} colunas={colunas} />
      </div>
      <RodapeDoAnel fatias={fatias} />
    </div>
  )
}

function tituloVolume(periodo: Periodo) {
  return periodo === 'hoje' ? 'Entraram e saíram por hora' : 'Entraram e saíram por dia'
}

const tituloAnel = 'Atendimentos por atendente'
const descricaoAnel = 'Chamados que cada pessoa encerrou no período, mais os não finalizados'

// --- as três versões --------------------------------------------------------

function VariantA({ periodo, estado }: { periodo: Periodo; estado: Estado }) {
  const denso = periodo === '30d'
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Volume</CardTitle>
          <CardDescription>{tituloVolume(periodo)}</CardDescription>
          <CardAction>
            <LegendVolume />
          </CardAction>
        </CardHeader>
        <CardContent>
          <GraficoVolume periodo={periodo} estado={estado} denso={denso} altura={200} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{tituloAnel}</CardTitle>
          <CardDescription>{descricaoAnel}</CardDescription>
        </CardHeader>
        <CardContent>
          <GraficoAnel periodo={periodo} estado={estado} tamanho={180} colunas={1} />
        </CardContent>
      </Card>
    </div>
  )
}

function VariantB({ periodo, estado }: { periodo: Periodo; estado: Estado }) {
  const denso = periodo === '30d'
  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <div>
          <div className="mb-2 flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
            <div>
              <h3 className="body-strong">Volume</h3>
              <p className="caption text-ink-faint">{tituloVolume(periodo)}</p>
            </div>
            <LegendVolume />
          </div>
          <GraficoVolume
            periodo={periodo}
            estado={estado}
            denso={denso}
            altura={180}
            barraMax={22}
          />
        </div>
        <div className="border-t border-line-soft pt-4">
          <div className="mb-3">
            <h3 className="body-strong">{tituloAnel}</h3>
            <p className="caption text-ink-faint">{descricaoAnel}</p>
          </div>
          <GraficoAnel periodo={periodo} estado={estado} tamanho={200} colunas={2} />
        </div>
      </CardContent>
    </Card>
  )
}

function VariantC({ periodo, estado }: { periodo: Periodo; estado: Estado }) {
  const denso = periodo === '30d'
  return (
    <Card>
      <CardContent>
        <Tabs defaultValue={abaInicial}>
          <TabsList aria-label="Gráfico">
            <TabsTrigger value="volume">Volume</TabsTrigger>
            <TabsTrigger value="atendentes">{tituloAnel}</TabsTrigger>
          </TabsList>
          <TabsContent value="volume">
            <div className="mb-2 flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
              <p className="caption text-ink-faint">{tituloVolume(periodo)}</p>
              <LegendVolume />
            </div>
            <GraficoVolume
              periodo={periodo}
              estado={estado}
              denso={denso}
              altura={260}
              barraMax={16}
            />
          </TabsContent>
          <TabsContent value="atendentes">
            <p className="mb-2 caption text-ink-faint">{descricaoAnel}</p>
            <GraficoAnel periodo={periodo} estado={estado} tamanho={240} colunas={3} />
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}

function Graficos({
  variant,
  periodo,
  estado,
}: {
  variant: Variant
  periodo: Periodo
  estado: Estado
}) {
  if (variant === 'A') return <VariantA periodo={periodo} estado={estado} />
  if (variant === 'B') return <VariantB periodo={periodo} estado={estado} />
  return <VariantC periodo={periodo} estado={estado} />
}

// --- tabela por atendente ---------------------------------------------------

type Coluna = keyof Pick<Pessoa, 'emAtendimento' | 'iniciados' | 'transferidos' | 'cancelados'>

const colunas: { chave: Coluna; rotulo: string }[] = [
  { chave: 'emAtendimento', rotulo: 'Em atendimento' },
  { chave: 'iniciados', rotulo: 'Iniciados' },
  { chave: 'transferidos', rotulo: 'Transferidos' },
  { chave: 'cancelados', rotulo: 'Cancelados' },
]

function PeriodTable({ linhas, periodo }: { linhas: Pessoa[]; periodo: Periodo }) {
  const mostrarSetor = perfil === 'admin'
  const total = (chave: Coluna) => linhas.reduce((soma, linha) => soma + linha[chave], 0)
  const totalEncerrados = linhas.reduce((soma, linha) => soma + linha.encerrados[periodo], 0)
  return (
    <Card role="region" aria-labelledby="dashboard-assignees-title">
      <Table>
        <caption id="dashboard-assignees-title" className="sr-only">
          Por atendente
        </caption>
        <TableHeader>
          <TableRow>
            <TableHead className="text-ink">Atendente</TableHead>
            {mostrarSetor && <TableHead className="text-ink">Setor</TableHead>}
            {colunas.slice(0, 2).map((coluna) => (
              <TableHead key={coluna.chave} className="whitespace-normal text-right text-ink">
                {coluna.rotulo}
              </TableHead>
            ))}
            <TableHead className="whitespace-normal text-right text-ink">Encerrados</TableHead>
            {colunas.slice(2).map((coluna) => (
              <TableHead key={coluna.chave} className="whitespace-normal text-right text-ink">
                {coluna.rotulo}
              </TableHead>
            ))}
            <TableHead className="whitespace-normal text-right text-ink">
              Tempo médio de atendimento
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {linhas.map((linha) => (
            <TableRow key={`${linha.setor}-${linha.nome}`}>
              <TableCell className="body-strong">{linha.nome}</TableCell>
              {mostrarSetor && <TableCell>{linha.setor}</TableCell>}
              <TableCell className="mono-num text-right">{linha.emAtendimento}</TableCell>
              <TableCell className="mono-num text-right">{linha.iniciados}</TableCell>
              <TableCell className="mono-num text-right">{linha.encerrados[periodo]}</TableCell>
              <TableCell className="mono-num text-right">{linha.transferidos}</TableCell>
              <TableCell className="mono-num text-right">{linha.cancelados}</TableCell>
              <TableCell className="mono-num text-right">{linha.tempo}</TableCell>
            </TableRow>
          ))}
          {linhas.length === 0 && (
            <TableRow>
              <TableCell colSpan={mostrarSetor ? 8 : 7} className="py-6 text-center text-ink-faint">
                Nenhum atendente com números nestes filtros.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
        <TableFooter className="border-t-2 border-line bg-muted font-normal">
          <TableRow className="hover:bg-transparent">
            <TableCell
              colSpan={mostrarSetor ? 2 : 1}
              className="body-strong uppercase tracking-wide"
            >
              Total
            </TableCell>
            {colunas.slice(0, 2).map((coluna) => (
              <TableCell key={coluna.chave} className="mono-num body-strong text-right">
                {linhas.length === 0 ? '0' : total(coluna.chave)}
              </TableCell>
            ))}
            <TableCell className="mono-num body-strong text-right">
              {linhas.length === 0 ? '0' : totalEncerrados}
            </TableCell>
            {colunas.slice(2).map((coluna) => (
              <TableCell key={coluna.chave} className="mono-num body-strong text-right">
                {linhas.length === 0 ? '0' : total(coluna.chave)}
              </TableCell>
            ))}
            <TableCell className="mono-num body-strong text-right">
              {linhas.length === 0 ? '—' : '19 min'}
            </TableCell>
          </TableRow>
          <TableRow className="border-t border-line-soft hover:bg-transparent">
            <TableCell colSpan={mostrarSetor ? 2 : 1} className="body-strong">
              Do setor
            </TableCell>
            <TableCell colSpan={6}>
              <span className="flex flex-wrap gap-x-6">
                <span>
                  Recebidos{' '}
                  <span className="mono-num body-strong">{estado === 'vazio' ? '0' : '92'}</span>
                </span>
                <span>
                  Tempo médio de espera{' '}
                  <span className="mono-num body-strong">
                    {estado === 'vazio' ? '—' : '11 min'}
                  </span>
                </span>
              </span>
            </TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </Card>
  )
}

// --- moldura ----------------------------------------------------------------

function Sidebar({ usuario, setor, tema }: { usuario: string; setor: string; tema: Tema }) {
  const item = (label: string, Icon: typeof MessagesSquare, ativo = false) => (
    <p
      key={label}
      className={cn(
        'flex items-center gap-2 rounded-(--radius-7) px-2 py-2 text-[calc(13px*var(--text-scale))]',
        ativo ? 'bg-accent-soft font-medium text-accent-strong' : 'text-sidebar-text',
      )}
    >
      <Icon strokeWidth={1.7} className="size-[17px] shrink-0" aria-hidden />
      {label}
    </p>
  )
  return (
    <aside className="hidden w-(--sidebar-width) shrink-0 flex-col gap-1 border-r border-line bg-sidebar px-2 py-3 md:flex">
      {item('Dashboard', LayoutDashboard, true)}
      <p className="overline px-2 pt-3 pb-1 text-ink-faint">Helpdesk</p>
      {item('Atendimentos', ClipboardCheck)}
      {item('Chamados', MessagesSquare)}
      {item('Contatos', BookUser)}
      {item('Conexão', QrCode)}
      <p className="overline px-2 pt-5 pb-1 text-ink-faint">Cadastro</p>
      {item('Órgãos', Landmark)}
      {item('Módulos', Boxes)}
      {item('Assuntos', Tags)}
      {item('Setores', Building2)}
      <div className="mt-auto flex items-center gap-2 border-t border-line-soft px-2 pt-3">
        <img src={tema === 'escuro' ? symbolDark : symbol} alt="" className="size-7 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="body-strong truncate">{usuario}</p>
          <p className="caption truncate text-ink-soft">{setor}</p>
        </div>
        <Users strokeWidth={1.7} className="size-[15px] shrink-0 text-ink-faint" aria-hidden />
      </div>
    </aside>
  )
}

function Shell({
  tema,
  usuario,
  setor,
  children,
}: {
  tema: Tema
  usuario: string
  setor: string
  children: React.ReactNode
}) {
  return (
    <div
      className="flex h-dvh flex-col bg-background text-foreground"
      style={{ '--header-height': '3.5rem' } as CSSProperties}
    >
      <header className="flex h-(--header-height) shrink-0 items-center gap-2.5 border-b border-line bg-card px-2 md:px-4">
        <Button variant="ghost" size="icon" aria-label="Abrir menu" className="md:hidden">
          <Menu strokeWidth={1.7} aria-hidden />
        </Button>
        <img src={tema === 'escuro' ? symbolDark : symbol} alt="" className="size-8 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="body-strong truncate">GCASPP</p>
          <p className="caption truncate text-ink-soft">Central de Atendimento</p>
        </div>
        <Button variant="outline" size="icon" aria-label="Notificações">
          <Bell strokeWidth={1.7} aria-hidden />
        </Button>
      </header>
      <div className="flex min-h-0 flex-1">
        <Sidebar tema={tema} usuario={usuario} setor={setor} />
        {/* A Topbar é sticky dentro do main; aqui o main já começa abaixo da barra do app. */}
        <main
          className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
          style={{ '--header-height': '0px' } as CSSProperties}
        >
          {children}
        </main>
      </div>
    </div>
  )
}

// --- filtros ----------------------------------------------------------------

function FilterField({
  id,
  label,
  allLabel,
  value,
  options,
  disabled,
}: {
  id: string
  label: string
  allLabel: string
  value?: string
  options?: string[]
  disabled?: boolean
}) {
  const items = [
    { value: allLabel, label: allLabel },
    ...(options ?? []).map((option) => ({ value: option, label: option })),
  ]
  return (
    <Field className="w-full sm:w-[calc(200px*var(--text-scale))]">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select items={items} value={value ?? allLabel} disabled={disabled} onValueChange={() => {}}>
        <SelectTrigger id={id}>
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

function Filters({ periodo, estado }: { periodo: Periodo; estado: Estado }) {
  const periodoAtivo = estado === 'vazio' ? ['custom'] : [periodo]
  return (
    <div className="flex flex-col gap-3">
      <ToggleGroup
        aria-label="Período"
        value={periodoAtivo}
        onValueChange={(values: string[]) => {
          const [value] = values
          if (!value || value === 'custom') return
          trocarParam({ periodo: value, estado: 'normal' })
        }}
      >
        {(Object.keys(periodoLabels) as Periodo[]).map((value) => (
          <ToggleGroupItem key={value} value={value}>
            {periodoLabels[value]}
          </ToggleGroupItem>
        ))}
        <ToggleGroupItem value="custom">Datas</ToggleGroupItem>
      </ToggleGroup>
      <div className="flex flex-wrap items-start gap-3">
        {estado === 'vazio' && (
          <>
            <Field className="w-full sm:w-[calc(170px*var(--text-scale))]">
              <FieldLabel htmlFor="dashboard-from">Início</FieldLabel>
              <Input id="dashboard-from" type="date" defaultValue="2026-11-01" />
            </Field>
            <Field className="w-full sm:w-[calc(170px*var(--text-scale))]">
              <FieldLabel htmlFor="dashboard-to">Fim</FieldLabel>
              <Input id="dashboard-to" type="date" defaultValue="2026-11-02" />
            </Field>
          </>
        )}
        {perfil === 'admin' && (
          <FilterField id="dashboard-sector" label="Setor" allLabel="Todos os setores" />
        )}
        <FilterField
          id="dashboard-channel"
          label="Canal"
          allLabel="Todos os canais"
          options={['WhatsApp', 'Avulso']}
        />
        <FilterField
          id="dashboard-assignee"
          label="Atendente"
          allLabel="Todos os atendentes"
          value={estado === 'filtro' ? 'Ana Paula Souza' : undefined}
          options={['Ana Paula Souza', 'Carlos Menezes', 'Marcos Lima']}
        />
        <FilterField
          id="dashboard-module"
          label="Módulo"
          allLabel="Todos os módulos"
          options={['Protocolo', 'Ouvidoria', 'Licitação']}
        />
        <Field className="w-full sm:w-[calc(260px*var(--text-scale))]">
          <FieldLabel htmlFor="dashboard-organization">Órgão</FieldLabel>
          <Input id="dashboard-organization" placeholder="Todos os órgãos" />
        </Field>
      </div>
    </div>
  )
}

// --- seção ------------------------------------------------------------------

function Section({
  title,
  detail,
  abertaInicial = true,
  children,
}: {
  title: string
  detail?: string
  abertaInicial?: boolean
  children: React.ReactNode
}) {
  const id = useId()
  const [aberta, setAberta] = useState(abertaInicial)
  const Icon = aberta ? ChevronUp : ChevronDown
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-2">
        <h2 id={id} className="title-panel">
          {title}
        </h2>
        <Button
          variant="ghost"
          size="icon"
          aria-expanded={aberta}
          aria-label={`${aberta ? 'Recolher' : 'Abrir'} ${title}`}
          onClick={() => setAberta((valor) => !valor)}
        >
          <Icon strokeWidth={1.7} aria-hidden />
        </Button>
        {detail && <p className="caption mono-num text-ink-faint">{detail}</p>}
      </div>
      {aberta && children}
    </section>
  )
}

// --- barra do protótipo -----------------------------------------------------

function ControleBarra({ periodo }: { periodo: Periodo }) {
  const indice = variantOrder.indexOf(variant)
  const ciclo = (passo: number) => {
    const proximo = variantOrder[(indice + passo + variantOrder.length) % variantOrder.length]
    trocarParam({ variant: proximo })
  }
  useEffect(() => {
    const aoTeclar = (evento: KeyboardEvent) => {
      const alvo = evento.target as HTMLElement | null
      if (alvo && ['INPUT', 'TEXTAREA', 'SELECT'].includes(alvo.tagName)) return
      if (alvo?.isContentEditable) return
      if (evento.key === 'ArrowLeft') ciclo(-1)
      if (evento.key === 'ArrowRight') ciclo(1)
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  })
  if (captura) return null
  const opcao = (ativo: boolean) =>
    cn(
      'rounded-(--radius-7) px-2 py-1 text-[calc(12px*var(--text-scale))]',
      ativo ? 'bg-accent text-on-accent' : 'text-ink-soft hover:bg-surface-2',
    )
  return (
    <div className="fixed bottom-4 left-1/2 z-50 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-wrap items-center gap-2 rounded-(--radius-12) border border-line bg-card px-3 py-2 shadow-(--shadow)">
      <Button variant="outline" size="icon" aria-label="Versão anterior" onClick={() => ciclo(-1)}>
        ←
      </Button>
      <span className="body-strong whitespace-nowrap">
        <span className="md:hidden">{variant}</span>
        <span className="hidden md:inline">{variantLabels[variant]}</span>
      </span>
      <Button variant="outline" size="icon" aria-label="Próxima versão" onClick={() => ciclo(1)}>
        →
      </Button>
      <span className="mx-1 hidden h-5 w-px bg-line md:block" aria-hidden />
      <div className="hidden items-center gap-1 md:flex">
        <span className="caption text-ink-faint">Período</span>
        {(Object.keys(periodoLabels) as Periodo[]).map((opcaoPeriodo) => (
          <button
            key={opcaoPeriodo}
            type="button"
            className={opcao(estado !== 'vazio' && periodo === opcaoPeriodo)}
            onClick={() => trocarParam({ periodo: opcaoPeriodo, estado: 'normal' })}
          >
            {periodoLabels[opcaoPeriodo]}
          </button>
        ))}
      </div>
      <span className="mx-1 hidden h-5 w-px bg-line md:block" aria-hidden />
      <div className="hidden items-center gap-1 md:flex">
        <span className="caption text-ink-faint">Estado</span>
        {(
          [
            ['normal', 'Com dados'],
            ['filtro', 'Com filtro'],
            ['vazio', 'Vazio'],
          ] as [Estado, string][]
        ).map(([valor, rotulo]) => (
          <button
            key={valor}
            type="button"
            className={opcao(estado === valor)}
            onClick={() => trocarParam({ estado: valor })}
          >
            {rotulo}
          </button>
        ))}
      </div>
      <span className="mx-1 hidden h-5 w-px bg-line md:block" aria-hidden />
      <div className="hidden items-center gap-1 md:flex">
        <span className="caption text-ink-faint">Perfil</span>
        {(
          [
            ['admin', 'Administrador'],
            ['supervisor', 'Supervisor'],
          ] as [Perfil, string][]
        ).map(([valor, rotulo]) => (
          <button
            key={valor}
            type="button"
            className={opcao(perfil === valor)}
            onClick={() => trocarParam({ perfil: valor })}
          >
            {rotulo}
          </button>
        ))}
      </div>
      <span className="mx-1 hidden h-5 w-px bg-line md:block" aria-hidden />
      <div className="hidden items-center gap-1 md:flex">
        <span className="caption text-ink-faint">Tema</span>
        {(
          [
            ['claro', 'Claro'],
            ['escuro', 'Escuro'],
          ] as [Tema, string][]
        ).map(([valor, rotulo]) => (
          <button
            key={valor}
            type="button"
            className={opcao(tema === valor)}
            onClick={() => trocarParam({ tema: valor })}
          >
            {rotulo}
          </button>
        ))}
      </div>
      <div className="hidden items-center gap-1 md:flex">
        <span className="caption text-ink-faint">Texto</span>
        {(
          [
            ['normal', 'Normal'],
            ['maior', 'Maior'],
          ] as [Texto, string][]
        ).map(([valor, rotulo]) => (
          <button
            key={valor}
            type="button"
            className={opcao(texto === valor)}
            onClick={() => trocarParam({ texto: valor })}
          >
            {rotulo}
          </button>
        ))}
      </div>
    </div>
  )
}

// --- tela -------------------------------------------------------------------

export default function Prototype792() {
  const periodo = periodoInicial
  useEffect(() => {
    if (tema === 'escuro') {
      document.documentElement.dataset.theme = 'dark'
    } else if (tema === 'claro') {
      document.documentElement.dataset.theme = 'light'
    }
    if (texto === 'maior') {
      document.documentElement.dataset.textSize = 'larger'
    }
    return () => {
      delete document.documentElement.dataset.theme
      delete document.documentElement.dataset.textSize
    }
  }, [])

  const usuario = perfil === 'admin' ? 'Thiago Calazans' : 'Carlos Menezes'
  const setor = perfil === 'admin' ? 'Todos os setores' : setorDoSupervisor
  const linhas = linhasDoPrototipo()

  return (
    <Shell tema={tema} usuario={usuario} setor={setor}>
      <Topbar title="Dashboard" />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <PageContent>
          <Filters periodo={periodo} estado={estado} />
          <Section title="Agora" abertaInicial={false}>
            <p className="body text-ink-faint">Listas Fila, Em atendimento e Pendentes.</p>
          </Section>
          <Section title="No período" detail={detalheDoPeriodo(periodo, estado)}>
            <Graficos variant={variant} periodo={periodo} estado={estado} />
            <PeriodTable linhas={linhas} periodo={periodo} />
          </Section>
        </PageContent>
      </div>
      <ControleBarra periodo={periodo} />
    </Shell>
  )
}
