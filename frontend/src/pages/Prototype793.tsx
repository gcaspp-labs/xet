// PROTÓTIPO #793 — descartável, não vai para a main.
// Dashboard do atendente (spec #789, filha #793): a tela inicial dele com as listas ao vivo
// Fila, Em atendimento e Pendentes do próprio setor, sem filtros, sem "No período", sem números,
// sem gráficos e sem a tabela por atendente. A tela dos perfis supervisor e administrador não
// muda (é a #792).
// Três versões da disposição, trocadas pelo parâmetro ?variante=:
//   A · Fila e Em atendimento lado a lado, Pendentes na faixa inteira embaixo
//   B · Em atendimento primeiro, na faixa inteira; Fila e Pendentes lado a lado embaixo
//   C · uma lista de cada vez, em abas com a contagem
//   ?prototype=793&variante=A|B|C&estado=normal|vazio&tema=claro|escuro&texto=normal|maior
//   &aba=fila|atendimento|pendentes&captura=1
// Dados fictícios (o repositório é público).
import {
  ArrowRight,
  Bell,
  BookUser,
  Boxes,
  Building2,
  ChevronLeft,
  ChevronRight,
  CirclePause,
  ClipboardCheck,
  Inbox,
  Landmark,
  LayoutDashboard,
  Menu,
  MessagesSquare,
  QrCode,
  Tags,
  UserCheck,
  Users,
  X,
} from 'lucide-react'
import { type CSSProperties, useEffect, useState } from 'react'
import symbol from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo.svg'
import symbolDark from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo-escuro.svg'
import { Topbar, PageContent } from '@/components/Topbar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyMedia } from '@/components/ui/empty'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'

// --- parâmetros -------------------------------------------------------------

type Variante = 'A' | 'B' | 'C'
type Estado = 'normal' | 'vazio'
type Tema = 'claro' | 'escuro'
type Texto = 'normal' | 'maior'
type Aba = 'fila' | 'atendimento' | 'pendentes'

const params = new URLSearchParams(window.location.search)
const captura = params.get('captura') === '1'
const variante = (params.get('variante') ?? 'A').toUpperCase() as Variante
const estado = (params.get('estado') ?? 'normal') as Estado
const tema = (params.get('tema') ?? 'claro') as Tema
const texto = (params.get('texto') ?? 'normal') as Texto
const abaInicial = (params.get('aba') ?? 'fila') as Aba

const rotuloDaVariante: Record<Variante, string> = {
  A: 'Fila e Em atendimento lado a lado, Pendentes embaixo',
  B: 'Em atendimento primeiro, Fila e Pendentes embaixo',
  C: 'Uma lista de cada vez, em abas',
}
const variantes: Variante[] = ['A', 'B', 'C']

function trocarParam(mudancas: Record<string, string | undefined>) {
  const url = new URL(window.location.href)
  url.searchParams.set('prototype', '793')
  for (const [chave, valor] of Object.entries(mudancas)) {
    if (valor) url.searchParams.set(chave, valor)
    else url.searchParams.delete(chave)
  }
  window.location.href = url.toString()
}

// --- dados fictícios --------------------------------------------------------

type Chamado = {
  id: number
  contato: string
  protocolo: string
  orgao: string
  chegouHa: string
  responsavel?: string
  eu?: boolean
  desdeHa?: string
  motivo?: string
  paradoHa?: string
}

const eu = 'Larissa Mendes'
const setor = 'Suporte Sistemas'

