// PROTÓTIPO #420 — descartável, não vai para a main.
// Plano: a tela nova Configurações › Sistema legado (spec #410, Lote fase 1), na rota
// /admin/legado, com duas propostas de arranjo em &variante=A|B. A captura aprovada já
// reserva o lugar da chave do automático (#418) e do alerta de pausa (#422).
// Estados em &estado=ocioso|andamento|concluido|limpo|vazio|carregando|erro-rede,
// pausa em &pausa=1, confirmação em &confirma=1 e o menu Configurações em &menu=1.
// Dados fictícios (o repositório é público).
import {
  Bell,
  CheckCircle2,
  Database,
  History,
  KeyRound,
  LogOut,
  RefreshCw,
  RotateCcw,
  Settings,
  TriangleAlert,
  Upload,
  Users,
  WifiOff,
} from 'lucide-react'
import { type CSSProperties, type ReactNode, useEffect, useState } from 'react'
import symbol from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo.svg'
import symbolDark from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo-escuro.svg'
import { FormDialog } from '@/components/FormDialog'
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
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
import { cn } from '@/lib/utils'

// --- dados fictícios -------------------------------------------------------

type Estado = 'ocioso' | 'andamento' | 'concluido' | 'limpo' | 'vazio' | 'carregando' | 'erro-rede'

type Dados = {
  total: number
  lancados: number
  erros: number
  aLancar: number
  passageiras: number
}

type Erro = {
  protocolo: string
  contato: string
  orgao: string
  motivo: string
  tentativas: number
}

const erros: Erro[] = [
  {
    protocolo: '2026-000482',
    contato: 'Maria Souza',
    orgao: 'Prefeitura de Hortolândia',
    motivo: 'Usuário não encontrado no legado: Maria Souza',
    tentativas: 0,
  },
  {
    protocolo: '2026-000479',
    contato: 'João Batista',
    orgao: 'Câmara Municipal de Sumaré',
    motivo: 'Módulo não configurado: Certidões sem Sistema no legado',
    tentativas: 0,
  },
  {
    protocolo: '2026-000471',
    contato: 'Ana Paula Ribeiro',
    orgao: 'Prefeitura de Monte Mor',
    motivo: 'Órgão sem código no legado: Prefeitura de Monte Mor',
    tentativas: 0,
  },
  {
    protocolo: '2026-000463',
    contato: 'Carlos Eduardo Lima',
    orgao: 'Prefeitura de Campinas',
    motivo: 'O legado recusou o campo Solicitação: o texto passa de 4.000 caracteres',
    tentativas: 2,
  },
  {
    protocolo: '2026-000455',
    contato: 'Fernanda Alves',
    orgao: 'Prefeitura de Paulínia',
    motivo: 'Usuário não encontrado no legado: Fernanda Alves',
    tentativas: 0,
  },
  {
    protocolo: '2026-000447',
    contato: 'Roberto Nunes',
    orgao: 'Prefeitura de Hortolândia',
    motivo: 'O legado recusou o campo Cliente: código 9999 não encontrado',
    tentativas: 1,
  },
]

// A contagem muda com a data escolhida.
const contagensPorData: Record<string, number> = {
  '2026-11-01': 412,
  '2026-11-20': 247,
  '2026-12-01': 158,
  '2026-12-02': 63,
  '2026-12-03': 0,
}

function contagensDe(estado: Estado): Dados {
  switch (estado) {
    case 'andamento':
    case 'erro-rede':
      return { total: 158, lancados: 128, erros: 6, aLancar: 24, passageiras: 2 }
    case 'concluido':
      return { total: 158, lancados: 152, erros: 6, aLancar: 0, passageiras: 0 }
    case 'limpo':
      return { total: 158, lancados: 158, erros: 0, aLancar: 0, passageiras: 0 }
    default:
      return { total: 0, lancados: 0, erros: 0, aLancar: 0, passageiras: 0 }
  }
}