const fila: Chamado[] = [
  {
    id: 482,
    contato: 'Mariana Alves',
    protocolo: '2026-000482',
    orgao: 'Prefeitura de Itupeva',
    chegouHa: '12 min',
  },
  {
    id: 481,
    contato: 'Jonas Prado',
    protocolo: '2026-000481',
    orgao: 'Câmara de Indaiatuba',
    chegouHa: '26 min',
  },
  {
    id: 479,
    contato: 'Cleide Ferreira',
    protocolo: '2026-000479',
    orgao: 'Prefeitura de Itupeva',
    chegouHa: '48 min',
  },
  {
    id: 476,
    contato: 'Sérgio Matos',
    protocolo: '2026-000476',
    orgao: 'Itupeva Previdência',
    chegouHa: '1 h 12 min',
  },
  {
    id: 474,
    contato: 'Aline Souza',
    protocolo: '2026-000474',
    orgao: 'Não cadastrado',
    chegouHa: '2 h 04 min',
  },
  {
    id: 471,
    contato: 'Edson Barros',
    protocolo: '2026-000471',
    orgao: 'Prefeitura de Itupeva',
    chegouHa: '2 h 38 min',
  },
  {
    id: 469,
    contato: 'Vera Lúcia Antunes',
    protocolo: '2026-000469',
    orgao: 'Câmara de Indaiatuba',
    chegouHa: '3 h 15 min',
  },
]

const atendimento: Chamado[] = [
  {
    id: 470,
    contato: 'Roberto Nunes',
    protocolo: '2026-000470',
    orgao: 'Prefeitura de Itupeva',
    chegouHa: '8 min',
    eu: true,
    desdeHa: '6 min',
  },
  {
    id: 468,
    contato: 'Silvana Rocha',
    protocolo: '2026-000468',
    orgao: 'Câmara de Indaiatuba',
    chegouHa: '22 min',
    responsavel: 'Carlos Menezes',
    desdeHa: '18 min',
  },
  {
    id: 465,
    contato: 'Paulo Henrique Lima',
    protocolo: '2026-000465',
    orgao: 'Prefeitura de Itupeva',
    chegouHa: '41 min',
    responsavel: 'Bruno Tavares',
    desdeHa: '35 min',
  },
  {
    id: 461,
    contato: 'Débora Castro',
    protocolo: '2026-000461',
    orgao: 'Itupeva Previdência',
    chegouHa: '1 h 05 min',
    responsavel: 'Patrícia Lopes',
    desdeHa: '58 min',
  },
  {
    id: 458,
    contato: 'Marcos Vinícius',
    protocolo: '2026-000458',
    orgao: 'Não cadastrado',
    chegouHa: '2 h 18 min',
    responsavel: 'Renata Dias',
    desdeHa: '2 h 02 min',
  },
  {
    id: 455,
    contato: 'Tatiane Rocha',
    protocolo: '2026-000455',
    orgao: 'Câmara de Indaiatuba',
    chegouHa: '3 h 02 min',
    eu: true,
    desdeHa: '2 h 48 min',
  },
]

const pendentes: Chamado[] = [
  {
    id: 483,
    contato: 'Helena Pires',
    protocolo: '2026-000483',
    orgao: 'Prefeitura de Itupeva',
    chegouHa: '',
    motivo: 'Aguardando documento do órgão',
    paradoHa: '35 min',
  },
  {
    id: 480,
    contato: 'Cláudio Reis',
    protocolo: '2026-000480',
    orgao: 'Câmara de Indaiatuba',
    chegouHa: '',
    motivo: 'Aguardando retorno do contato',
    paradoHa: '1 h 40 min',
  },
  {
    id: 477,
    contato: 'Denise Amaral',
    protocolo: '2026-000477',
    orgao: 'Itupeva Previdência',
    chegouHa: '',
    motivo: 'Aguardando o sistema legado',
    paradoHa: '2 h 52 min',
  },
  {
    id: 473,
    contato: 'Willian Teixeira',
    protocolo: '2026-000473',
    orgao: 'Prefeitura de Itupeva',
    chegouHa: '',
    motivo: 'Aguardando documento do órgão',
    paradoHa: '4 h 06 min',
  },
  {
    id: 466,
    contato: 'Sandra Guimarães',
    protocolo: '2026-000466',
    orgao: 'Não cadastrado',
    chegouHa: '',
    motivo: 'Aguardando retorno do contato',
    paradoHa: '1 dia 2 h',
  },
  {
    id: 462,
    contato: 'Otávio Ferraz',
    protocolo: '2026-000462',
    orgao: 'Câmara de Indaiatuba',
    chegouHa: '',
    motivo: 'Aguardando o sistema legado',
    paradoHa: '2 dias 4 h',
  },
]