const formatarData = (iso: string) => (iso ? iso.split('-').reverse().join('/') : '')

// --- partes comuns ---------------------------------------------------------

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
      <p className="overline flex items-center gap-1.5 text-ink-faint no-underline!">
        <span
          className={cn(
            'size-1.5 shrink-0 rounded-full',
            cor === 'success' && 'bg-success',
            cor === 'danger' && 'bg-danger',
            cor === 'neutral' && 'bg-ink-faint',
          )}
        />
        {rotulo}
      </p>
      <p className={cn('kpi-value', cor === 'danger' && valor > 0 && 'text-danger')}>{valor}</p>
    </div>
  )
}

function BarraAndamento({ dados }: { dados: Dados }) {
  const pct = (n: number) => (dados.total > 0 ? `${(n / dados.total) * 100}%` : '0%')
  return (
    <div
      role="img"
      aria-label={`${dados.lancados} lançados, ${dados.erros} com erro e ${dados.aLancar} a lançar, de ${dados.total}`}
      className="flex h-2 w-full overflow-hidden rounded-(--radius-pill) bg-surface-2"
    >
      <div className="h-full bg-success" style={{ width: pct(dados.lancados) }} />
      <div className="h-full bg-danger" style={{ width: pct(dados.erros) }} />
    </div>
  )
}

function ContagemDoLote({
  data,
  contagem,
  iniciado,
}: {
  data: string
  contagem: number
  iniciado: boolean
}) {
  if (!data) {
    return (
      <p className="body text-ink-soft">
        Escolha a data para ver quantos chamados vão entrar no lote.
      </p>
    )
  }
  if (contagem === 0) {
    return (
      <p className="body text-ink-soft">
        {iniciado
          ? `Todos os chamados encerrados desde ${formatarData(data)} já estão na fila do lote.`
          : `Nenhum chamado encerrado desde ${formatarData(data)} está esperando lançamento.`}
      </p>
    )
  }
  return (
    <p className="body">
      <strong className="mono-num font-semibold">{contagem}</strong> chamados encerrados desde{' '}
      {formatarData(data)} ainda não lançados.
    </p>
  )
}

function CartaoLote({
  data,
  aoMudarData,
  contagem,
  iniciado,
  aoSubir,
  compacto,
}: {
  data: string
  aoMudarData: (valor: string) => void
  contagem: number
  iniciado: boolean
  aoSubir: () => void
  compacto?: boolean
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
              value={data}
              disabled={iniciado}
              onChange={(event) => aoMudarData(event.target.value)}
            />
          </Field>
          <div className="min-w-0 flex-1 sm:pb-2">
            <ContagemDoLote data={data} contagem={contagem} iniciado={iniciado} />
          </div>
        </div>
        {!compacto && (
          <p className="caption text-ink-faint">
            Os chamados já lançados não entram de novo. O lote roda em segundo plano, um lançamento
            por vez.
          </p>
        )}
        <Button
          className="self-start"
          disabled={!data || contagem === 0 || iniciado}
          onClick={aoSubir}
        >
          <Upload strokeWidth={1.7} aria-hidden />
          Subir lote
        </Button>
      </CardContent>
    </Card>
  )
}