const vazia = estado === 'vazio'
const listaFila = vazia ? [] : fila
const listaAtendimento = vazia ? [] : atendimento
const listaPendentes = vazia ? [] : pendentes

const porPagina = 5

// --- pedaços de tela --------------------------------------------------------

function Selo({ valor }: { valor: number }) {
  return <span className="mono-num font-semibold text-accent-strong">({valor})</span>
}

function Contato({ chamado }: { chamado: Chamado }) {
  return (
    <TableCell className="w-full max-w-0 whitespace-normal">
      <p className="body-strong truncate underline-offset-2 group-hover:text-accent-strong group-hover:underline">
        {chamado.contato}
      </p>
      <p className="caption truncate text-ink-faint">
        <span className="mono-num">{chamado.protocolo}</span>
        {' · '}
        {chamado.orgao}
      </p>
    </TableCell>
  )
}

function Paginacao({ total }: { total: number }) {
  const paginas = Math.max(1, Math.ceil(total / porPagina))
  if (total <= porPagina) {
    return null
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
      <p className="caption text-ink-soft">
        Página <span className="mono-num">1</span> de <span className="mono-num">{paginas}</span> ·{' '}
        <span className="mono-num">{total}</span> chamados
      </p>
      <nav aria-label="Paginação" className="flex items-center gap-1">
        <Button variant="outline" size="sm" disabled>
          <ChevronLeft strokeWidth={1.7} aria-hidden />
          Anterior
        </Button>
        {Array.from({ length: paginas }, (_, i) => i + 1).map((pagina) => (
          <Button key={pagina} variant={pagina === 1 ? 'default' : 'ghost'} size="sm">
            {pagina}
          </Button>
        ))}
        <Button variant="outline" size="sm">
          Próxima
          <ChevronRight strokeWidth={1.7} aria-hidden />
        </Button>
      </nav>
    </div>
  )
}

function SemChamados({ icone: Icone, frase }: { icone: typeof Inbox; frase: string }) {
  return (
    <Empty>
      <EmptyMedia>
        <Icone strokeWidth={1.7} aria-hidden />
      </EmptyMedia>
      <EmptyDescription>{frase}</EmptyDescription>
    </Empty>
  )
}

function LinhaDaFila({ chamado }: { chamado: Chamado }) {
  return (
    <TableRow className="group relative">
      <Contato chamado={chamado} />
      <TableCell className="whitespace-nowrap text-right">
        <p className="mono-num">{chamado.chegouHa}</p>
        <p className="caption text-ink-faint">na fila</p>
      </TableCell>
      <TableCell className="w-0">
        <div className="flex items-center justify-end gap-1">
          <Button size="sm" aria-label={`Assumir chamado de ${chamado.contato}`}>
            <UserCheck strokeWidth={1.7} aria-hidden />
            Assumir
          </Button>
          <Button variant="ghost" size="icon" aria-label={`Cancelar chamado de ${chamado.contato}`}>
            <X strokeWidth={1.7} aria-hidden />
          </Button>
        </div>
      </TableCell>
    </TableRow>
  )
}

function LinhaDoAtendimento({ chamado }: { chamado: Chamado }) {
  return (
    <TableRow className="group relative">
      <Contato chamado={chamado} />
      <TableCell className="whitespace-nowrap text-right">
        {chamado.eu ? <Badge tone="success">Você</Badge> : <p>{chamado.responsavel}</p>}
        <p className="caption text-ink-faint">há {chamado.desdeHa}</p>
      </TableCell>
    </TableRow>
  )
}

function LinhaDoPendente({ chamado, compacto }: { chamado: Chamado; compacto?: boolean }) {
  return (
    <TableRow className="group relative">
      <TableCell className={cn('max-w-0 whitespace-normal', compacto ? 'w-[11rem]' : 'w-[16rem]')}>
        <p className="body-strong truncate underline-offset-2 group-hover:text-accent-strong group-hover:underline">
          {chamado.contato}
        </p>
        <p className="caption truncate text-ink-faint">
          <span className="mono-num">{chamado.protocolo}</span>
          {!compacto && ` · ${chamado.orgao}`}
        </p>
      </TableCell>
      <TableCell className="max-w-0 whitespace-normal">
        <p className="body truncate">{chamado.motivo}</p>
      </TableCell>
      <TableCell className="w-[100px] whitespace-nowrap text-right">
        <p className="mono-num">{chamado.paradoHa}</p>
      </TableCell>
    </TableRow>
  )
}

function ItemDaFila({ chamado }: { chamado: Chamado }) {
  return (
    <li className="flex flex-col gap-1 px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <p className="body-strong min-w-0 flex-1 truncate">{chamado.contato}</p>
        <div className="flex shrink-0 items-center gap-1">
          <Button size="sm" aria-label={`Assumir chamado de ${chamado.contato}`}>
            <UserCheck strokeWidth={1.7} aria-hidden />
            Assumir
          </Button>
          <Button variant="ghost" size="icon" aria-label={`Cancelar chamado de ${chamado.contato}`}>
            <X strokeWidth={1.7} aria-hidden />
          </Button>
        </div>
      </div>
      <p className="caption truncate text-ink-faint">
        <span className="mono-num">{chamado.chegouHa}</span>
        {' · '}
        <span className="mono-num">{chamado.protocolo}</span>
        {' · '}
        {chamado.orgao}
      </p>
    </li>
  )
}

function ItemDoAtendimento({ chamado }: { chamado: Chamado }) {
  return (
    <li className="flex flex-col gap-1 px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <p className="body-strong min-w-0 flex-1 truncate">{chamado.contato}</p>
        {chamado.eu ? (
          <Badge tone="success">Você</Badge>
        ) : (
          <p className="shrink-0 truncate">{chamado.responsavel}</p>
        )}
      </div>
      <p className="caption truncate text-ink-faint">
        há <span className="mono-num">{chamado.desdeHa}</span>
        {' · '}
        <span className="mono-num">{chamado.protocolo}</span>
        {' · '}
        {chamado.orgao}
      </p>
    </li>
  )
}

function ItemDoPendente({ chamado }: { chamado: Chamado }) {
  return (
    <li className="flex flex-col gap-1 px-4 py-3">
      <div className="flex items-start justify-between gap-3">
        <p className="body-strong min-w-0 flex-1 truncate">{chamado.contato}</p>
        <p className="mono-num shrink-0">{chamado.paradoHa}</p>
      </div>
      <p className="caption truncate text-ink-faint">
        <span className="mono-num">{chamado.protocolo}</span>
        {' · '}
        {chamado.orgao}
      </p>
      <p className="body truncate">{chamado.motivo}</p>
    </li>
  )
}

function Cabecalho({
  id,
  titulo,
  total,
  descricao,
  acao,
}: {
  id: string
  titulo: string
  total: number
  descricao?: string
  acao?: React.ReactNode
}) {
  return (
    <CardHeader className="bg-muted">
      <CardTitle id={id}>
        {titulo} <Selo valor={total} />
      </CardTitle>
      {descricao && <CardDescription>{descricao}</CardDescription>}
      {acao && <CardAction>{acao}</CardAction>}
    </CardHeader>
  )
}

// --- os três cartões --------------------------------------------------------

function CartaoFila({ titulo = true, colunas = false }: { titulo?: boolean; colunas?: boolean }) {
  const chamados = listaFila.slice(0, porPagina)
  return (
    <Card role="region" aria-labelledby="fila-titulo" aria-label={titulo ? undefined : 'Fila'}>
      {titulo && <Cabecalho id="fila-titulo" titulo="Fila" total={listaFila.length} />}
      {listaFila.length === 0 ? (
        <SemChamados icone={Inbox} frase="Nenhum chamado na fila." />
      ) : (
        <>
          <div className="hidden md:block">
            <Table>
              {colunas && (
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-ink">Chamado</TableHead>
                    <TableHead className="w-[130px] whitespace-nowrap text-right text-ink">
                      Na fila há
                    </TableHead>
                    <TableHead className="w-[130px]">
                      <span className="sr-only">Ações</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
              )}
              <TableBody>
                {chamados.map((chamado) => (
                  <LinhaDaFila key={chamado.id} chamado={chamado} />
                ))}
              </TableBody>
            </Table>
          </div>
          <ul className="divide-y divide-line-soft md:hidden">
            {chamados.map((chamado) => (
              <ItemDaFila key={chamado.id} chamado={chamado} />
            ))}
          </ul>
          <Paginacao total={listaFila.length} />
        </>
      )}
    </Card>
  )
}