function CartaoAutomatico({
  ligado,
  pausado,
  aoMudar,
  compacto,
}: {
  ligado: boolean
  pausado: boolean
  aoMudar: (valor: boolean) => void
  compacto?: boolean
}) {
  return (
    <Card>
      <CardHeader className={compacto ? 'py-3' : undefined}>
        <CardTitle>Lançamento automático</CardTitle>
        {!compacto && (
          <CardDescription>
            Liga e desliga o lançamento sem deploy. A chave salva assim que você muda.
          </CardDescription>
        )}
      </CardHeader>
      <CardContent className={compacto ? 'py-3' : undefined}>
        <Field orientation="horizontal">
          <Switch
            id="legado-automatico"
            checked={ligado}
            disabled={pausado}
            onCheckedChange={aoMudar}
          />
          <FieldContent>
            <FieldLabel htmlFor="legado-automatico">{ligado ? 'Ligado' : 'Desligado'}</FieldLabel>
            <FieldDescription>
              {pausado
                ? 'Desligado pela pausa. Retome os lançamentos para ligar de novo.'
                : ligado
                  ? 'Chamados encerrados entram na fila e o robô lança sozinho, de poucos em poucos minutos.'
                  : 'Os chamados encerrados só entram na fila pelo lote. Os que já estão na fila continuam.'}
            </FieldDescription>
          </FieldContent>
        </Field>
        {!compacto && (
          <p className="caption mt-3 text-ink-faint">
            Os chamados encerrados antes de ligar a chave entram pelo lote.
          </p>
        )}
      </CardContent>
    </Card>
  )
}