function CartaoAtendimento({
  titulo = true,
  colunas = false,
}: {
  titulo?: boolean
  colunas?: boolean
}) {
  const chamados = listaAtendimento.slice(0, porPagina)
  return (
    <Card
      role="region"
      aria-labelledby="atendimento-titulo"
      aria-label={titulo ? undefined : 'Em atendimento'}
    >
      {titulo && (
        <Cabecalho
          id="atendimento-titulo"
          titulo="Em atendimento"
          total={listaAtendimento.length}
        />
      )}
      {listaAtendimento.length === 0 ? (
        <SemChamados icone={MessagesSquare} frase="Nenhum chamado em atendimento." />
      ) : (
        <>
          <div className="hidden md:block">
            <Table>
              {colunas && (
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-ink">Chamado</TableHead>
                    <TableHead className="w-[200px] whitespace-nowrap text-right text-ink">
                      Responsável
                    </TableHead>
                  </TableRow>
                </TableHeader>
              )}
              <TableBody>
                {chamados.map((chamado) => (
                  <LinhaDoAtendimento key={chamado.id} chamado={chamado} />
                ))}
              </TableBody>
            </Table>
          </div>
          <ul className="divide-y divide-line-soft md:hidden">
            {chamados.map((chamado) => (
              <ItemDoAtendimento key={chamado.id} chamado={chamado} />
            ))}
          </ul>
          <Paginacao total={listaAtendimento.length} />
        </>
      )}
    </Card>
  )
}

const cabecalhoPendentes = (compacto?: boolean) => (
  <TableHeader>
    <TableRow>
      <TableHead className={cn('text-ink', compacto ? 'w-[11rem]' : 'w-[16rem]')}>
        Chamado
      </TableHead>
      <TableHead className="text-ink">Motivo</TableHead>
      <TableHead className="w-[100px] whitespace-nowrap text-right text-ink">Parado há</TableHead>
    </TableRow>
  </TableHeader>
)

function CartaoPendentes({
  compacto,
  titulo = true,
  colunas = true,
}: {
  compacto?: boolean
  titulo?: boolean
  colunas?: boolean
}) {
  return (
    <Card
      role="region"
      aria-labelledby="pendentes-titulo"
      aria-label={titulo ? undefined : 'Pendentes'}
    >
      {titulo && (
        <Cabecalho
          id="pendentes-titulo"
          titulo="Pendentes"
          total={listaPendentes.length}
          descricao={
            listaPendentes.length > 0 ? 'Os 10 parados há mais tempo, primeiro' : undefined
          }
          acao={
            <span className="caption inline-flex items-center gap-1 whitespace-nowrap text-accent-strong underline-offset-2 hover:underline">
              Ver todos
              <ArrowRight strokeWidth={1.7} className="size-3.5" aria-hidden />
            </span>
          }
        />
      )}
      {listaPendentes.length === 0 ? (
        <SemChamados icone={CirclePause} frase="Nenhum chamado pendente" />
      ) : (
        <>
          <div className="hidden md:block">
            <Table>
              {colunas && cabecalhoPendentes(compacto)}
              <TableBody>
                {listaPendentes.map((chamado) => (
                  <LinhaDoPendente key={chamado.id} chamado={chamado} compacto={compacto} />
                ))}
              </TableBody>
            </Table>
          </div>
          <ul className="divide-y divide-line-soft md:hidden">
            {listaPendentes.map((chamado) => (
              <ItemDoPendente key={chamado.id} chamado={chamado} />
            ))}
          </ul>
        </>
      )}
    </Card>
  )
}

// --- as três versões --------------------------------------------------------

function VersaoA() {
  return (
    <>
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <CartaoFila />
        <CartaoAtendimento />
      </div>
      <CartaoPendentes />
    </>
  )
}

function VersaoB() {
  return (
    <>
      <CartaoAtendimento titulo colunas />
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <CartaoFila />
        <CartaoPendentes compacto />
      </div>
    </>
  )
}

function VersaoC() {
  const [aba, setAba] = useState<Aba>(abaInicial)
  return (
    <Tabs
      value={aba}
      onValueChange={(valor) => {
        const proxima = valor as Aba
        setAba(proxima)
        if (!captura) {
          const url = new URL(window.location.href)
          url.searchParams.set('aba', proxima)
          window.history.replaceState(null, '', url.toString())
        }
      }}
    >
      <TabsList>
        <TabsTrigger value="fila">
          Fila <Selo valor={listaFila.length} />
        </TabsTrigger>
        <TabsTrigger value="atendimento">
          <span className="sm:hidden">Atendimento</span>
          <span className="hidden sm:inline">Em atendimento</span>{' '}
          <Selo valor={listaAtendimento.length} />
        </TabsTrigger>
        <TabsTrigger value="pendentes">
          Pendentes <Selo valor={listaPendentes.length} />
        </TabsTrigger>
      </TabsList>
      <TabsContent value="fila">
        <CartaoFila titulo={false} colunas />
      </TabsContent>
      <TabsContent value="atendimento">
        <CartaoAtendimento titulo={false} colunas />
      </TabsContent>
      <TabsContent value="pendentes">
        <CartaoPendentes titulo={false} colunas />
        <p className="caption px-1 text-accent-strong">
          <span className="inline-flex items-center gap-1 hover:underline">
            Ver todos os pendentes em Chamados
            <ArrowRight strokeWidth={1.7} className="size-3.5" aria-hidden />
          </span>
        </p>
      </TabsContent>
    </Tabs>
  )
}

// --- casca do app -----------------------------------------------------------

function Sidebar({
  usuario,
  setorNome,
  temaAtual,
}: {
  usuario: string
  setorNome: string
  temaAtual: Tema
}) {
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
        <img
          src={temaAtual === 'escuro' ? symbolDark : symbol}
          alt=""
          className="size-7 shrink-0"
        />
        <div className="min-w-0 flex-1">
          <p className="body-strong truncate">{usuario}</p>
          <p className="caption truncate text-ink-soft">{setorNome}</p>
        </div>
        <Users strokeWidth={1.7} className="size-[15px] shrink-0 text-ink-faint" aria-hidden />
      </div>
    </aside>
  )
}

function Shell({
  temaAtual,
  usuario,
  setorNome,
  children,
}: {
  temaAtual: Tema
  usuario: string
  setorNome: string
  children: React.ReactNode
}) {
  return (
    <div
      className={cn('flex flex-col bg-background text-foreground', captura ? 'min-h-dvh' : 'h-dvh')}
      style={{ '--header-height': '3.5rem' } as CSSProperties}
    >
      <header className="flex h-(--header-height) shrink-0 items-center gap-2.5 border-b border-line bg-card px-2 md:px-4">
        <Button variant="ghost" size="icon" aria-label="Abrir menu" className="md:hidden">
          <Menu strokeWidth={1.7} aria-hidden />
        </Button>
        <img
          src={temaAtual === 'escuro' ? symbolDark : symbol}
          alt=""
          className="size-8 shrink-0"
        />
        <div className="min-w-0 flex-1">
          <p className="body-strong truncate">GCASPP</p>
          <p className="caption truncate text-ink-soft">Central de Atendimento</p>
        </div>
        <Button variant="outline" size="icon" aria-label="Notificações">
          <Bell strokeWidth={1.7} aria-hidden />
        </Button>
      </header>
      <div className="flex min-h-0 flex-1">
        <Sidebar usuario={usuario} setorNome={setorNome} temaAtual={temaAtual} />
        {/* A Topbar é sticky dentro do main; aqui o main já começa abaixo da barra do app. */}
        <main
          className={cn('flex min-w-0 flex-1 flex-col', captura ? '' : 'min-h-0 overflow-hidden')}
          style={{ '--header-height': '0px' } as CSSProperties}
        >
          {children}
        </main>
      </div>
    </div>
  )
}