function CartaoAndamento({
  dados,
  iniciado,
  carregando,
  desatualizado,
  compacto,
}: {
  dados: Dados
  iniciado: boolean
  carregando: boolean
  desatualizado: boolean
  compacto?: boolean
}) {
  const status = !iniciado ? null : dados.aLancar > 0 ? 'andamento' : 'concluido'
  return (
    <Card>
      <CardHeader>
        <CardTitle>Andamento</CardTitle>
        <CardDescription>
          {desatualizado
            ? 'Últimos dados recebidos antes da falha de conexão.'
            : iniciado
              ? 'Iniciado em 03/12/2026 às 09:12 · atualiza sozinho a cada 5 segundos.'
              : 'O lote aparece aqui depois que você confirmar.'}
        </CardDescription>
        {status && (
          <CardAction>
            <Badge tone={status === 'concluido' ? 'success' : 'warning'}>
              {status === 'concluido' ? 'Concluído' : 'Em andamento'}
            </Badge>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className={cn('flex flex-col gap-4', compacto && 'gap-3')}>
        {carregando ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-2 w-full" />
            <Skeleton className="h-3 w-56" />
          </div>
        ) : !iniciado ? (
          <Empty className="py-6">
            <EmptyMedia>
              <History strokeWidth={1.7} aria-hidden />
            </EmptyMedia>
            <EmptyDescription>Nada lançado ainda. Escolha a data e suba um lote.</EmptyDescription>
          </Empty>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-3">
              <Metrica rotulo="Lançado" valor={dados.lancados} cor="success" />
              <Metrica rotulo="Erro" valor={dados.erros} cor="danger" />
              <Metrica rotulo="A lançar" valor={dados.aLancar} cor="neutral" />
            </div>
            <BarraAndamento dados={dados} />
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
              <p className="caption text-ink-faint">
                {dados.lancados + dados.erros + dados.aLancar} chamados no lote
              </p>
              {dados.passageiras > 0 && (
                <p className="caption flex items-center gap-1.5 text-warning-ink">
                  <RefreshCw strokeWidth={1.7} className="size-[15px]" aria-hidden />
                  {dados.passageiras} aguardando nova tentativa automática (2ª de 5)
                </p>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}

function CartaoErros({
  lista,
  carregando,
  aoTentar,
  desatualizado,
}: {
  lista: Erro[]
  carregando: boolean
  aoTentar: (erro: Erro) => void
  desatualizado: boolean
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Lançamentos com erro</CardTitle>
        <CardDescription>
          Corrija o cadastro e clique em Tentar de novo. O chamado volta para A lançar.
        </CardDescription>
      </CardHeader>
      {carregando ? (
        <CardContent className="flex flex-col gap-3">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-4 w-64" />
          <Skeleton className="h-4 w-40" />
        </CardContent>
      ) : lista.length === 0 ? (
        <Empty className="py-8">
          <EmptyMedia>
            <CheckCircle2 strokeWidth={1.7} aria-hidden />
          </EmptyMedia>
          <EmptyDescription>
            {desatualizado
              ? 'A lista de erros não pôde ser atualizada.'
              : 'Nenhum lançamento com erro.'}
          </EmptyDescription>
        </Empty>
      ) : (
        <>
          {/* Desktop: tabela. Celular: cartões, porque protocolo, contato, motivo e ação
              não cabem em 390px. */}
          <div className="hidden md:block">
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
                {lista.map((erro) => (
                  <TableRow key={erro.protocolo}>
                    <TableCell className="mono-num align-top whitespace-nowrap">
                      {erro.protocolo}
                    </TableCell>
                    <TableCell className="align-top">
                      <p className="body-strong">{erro.contato}</p>
                      <p className="caption text-ink-faint">{erro.orgao}</p>
                    </TableCell>
                    <TableCell className="min-w-64 whitespace-normal align-top">
                      {erro.motivo}
                    </TableCell>
                    <TableCell className="mono-num align-top text-ink-soft">
                      {erro.tentativas === 0 ? (
                        <>
                          <span aria-hidden>—</span>
                          <span className="sr-only">Não tentado no legado</span>
                        </>
                      ) : (
                        erro.tentativas
                      )}
                    </TableCell>
                    <TableCell className="align-top whitespace-nowrap">
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Tentar de novo o protocolo ${erro.protocolo}`}
                        onClick={() => aoTentar(erro)}
                      >
                        <RotateCcw strokeWidth={1.7} aria-hidden />
                        Tentar de novo
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="md:hidden">
            {lista.map((erro) => (
              <div
                key={erro.protocolo}
                className="flex flex-col gap-2 border-b border-line-soft px-4 py-3 last:border-0"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="mono-num body-strong">{erro.protocolo}</p>
                    <p className="body">{erro.contato}</p>
                    <p className="caption text-ink-faint">{erro.orgao}</p>
                  </div>
                  <p className="caption shrink-0 text-ink-soft">
                    {erro.tentativas === 0
                      ? 'Não tentado'
                      : `${erro.tentativas} ${erro.tentativas === 1 ? 'tentativa' : 'tentativas'}`}
                  </p>
                </div>
                <p className="body">{erro.motivo}</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="self-start"
                  aria-label={`Tentar de novo o protocolo ${erro.protocolo}`}
                  onClick={() => aoTentar(erro)}
                >
                  <RotateCcw strokeWidth={1.7} aria-hidden />
                  Tentar de novo
                </Button>
              </div>
            ))}
          </div>
        </>
      )}
    </Card>
  )
}

function AlertaPausa({
  motivo,
  aoRetomar,
}: {
  motivo: 'fora' | 'login' | 'tela'
  aoRetomar: () => void
}) {
  const textos = {
    fora: 'O legado ficou fora do ar em 03/12/2026 às 08:41. O robô não perdeu nada: o que faltava continua A lançar, e as tentativas automáticas voltam quando você retomar.',
    login:
      'O login no legado foi recusado em 03/12/2026 às 08:41. Nada foi perdido: o que faltava continua A lançar. Confira a senha do robô antes de retomar.',
    tela: 'A tela do legado mudou em 03/12/2026 às 08:41 e o robô não reconheceu o Cadastro de Atendimentos. Nada foi perdido: o que faltava continua A lançar.',
  }
  return (
    <Alert variant="warning" className="px-4 py-3">
      <TriangleAlert strokeWidth={1.7} aria-hidden />
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1">
          <AlertTitle className="body-strong">Lançamento pausado</AlertTitle>
          <AlertDescription>{textos[motivo]}</AlertDescription>
        </div>
        <Button variant="outline" size="sm" className="shrink-0" onClick={aoRetomar}>
          Retomar lançamentos
        </Button>
      </div>
    </Alert>
  )
}

function AlertaRede({ aoTentar }: { aoTentar: () => void }) {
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
        <Button variant="outline" size="sm" className="shrink-0" onClick={aoTentar}>
          Tentar de novo
        </Button>
      </div>
    </Alert>
  )
}

// --- página ----------------------------------------------------------------

type Variante = 'A' | 'B'
type Tema = 'claro' | 'escuro'
type Pausa = 'fora' | 'login' | 'tela'

const params = new URLSearchParams(window.location.search)
const varianteParam = params.get('variante') === 'B' ? 'B' : 'A'
const estadoParam = (params.get('estado') ?? 'ocioso') as Estado
const dataParam = params.get('data') ?? (estadoParam === 'vazio' ? '2026-12-03' : '')
const pausaParam = params.get('pausa') === '1'
const motivoParam = (params.get('motivo') ?? 'login') as Pausa
const confirmaParam = params.get('confirma') === '1'
const menuParam = params.get('menu') === '1'
const temaParam: Tema = params.get('tema') === 'escuro' ? 'escuro' : 'claro'
const captura = params.get('captura') === '1'

export default function Prototype420() {
  const [variante, setVariante] = useState<Variante>(varianteParam)
  const [estado, setEstado] = useState<Estado>(estadoParam)
  const [tema, setTema] = useState<Tema>(temaParam)
  const [data, setData] = useState(dataParam)
  const [pausado, setPausado] = useState(pausaParam)
  const [ligado, setLigado] = useState(!pausaParam)
  const [confirma, setConfirma] = useState(confirmaParam)
  const [menu, setMenu] = useState(menuParam)
  const [contagens, setContagens] = useState<Dados>(contagensDe(estadoParam))
  const [listaErros, setListaErros] = useState<Erro[]>(
    ['andamento', 'concluido', 'erro-rede'].includes(estadoParam) ? erros : [],
  )

  useEffect(() => {
    document.documentElement.dataset.theme = tema === 'escuro' ? 'dark' : 'light'
    document.documentElement.dataset.contrast = 'normal'
  }, [tema])

  const iniciado = ['andamento', 'concluido', 'limpo', 'erro-rede'].includes(estado)
  const carregando = estado === 'carregando'
  const desatualizado = estado === 'erro-rede'

  // O andamento anda sozinho enquanto a tela está aberta (menos nas capturas).
  useEffect(() => {
    if (captura || estado !== 'andamento') {
      return
    }
    const timer = window.setInterval(() => {
      setContagens((atuais) => {
        if (atuais.aLancar <= atuais.passageiras) {
          return atuais
        }
        return {
          ...atuais,
          lancados: atuais.lancados + 2,
          aLancar: atuais.aLancar - 2,
          passageiras: Math.max(0, atuais.passageiras - 1),
        }
      })
    }, 3000)
    return () => window.clearInterval(timer)
  }, [estado])

  const trocarEstado = (novo: Estado) => {
    setEstado(novo)
    setContagens(contagensDe(novo))
    setListaErros(['andamento', 'concluido', 'erro-rede'].includes(novo) ? erros : [])
    setData(novo === 'vazio' ? '2026-12-03' : novo === 'ocioso' ? '' : '2026-12-01')
    setConfirma(false)
  }

  const contagem = !data ? 0 : iniciado ? 0 : (contagensPorData[data] ?? 73)

  const subirLote = () => {
    setConfirma(false)
    setEstado('andamento')
    setContagens(contagensDe('andamento'))
    setListaErros(erros)
  }

  const tentarDeNovo = (erro: Erro) => {
    setListaErros((atuais) => atuais.filter((item) => item.protocolo !== erro.protocolo))
    setContagens((atuais) => ({
      ...atuais,
      erros: Math.max(0, atuais.erros - 1),
      aLancar: atuais.aLancar + 1,
    }))
  }

  const retomar = () => {
    setPausado(false)
    setLigado(true)
  }

  const alertas = (
    <>
      {pausado && <AlertaPausa motivo={motivoParam} aoRetomar={retomar} />}
      {desatualizado && <AlertaRede aoTentar={() => trocarEstado('andamento')} />}
    </>
  )

  return (
    <>
      <Shell
        tema={tema}
        menu={menu}
        aoAbrirMenu={setMenu}
        aoIrParaSistemaLegado={() => setMenu(false)}
      >
        <Topbar breadcrumb="Configurações" title="Sistema legado" />
        <PageContent>
          {alertas}
          {variante === 'A' ? (
            <>
              <CartaoAutomatico ligado={ligado} pausado={pausado} aoMudar={setLigado} />
              <CartaoLote
                data={data}
                aoMudarData={setData}
                contagem={contagem}
                iniciado={iniciado}
                aoSubir={() => setConfirma(true)}
              />
              <CartaoAndamento
                dados={contagens}
                iniciado={iniciado}
                carregando={carregando}
                desatualizado={desatualizado}
              />
              <CartaoErros
                lista={listaErros}
                carregando={carregando}
                desatualizado={desatualizado}
                aoTentar={tentarDeNovo}
              />
            </>
          ) : (
            <>
              <CartaoAutomatico ligado={ligado} pausado={pausado} aoMudar={setLigado} compacto />
              <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
                <CartaoLote
                  data={data}
                  aoMudarData={setData}
                  contagem={contagem}
                  iniciado={iniciado}
                  aoSubir={() => setConfirma(true)}
                  compacto
                />
                <CartaoAndamento
                  dados={contagens}
                  iniciado={iniciado}
                  carregando={carregando}
                  desatualizado={desatualizado}
                  compacto
                />
              </div>
              <CartaoErros
                lista={listaErros}
                carregando={carregando}
                desatualizado={desatualizado}
                aoTentar={tentarDeNovo}
              />
            </>
          )}
        </PageContent>
      </Shell>

      {confirma && (
        <FormDialog
          open
          onOpenChange={(aberta) => !aberta && setConfirma(false)}
          title="Subir lote"
          submitLabel="Subir lote"
          pending={false}
          onSubmit={(event) => {
            event.preventDefault()
            subirLote()
          }}
        >
          <div className="flex flex-col gap-3">
            <p className="body">
              Os <strong className="mono-num font-semibold">{contagensPorData[data] ?? 73}</strong>{' '}
              chamados encerrados desde <strong>{formatarData(data)}</strong> que ainda não foram
              lançados vão entrar na fila do robô.
            </p>
            <p className="body text-ink-soft">
              O lançamento acontece em segundo plano, um por vez. Acompanhe nesta tela; os chamados
              que já foram lançados não entram de novo.
            </p>
          </div>
        </FormDialog>
      )}

      {!captura && (
        <div className="fixed bottom-3 left-1/2 z-50 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-lg border border-line bg-card p-2 text-xs shadow-lg">
          <strong>Protótipo #420</strong>
          <label className="flex items-center gap-1">
            Variante
            <select
              aria-label="Variante"
              className="rounded-(--radius-7) border border-line bg-card px-1.5 py-1"
              value={variante}
              onChange={(event) => setVariante(event.target.value as Variante)}
            >
              <option value="A">A — seções empilhadas</option>
              <option value="B">B — lote ao lado do andamento</option>
            </select>
          </label>
          <label className="flex items-center gap-1">
            Estado
            <select
              aria-label="Estado"
              className="rounded-(--radius-7) border border-line bg-card px-1.5 py-1"
              value={estado}
              onChange={(event) => trocarEstado(event.target.value as Estado)}
            >
              <option value="ocioso">Ocioso</option>
              <option value="andamento">Em andamento</option>
              <option value="concluido">Concluído com erros</option>
              <option value="limpo">Concluído sem erros</option>
              <option value="vazio">Nada a lançar</option>
              <option value="carregando">Carregando</option>
              <option value="erro-rede">Erro de rede</option>
            </select>
          </label>
          <label className="flex items-center gap-1">
            Tema
            <select
              aria-label="Tema"
              className="rounded-(--radius-7) border border-line bg-card px-1.5 py-1"
              value={tema}
              onChange={(event) => setTema(event.target.value as Tema)}
            >
              <option value="claro">Claro</option>
              <option value="escuro">Escuro</option>
            </select>
          </label>
          <label className="flex items-center gap-1">
            <input
              type="checkbox"
              checked={pausado}
              onChange={(event) => {
                setPausado(event.target.checked)
                if (event.target.checked) {
                  setLigado(false)
                }
              }}
            />
            Pausa
          </label>
          <label className="flex items-center gap-1">
            <input
              type="checkbox"
              checked={confirma}
              onChange={(event) => setConfirma(event.target.checked)}
            />
            Confirmação
          </label>
          <label className="flex items-center gap-1">
            <input
              type="checkbox"
              checked={menu}
              onChange={(event) => setMenu(event.target.checked)}
            />
            Menu
          </label>
          <span className="basis-full text-center text-ink-faint">
            A data começa vazia; escolha uma para ver a contagem. “Tentar de novo” tira o erro da
            lista e devolve o chamado para A lançar.
          </span>
        </div>
      )}
    </>
  )
}

function Shell({
  tema,
  menu,
  aoAbrirMenu,
  aoIrParaSistemaLegado,
  children,
}: {
  tema: Tema
  menu: boolean
  aoAbrirMenu: (aberto: boolean) => void
  aoIrParaSistemaLegado: () => void
  children: ReactNode
}) {
  const item = (nome: string) => <p className="rounded-(--radius-7) px-2 py-2">{nome}</p>
  return (
    <div
      className="flex h-dvh flex-col bg-background text-foreground"
      style={{ '--header-height': '3.5rem' } as CSSProperties}
    >
      <header className="flex h-(--header-height) shrink-0 items-center gap-2.5 border-b border-line bg-card px-2 md:px-4">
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
        <aside className="hidden w-(--sidebar-width) shrink-0 flex-col gap-1 border-r border-line bg-card px-3 py-4 text-sm md:flex">
          {item('Dashboard')}
          <p className="overline px-2 pt-4 pb-1 text-ink-faint">Helpdesk</p>
          {item('Atendimentos')}
          {item('Chamados')}
          {item('Contatos')}
          {item('Conexão')}
          <p className="overline px-2 pt-6 pb-1 text-ink-faint">Cadastro</p>
          {item('Órgãos')}
          {item('Módulos')}
          {item('Assuntos')}
          {item('Setores')}
          <div className="mt-auto border-t border-line-soft pt-2">
            <p className="caption truncate px-2 pb-1 text-ink-faint">Thiago Calazans</p>
            <DropdownMenu open={menu} onOpenChange={aoAbrirMenu}>
              <DropdownMenuTrigger className="flex w-full items-center gap-2 rounded-(--radius-7) px-2 py-2 text-sm hover:bg-surface-2">
                <Settings strokeWidth={1.7} className="size-[15px]" aria-hidden />
                <span>Configurações</span>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="start" className="min-w-60">
                <DropdownMenuItem onClick={aoIrParaSistemaLegado}>
                  <Users strokeWidth={1.7} aria-hidden />
                  Usuários
                </DropdownMenuItem>
                <DropdownMenuItem onClick={aoIrParaSistemaLegado}>
                  <Database strokeWidth={1.7} aria-hidden />
                  Sistema legado
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem>
                  <KeyRound strokeWidth={1.7} aria-hidden />
                  Alterar senha
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <LogOut strokeWidth={1.7} aria-hidden />
                  Sair
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </aside>
        {/* A Topbar é sticky dentro do main que rola; aqui o main já começa abaixo
            da barra do app, então a altura dela não se soma de novo. */}
        <main
          className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto"
          style={{ '--header-height': '0px' } as CSSProperties}
        >
          {children}
        </main>
      </div>
    </div>
  )
}