// --- barra do protótipo -----------------------------------------------------

function ControleBarra() {
  if (captura) return null
  const opcao = (ativo: boolean) =>
    cn(
      'rounded-(--radius-7) px-2 py-1 text-[calc(12px*var(--text-scale))]',
      ativo ? 'bg-accent text-on-accent' : 'text-ink-soft hover:bg-surface-2',
    )
  const esquerda =
    variantes[(variantes.indexOf(variante) + variantes.length - 1) % variantes.length]
  const direita = variantes[(variantes.indexOf(variante) + 1) % variantes.length]
  return (
    <div className="fixed bottom-4 left-1/2 z-50 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-(--radius-12) border border-line bg-card px-3 py-2 shadow-(--shadow)">
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Versão ${esquerda}`}
          onClick={() => trocarParam({ variante: esquerda })}
        >
          <ChevronLeft strokeWidth={1.7} aria-hidden />
        </Button>
        <span className="body-strong whitespace-nowrap">
          {variante} · {rotuloDaVariante[variante]}
        </span>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Versão ${direita}`}
          onClick={() => trocarParam({ variante: direita })}
        >
          <ChevronRight strokeWidth={1.7} aria-hidden />
        </Button>
      </div>
      <span className="mx-1 hidden h-5 w-px bg-line md:block" aria-hidden />
      <div className="hidden items-center gap-1 md:flex">
        <span className="caption text-ink-faint">Versão</span>
        {variantes.map((valor) => (
          <button
            key={valor}
            type="button"
            className={opcao(variante === valor)}
            onClick={() => trocarParam({ variante: valor })}
          >
            {valor}
          </button>
        ))}
      </div>
      <span className="mx-1 hidden h-5 w-px bg-line md:block" aria-hidden />
      <div className="hidden items-center gap-1 md:flex">
        <span className="caption text-ink-faint">Estado</span>
        {(
          [
            ['normal', 'Com chamados'],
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

export default function Prototype793() {
  useEffect(() => {
    if (tema === 'escuro') {
      document.documentElement.dataset.theme = 'dark'
    } else {
      document.documentElement.dataset.theme = 'light'
    }
    if (texto === 'maior') {
      document.documentElement.dataset.textSize = 'larger'
    }
    const aoTeclar = (evento: KeyboardEvent) => {
      const alvo = evento.target as HTMLElement
      if (evento.key.startsWith('Arrow') && !alvo.closest('input, textarea, [contenteditable]')) {
        evento.preventDefault()
        const passo = evento.key === 'ArrowRight' ? 1 : -1
        const indice = (variantes.indexOf(variante) + passo + variantes.length) % variantes.length
        trocarParam({ variante: variantes[indice] })
      }
    }
    window.addEventListener('keydown', aoTeclar)
    return () => {
      delete document.documentElement.dataset.theme
      delete document.documentElement.dataset.textSize
      window.removeEventListener('keydown', aoTeclar)
    }
  }, [])

  return (
    <Shell temaAtual={tema} usuario={eu} setorNome={setor}>
      <Topbar title="Dashboard" breadcrumb={setor} />
      <div className={captura ? '' : 'min-h-0 flex-1 overflow-y-auto'}>
        <PageContent>
          {variante === 'A' && <VersaoA />}
          {variante === 'B' && <VersaoB />}
          {variante === 'C' && <VersaoC />}
          <p className="caption text-ink-faint">
            Ao vivo. As listas se atualizam sozinhas quando um chamado muda.
          </p>
        </PageContent>
      </div>
      <ControleBarra />
    </Shell>
  )
}
