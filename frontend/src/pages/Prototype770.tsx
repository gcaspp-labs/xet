// PROTÓTIPO #770 — descartável, não vai para a main.
// Spec #765: um protótipo só cobre a #770 (tela Configurações › Sistema legado nos três
// perfis, filtro de usuário e Lançado manualmente na lista de erros), a #771 (estado e ação
// Lançado manualmente na listagem de Atendimentos, número opcional e desfazer) e a #773
// (Lançar em lote e Andamento lado a lado no desktop).
//   ?prototype=770&variant=A|B|C&perfil=atendente|supervisor|admin
//   &tela=legado|atendimentos&tema=claro|escuro&filtro=todos|ana|carlos|juliana|marcos|renata
//   &pausado=1&recusa=1&janela=manual|desfazer&captura=1
// Dados fictícios (o repositório é público).
import {
  Bell,
  BookUser,
  Boxes,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Landmark,
  LayoutDashboard,
  ListPlus,
  Menu,
  MessagesSquare,
  QrCode,
  RefreshCw,
  RotateCcw,
  Tags,
  TriangleAlert,
  Undo2,
  Upload,
  Users,
} from 'lucide-react'
import { type CSSProperties, Fragment, type ReactNode, useState } from 'react'
import { toast } from 'sonner'
import symbol from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo.svg'
import symbolDark from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo-escuro.svg'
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
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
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
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/utils'

// --- parâmetros -------------------------------------------------------------

type Variante = 'A' | 'B' | 'C'
type Perfil = 'atendente' | 'supervisor' | 'admin'
type Tela = 'legado' | 'atendimentos'
type Tema = 'claro' | 'escuro'

const params = new URLSearchParams(window.location.search)
const captura = params.get('captura') === '1'
const varianteInicial = (params.get('variant') ?? 'A') as Variante
const perfilInicial = (params.get('perfil') ?? 'admin') as Perfil
const telaInicial = (params.get('tela') ?? 'legado') as Tela
const temaInicial = (params.get('tema') ?? 'claro') as Tema
const filtroInicial = params.get('filtro') ?? 'todos'
const pausado = params.get('pausado') === '1'
const recusa = params.get('recusa') === '1'
const janelaInicial = params.get('janela')

function trocarParam(mudancas: Record<string, string>) {
  const url = new URL(window.location.href)
  for (const [chave, valor] of Object.entries(mudancas)) {
    if (valor) url.searchParams.set(chave, valor)
    else url.searchParams.delete(chave)
  }
  window.location.href = url.toString()
}

// --- dados fictícios --------------------------------------------------------

type Usuario = {
  id: string
  nome: string
  setor: string
  papel: 'Atendente' | 'Supervisor' | 'Administrador'
}

const usuarios: Usuario[] = [
  { id: 'ana', nome: 'Ana Paula Souza', setor: 'Suporte Sistemas', papel: 'Atendente' },
  { id: 'carlos', nome: 'Carlos Menezes', setor: 'Suporte Sistemas', papel: 'Supervisor' },
  { id: 'juliana', nome: 'Juliana Prado', setor: 'Protocolo', papel: 'Atendente' },
  { id: 'marcos', nome: 'Marcos Lima', setor: 'Suporte Sistemas', papel: 'Atendente' },
  { id: 'renata', nome: 'Renata Alves', setor: 'Financeiro', papel: 'Atendente' },
]

const doSetorDoSupervisor = ['ana', 'carlos', 'marcos']

const porPerfil: Record<Perfil, { usuario: string; userId: string }> = {
  atendente: { usuario: 'Ana Paula Souza', userId: 'ana' },
  supervisor: { usuario: 'Carlos Menezes', userId: 'carlos' },
  admin: { usuario: 'Thiago Calazans', userId: 'admin' },
}

const stats: Record<string, { lancados: number; erros: number; naFila: number }> = {
  ana: { lancados: 12, erros: 2, naFila: 3 },
  carlos: { lancados: 9, erros: 1, naFila: 2 },
  juliana: { lancados: 9, erros: 1, naFila: 2 },
  marcos: { lancados: 5, erros: 1, naFila: 4 },
  renata: { lancados: 7, erros: 2, naFila: 1 },
  supervisor: { lancados: 26, erros: 4, naFila: 9 },
  todos: { lancados: 42, erros: 7, naFila: 12 },
}

type ErroLegado = {
  id: number
  protocolo: string
  contato: string
  organizacao: string
  motivo: string
  tentativas: number
  encerradoPor: string
}

const errosBase: ErroLegado[] = [
  {
    id: 1,
    protocolo: '2026-000451',
    contato: 'Maria Oliveira',
    organizacao: 'Prefeitura de Hortolândia',
    motivo:
      'Usuário não encontrado no legado. Cadastre Ana Paula Souza no 4R e preencha o de-para antes de tentar de novo.',
    tentativas: 0,
    encerradoPor: 'ana',
  },
  {
    id: 2,
    protocolo: '2026-000443',
    contato: 'José Ferreira',
    organizacao: 'Prefeitura de Sumaré',
    motivo: 'Módulo não configurado: o módulo Protocolo não tem Sistema no legado.',
    tentativas: 0,
    encerradoPor: 'ana',
  },
  {
    id: 3,
    protocolo: '2026-000438',
    contato: 'Luciana Alves',
    organizacao: 'Câmara de Hortolândia',
    motivo: 'O 4R recusou a gravação: campo obrigatório não preenchido (Assunto).',
    tentativas: 2,
    encerradoPor: 'carlos',
  },
  {
    id: 4,
    protocolo: '2026-000429',
    contato: 'Paulo Santos',
    organizacao: 'Prefeitura de Monte Mor',
    motivo: 'Tempo esgotado ao conectar no 4R.',
    tentativas: 3,
    encerradoPor: 'marcos',
  },
  {
    id: 5,
    protocolo: '2026-000412',
    contato: 'Fernanda Dias',
    organizacao: 'Prefeitura de Campinas',
    motivo: 'Usuário não encontrado no legado. Cadastre Renata Alves no 4R.',
    tentativas: 0,
    encerradoPor: 'renata',
  },
  {
    id: 6,
    protocolo: '2026-000404',
    contato: 'Rafael Souza',
    organizacao: 'Câmara de Sumaré',
    motivo: 'O 4R recusou a gravação: município inválido.',
    tentativas: 1,
    encerradoPor: 'renata',
  },
  {
    id: 7,
    protocolo: '2026-000398',
    contato: 'Bruna Castro',
    organizacao: 'Prefeitura de Itupeva',
    motivo: 'Tempo esgotado ao conectar no 4R.',
    tentativas: 5,
    encerradoPor: 'juliana',
  },
]

type EstadoLegadoTipo = 'notSent' | 'queued' | 'sending' | 'launched' | 'failed' | 'manual'

const estadoMeta: Record<
  EstadoLegadoTipo,
  { rotulo: string; tone: 'neutral' | 'warning' | 'success' | 'danger' }
> = {
  notSent: { rotulo: 'Não enviado', tone: 'neutral' },
  queued: { rotulo: 'Na fila', tone: 'neutral' },
  sending: { rotulo: 'Enviando', tone: 'warning' },
  launched: { rotulo: 'Lançado', tone: 'success' },
  failed: { rotulo: 'Erro', tone: 'danger' },
  manual: { rotulo: 'Lançado manualmente', tone: 'success' },
}

type Linha = {
  id: number
  protocolo: string
  data: string
  contato: string
  telefone: string
  orgao: string
  setor: string
  responsavel: string
  encerradoPor: string
  assunto: string
  situacao: 'Encerrado' | 'Cancelado'
  legado: {
    estado: EstadoLegadoTipo
    numero?: string
    dataHora?: string
    marcadoPor?: string
    motivo?: string
  }
}

const linhasBase: Linha[] = [
  {
    id: 1,
    protocolo: '2026-000451',
    data: '09/12/2026 14:02',
    contato: 'Maria Oliveira',
    telefone: '(19) 99999-0001',
    orgao: 'Prefeitura de Hortolândia',
    setor: 'Suporte Sistemas',
    responsavel: 'Ana Paula Souza',
    encerradoPor: 'ana',
    assunto: 'Erro ao emitir boleto no portal',
    situacao: 'Encerrado',
    legado: { estado: 'notSent' },
  },
  {
    id: 2,
    protocolo: '2026-000443',
    data: '09/12/2026 11:20',
    contato: 'José Ferreira',
    telefone: '(19) 98888-0002',
    orgao: 'Prefeitura de Sumaré',
    setor: 'Suporte Sistemas',
    responsavel: 'Ana Paula Souza',
    encerradoPor: 'ana',
    assunto: 'Segunda via de IPTU',
    situacao: 'Encerrado',
    legado: {
      estado: 'failed',
      motivo: 'Usuário não encontrado no legado. Cadastre o atendente no 4R.',
    },
  },
  {
    id: 3,
    protocolo: '2026-000438',
    data: '09/12/2026 09:44',
    contato: 'Luciana Alves',
    telefone: '(19) 97777-0003',
    orgao: 'Câmara de Hortolândia',
    setor: 'Protocolo',
    responsavel: 'Carlos Menezes',
    encerradoPor: 'carlos',
    assunto: 'Cadastro de servidor',
    situacao: 'Encerrado',
    legado: { estado: 'launched', numero: '004821', dataHora: '09/12/2026 10:12' },
  },
  {
    id: 4,
    protocolo: '2026-000429',
    data: '08/12/2026 17:58',
    contato: 'Paulo Santos',
    telefone: '(19) 96666-0004',
    orgao: 'Prefeitura de Monte Mor',
    setor: 'Suporte Sistemas',
    responsavel: 'Ana Paula Souza',
    encerradoPor: 'ana',
    assunto: 'Acesso ao portal do cidadão',
    situacao: 'Encerrado',
    legado: {
      estado: 'manual',
      numero: '004754',
      marcadoPor: 'Ana Paula Souza',
      dataHora: '09/12/2026 14:32',
    },
  },
  {
    id: 5,
    protocolo: '2026-000412',
    data: '08/12/2026 15:11',
    contato: 'Fernanda Dias',
    telefone: '(19) 95555-0005',
    orgao: 'Prefeitura de Campinas',
    setor: 'Financeiro',
    responsavel: 'Renata Alves',
    encerradoPor: 'renata',
    assunto: 'Boleto não gerado',
    situacao: 'Encerrado',
    legado: { estado: 'queued' },
  },
  {
    id: 6,
    protocolo: '2026-000404',
    data: '08/12/2026 10:35',
    contato: 'Rafael Souza',
    telefone: '(19) 94444-0006',
    orgao: 'Câmara de Sumaré',
    setor: 'Protocolo',
    responsavel: 'Juliana Prado',
    encerradoPor: 'juliana',
    assunto: 'Troca de e-mail de contato',
    situacao: 'Encerrado',
    legado: { estado: 'notSent' },
  },
  {
    id: 7,
    protocolo: '2026-000398',
    data: '07/12/2026 16:20',
    contato: 'Bruna Castro',
    telefone: '(19) 93333-0007',
    orgao: 'Prefeitura de Itupeva',
    setor: 'Suporte Sistemas',
    responsavel: 'Marcos Lima',
    encerradoPor: 'marcos',
    assunto: 'Erro no agendamento',
    situacao: 'Encerrado',
    legado: {
      estado: 'failed',
      motivo: 'O 4R recusou a gravação: campo obrigatório não preenchido (Assunto).',
    },
  },
  {
    id: 8,
    protocolo: '2026-000385',
    data: '07/12/2026 13:02',
    contato: 'Diego Martins',
    telefone: '(19) 92222-0008',
    orgao: 'Prefeitura de Indaiatuba',
    setor: 'Suporte Sistemas',
    responsavel: 'Ana Paula Souza',
    encerradoPor: 'ana',
    assunto: 'Dúvida sobre protocolo',
    situacao: 'Encerrado',
    legado: {
      estado: 'manual',
      numero: '004702',
      marcadoPor: 'Carlos Menezes',
      dataHora: '08/12/2026 09:05',
    },
  },
]

// --- escopo por perfil e filtro --------------------------------------------

const nomeDe = (id: string) => usuarios.find((item) => item.id === id)?.nome ?? '—'

function escopo(perfil: Perfil, filtro: string): string {
  if (perfil === 'atendente') return porPerfil.atendente.userId
  if (filtro !== 'todos') return filtro
  return perfil === 'supervisor' ? 'supervisor' : 'todos'
}

function numerosDoEscopo(perfil: Perfil, filtro: string) {
  const chave = escopo(perfil, filtro)
  const base = stats[chave]
  return {
    lancados: base.lancados,
    erros: base.erros,
    naFila: base.naFila,
    total: base.lancados + base.erros + base.naFila,
  }
}

function alcance(perfil: Perfil, filtro: string): string {
  if (perfil === 'atendente') return 'Você vê só os chamados que você encerrou.'
  if (perfil === 'supervisor') {
    if (filtro === 'todos') return 'Você vê os chamados do setor Suporte Sistemas.'
    return `Você vê os chamados que ${nomeDe(filtro)} encerrou, no setor Suporte Sistemas.`
  }
  if (filtro === 'todos') return 'Você vê os chamados de todos os usuários.'
  return `Você vê os chamados que ${nomeDe(filtro)} encerrou.`
}

function usuariosDoFiltro(perfil: Perfil): Usuario[] {
  if (perfil === 'supervisor') {
    return usuarios.filter((item) => doSetorDoSupervisor.includes(item.id))
  }
  return usuarios
}

function filtroValido(perfil: Perfil, valor: string): string {
  if (perfil === 'atendente') return 'todos'
  const permitidos = usuariosDoFiltro(perfil).map((item) => item.id)
  return valor !== 'todos' && !permitidos.includes(valor) ? 'todos' : valor
}

// --- moldura ----------------------------------------------------------------

function Sidebar({
  tema,
  usuario,
  setor,
  tela,
}: {
  tema: Tema
  usuario: string
  setor: string
  tela: Tela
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
      {item('Dashboard', LayoutDashboard)}
      <p className="overline px-2 pt-3 pb-1 text-ink-faint">Helpdesk</p>
      {item('Atendimentos', ClipboardCheck, tela === 'atendimentos')}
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
  tela,
  children,
}: {
  tema: Tema
  usuario: string
  setor: string
  tela: Tela
  children: ReactNode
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
        <Sidebar tema={tema} usuario={usuario} setor={setor} tela={tela} />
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

// --- filtro de usuário ------------------------------------------------------

function FiltroUsuario({
  perfil,
  valor,
  onChange,
  compacto = false,
}: {
  perfil: Perfil
  valor: string
  onChange: (valor: string) => void
  compacto?: boolean
}) {
  if (perfil === 'atendente') {
    return (
      <div className="flex flex-wrap items-center gap-2">
        {!compacto && <span className="label text-ink-soft">Quem encerrou</span>}
        <Badge tone="neutral">Meus chamados</Badge>
        {!compacto && (
          <span className="caption text-ink-faint">Você não escolhe outro usuário.</span>
        )}
      </div>
    )
  }
  const opcoes = usuariosDoFiltro(perfil)
  const itens = [{ value: 'todos', label: 'Todos os usuários' }].concat(
    opcoes.map((item) => ({ value: item.id, label: item.nome })),
  )
  return (
    <Field className={compacto ? 'w-full' : 'w-full sm:w-[calc(240px*var(--text-scale))]'}>
      <FieldLabel htmlFor="legado-filtro">Quem encerrou</FieldLabel>
      <Select items={itens} value={valor} onValueChange={(next) => next && onChange(next)}>
        <SelectTrigger id="legado-filtro">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {itens.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  )
}

// --- pedaços da tela Sistema legado ----------------------------------------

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
  naFila,
  total,
}: {
  lancados: number
  comErro: number
  naFila: number
  total: number
}) {
  const pct = (n: number) => (total > 0 ? `${(n / total) * 100}%` : '0%')
  return (
    <div
      role="img"
      aria-label={`${lancados} lançados, ${comErro} com erro e ${naFila} na fila, de ${total}`}
      className="flex h-2 w-full overflow-hidden rounded-(--radius-pill) bg-surface-2"
    >
      <div className="h-full bg-success" style={{ width: pct(lancados) }} />
      <div className="h-full bg-danger" style={{ width: pct(comErro) }} />
    </div>
  )
}

function CartaoAutomatico({ ligado }: { ligado: boolean }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Lançamento automático</CardTitle>
        <CardDescription>
          Liga e desliga o lançamento sem deploy. A chave salva assim que você muda.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-1">
        <p className="body-strong">{ligado ? 'Ligado' : 'Desligado'}</p>
        <p className="caption text-ink-soft">
          {ligado
            ? 'Chamados encerrados entram na fila e o robô lança sozinho, de poucos em poucos minutos.'
            : 'Os chamados encerrados só entram na fila pelo lote. Os que já estão na fila continuam.'}
        </p>
      </CardContent>
    </Card>
  )
}

function AlertaPausa() {
  return (
    <Alert variant="warning" className="px-4 py-3">
      <TriangleAlert strokeWidth={1.7} aria-hidden />
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1">
          <AlertTitle className="body-strong">Lançamento pausado</AlertTitle>
          <AlertDescription>
            O 4R ficou indisponível em 09/12/2026 às 11:05. Nada foi perdido: o que faltava continua
            Na fila.
          </AlertDescription>
        </div>
        <Button variant="outline" size="sm" className="shrink-0">
          Retomar lançamentos
        </Button>
      </div>
    </Alert>
  )
}

function ConteudoLote({
  contagem,
  contagemRotulo,
  estreito = false,
}: {
  contagem: number
  contagemRotulo: string
  estreito?: boolean
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className={cn('flex flex-col gap-4', !estreito && 'sm:flex-row sm:items-end')}>
        <Field className="w-full sm:w-[calc(190px*var(--text-scale))]">
          <FieldLabel htmlFor="legado-data">Encerrados desde</FieldLabel>
          <Input id="legado-data" type="date" defaultValue="2026-12-01" />
        </Field>
        <div className="min-w-0 flex-1 sm:pb-2">
          <p className="body">
            <strong className="mono-num font-semibold">{contagem}</strong> chamados encerrados desde
            01/12/2026 ainda não lançados.
          </p>
          <p className="caption mt-1 text-ink-faint">{contagemRotulo}</p>
        </div>
      </div>
      <p className="caption text-ink-faint">
        Os chamados já lançados não entram de novo. O lote roda em segundo plano, um lançamento por
        vez.
      </p>
      <Button className="self-start">
        <Upload strokeWidth={1.7} aria-hidden />
        Subir lote
      </Button>
    </div>
  )
}

function CartaoLote({
  contagem,
  contagemRotulo,
  comTitulo = true,
  estreito = false,
}: {
  contagem: number
  contagemRotulo: string
  comTitulo?: boolean
  estreito?: boolean
}) {
  return (
    <Card>
      {comTitulo && (
        <CardHeader>
          <CardTitle>Lançar em lote</CardTitle>
          <CardDescription>
            Escolha desde quando lançar os chamados que já foram encerrados.
          </CardDescription>
        </CardHeader>
      )}
      <CardContent>
        <ConteudoLote contagem={contagem} contagemRotulo={contagemRotulo} estreito={estreito} />
      </CardContent>
    </Card>
  )
}

function ConteudoAndamento({
  numeros,
}: {
  numeros: { lancados: number; erros: number; naFila: number; total: number }
}) {
  const { lancados, erros, naFila, total } = numeros
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-3">
        <Metrica rotulo="Lançado" valor={lancados} cor="success" />
        <Metrica rotulo="Erro" valor={erros} cor="danger" />
        <Metrica rotulo="Na fila" valor={naFila} cor="neutral" />
      </div>
      <BarraAndamento lancados={lancados} comErro={erros} naFila={naFila} total={total} />
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <p className="caption text-ink-faint">{total} chamados no lote</p>
        <p className="caption flex items-center gap-1.5 text-warning-ink">
          <RefreshCw strokeWidth={1.7} className="size-[15px]" aria-hidden />2 aguardando nova
          tentativa automática (2ª de 5)
        </p>
      </div>
      <p className="caption text-ink-faint">
        Lançado inclui os marcados como Lançado manualmente, que saem da esteira do robô.
      </p>
    </div>
  )
}

function CartaoAndamento({
  numeros,
  filtro,
}: {
  numeros: { lancados: number; erros: number; naFila: number; total: number }
  filtro?: ReactNode
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Andamento</CardTitle>
        <CardDescription>Atualiza sozinho a cada 5 segundos.</CardDescription>
        <CardAction>
          <Badge tone="warning">Em andamento</Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {filtro && <div className="border-b border-line-soft pb-4">{filtro}</div>}
        <ConteudoAndamento numeros={numeros} />
      </CardContent>
    </Card>
  )
}

function CartaoErros({
  erros,
  perfil,
  onMarcar,
  onRetry,
}: {
  erros: ErroLegado[]
  perfil: Perfil
  onMarcar: (erro: ErroLegado) => void
  onRetry: (erro: ErroLegado) => void
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Lançamentos com erro</CardTitle>
        <CardDescription>
          {perfil === 'atendente'
            ? 'Estes chamados ainda não foram lançados. Se você já lançou no 4R, marque Lançado manualmente. O supervisor resolve os erros de cadastro.'
            : 'Corrija o cadastro e clique em Tentar de novo. O chamado volta para Na fila. Ou marque Lançado manualmente se você já lançou no 4R.'}
        </CardDescription>
      </CardHeader>
      {erros.length === 0 ? (
        <Empty className="py-8">
          <EmptyMedia>
            <CheckCircle2 strokeWidth={1.7} aria-hidden />
          </EmptyMedia>
          <EmptyDescription>Nenhum lançamento com erro.</EmptyDescription>
        </Empty>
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
            {erros.map((erro) => (
              <TableRow key={erro.id}>
                <TableCell className="mono-num align-top whitespace-nowrap">
                  {erro.protocolo}
                </TableCell>
                <TableCell className="align-top">
                  <p className="body-strong">{erro.contato}</p>
                  <p className="caption text-ink-faint">{erro.organizacao}</p>
                  <p className="caption text-ink-faint">
                    Encerrado por {nomeDe(erro.encerradoPor)}
                  </p>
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
                  <div className="flex items-center gap-1">
                    {perfil !== 'atendente' && (
                      <Button variant="ghost" size="sm" onClick={() => onRetry(erro)}>
                        <RotateCcw strokeWidth={1.7} aria-hidden />
                        Tentar de novo
                      </Button>
                    )}
                    <Button variant="outline" size="sm" onClick={() => onMarcar(erro)}>
                      <ListPlus strokeWidth={1.7} aria-hidden />
                      Lançado manualmente
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {erros.length > 10 && (
        <Pagination
          page={1}
          pageSize={10}
          total={erros.length}
          noun={['lançamento', 'lançamentos']}
          onPage={() => undefined}
        />
      )}
    </Card>
  )
}

// --- tela Sistema legado ----------------------------------------------------

function TelaLegado({
  perfil,
  variante,
  filtro,
  onFiltro,
  erros,
  numeros,
  onMarcarErro,
  onRetryErro,
}: {
  perfil: Perfil
  variante: Variante
  filtro: string
  onFiltro: (valor: string) => void
  erros: ErroLegado[]
  numeros: { lancados: number; erros: number; naFila: number; total: number }
  onMarcarErro: (erro: ErroLegado) => void
  onRetryErro: (erro: ErroLegado) => void
}) {
  const contagem = numeros.naFila + numeros.erros
  const rotuloContagem =
    perfil === 'atendente'
      ? 'Contagem dos chamados que você encerrou.'
      : filtro !== 'todos'
        ? `Contagem dos chamados de ${nomeDe(filtro)}.`
        : perfil === 'supervisor'
          ? 'Contagem dos chamados do setor Suporte Sistemas.'
          : 'Contagem dos chamados de todos os usuários.'
  const filtroCompacto = <FiltroUsuario perfil={perfil} valor={filtro} onChange={onFiltro} />

  if (variante === 'A') {
    return (
      <PageContent>
        {perfil === 'admin' && pausado && <AlertaPausa />}
        {perfil === 'admin' && <CartaoAutomatico ligado={false} />}
        <Card>
          <CardContent className="flex flex-wrap items-end gap-x-4 gap-y-2 py-3">
            <FiltroUsuario perfil={perfil} valor={filtro} onChange={onFiltro} />
            <p className="caption flex-1 pb-2 text-ink-faint">
              {perfil === 'atendente'
                ? 'Estes números são só dos chamados que você encerrou.'
                : 'O filtro vale para a contagem, o lote, o Andamento e os erros.'}
            </p>
          </CardContent>
        </Card>
        <div className="grid gap-4 lg:grid-cols-2">
          <CartaoLote contagem={contagem} contagemRotulo={rotuloContagem} />
          <CartaoAndamento numeros={numeros} />
        </div>
        <CartaoErros erros={erros} perfil={perfil} onMarcar={onMarcarErro} onRetry={onRetryErro} />
      </PageContent>
    )
  }

  if (variante === 'B') {
    return (
      <PageContent>
        {perfil === 'admin' && pausado && <AlertaPausa />}
        {perfil === 'admin' && <CartaoAutomatico ligado={false} />}
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(320px,380px)_1fr]">
          <CartaoLote contagem={contagem} contagemRotulo={rotuloContagem} estreito />
          <CartaoAndamento numeros={numeros} filtro={filtroCompacto} />
        </div>
        <CartaoErros erros={erros} perfil={perfil} onMarcar={onMarcarErro} onRetry={onRetryErro} />
      </PageContent>
    )
  }

  return (
    <PageContent>
      {perfil === 'admin' && pausado && <AlertaPausa />}
      {perfil === 'admin' && <CartaoAutomatico ligado={false} />}
      <Card>
        <CardHeader>
          <CardTitle>Lançamento no 4R</CardTitle>
          <CardDescription>
            {perfil === 'atendente'
              ? 'Acompanhe o lote e lance os chamados que você encerrou.'
              : 'Escolha quem encerrou, a data e acompanhe o lote. O filtro vale para tudo neste painel.'}
          </CardDescription>
          <CardAction className="w-[calc(240px*var(--text-scale))] max-w-full">
            <FiltroUsuario perfil={perfil} valor={filtro} onChange={onFiltro} compacto />
          </CardAction>
        </CardHeader>
        <CardContent className="p-0">
          <div className="grid lg:grid-cols-2 lg:divide-x lg:divide-line">
            <section aria-label="Lançar em lote" className="flex flex-col gap-3 p-5">
              <div>
                <p className="title-panel">Lançar em lote</p>
                <p className="caption text-ink-soft">
                  Escolha desde quando lançar os chamados já encerrados.
                </p>
              </div>
              <ConteudoLote contagem={contagem} contagemRotulo={rotuloContagem} />
            </section>
            <section aria-label="Andamento" className="flex flex-col gap-3 p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="title-panel">Andamento</p>
                  <p className="caption text-ink-soft">Atualiza sozinho a cada 5 segundos.</p>
                </div>
                <Badge tone="warning">Em andamento</Badge>
              </div>
              <ConteudoAndamento numeros={numeros} />
            </section>
          </div>
        </CardContent>
      </Card>
      <CartaoErros erros={erros} perfil={perfil} onMarcar={onMarcarErro} onRetry={onRetryErro} />
    </PageContent>
  )
}

// --- listagem de Atendimentos ----------------------------------------------

function CelulaLegado({
  linha,
  perfil,
  onMarcar,
  onDesfazer,
}: {
  linha: Linha
  perfil: Perfil
  onMarcar: (linha: Linha) => void
  onDesfazer: (linha: Linha) => void
}) {
  const { legado } = linha
  const meta = estadoMeta[legado.estado]
  const atendente = perfil === 'atendente'
  const doSetor = linha.setor === 'Suporte Sistemas'
  const podeMarcar = perfil === 'admin' || doSetor
  const podeDesfazer = perfil === 'admin' || (perfil === 'supervisor' && doSetor)
  return (
    <div className="flex flex-col items-start gap-1.5">
      {legado.estado === 'failed' ? (
        <span title={legado.motivo}>
          <Badge tone={meta.tone}>{meta.rotulo}</Badge>
        </span>
      ) : (
        <Badge tone={meta.tone}>{meta.rotulo}</Badge>
      )}
      {(legado.estado === 'launched' || legado.estado === 'manual') && (
        <span className="flex flex-col text-ink-soft">
          <span className="caption mono-num whitespace-nowrap">
            nº {legado.numero ?? '—'}
            {legado.estado === 'manual' && legado.marcadoPor ? ` · ${legado.marcadoPor}` : ''}
          </span>
          <span className="caption mono-num whitespace-nowrap">{legado.dataHora ?? '—'}</span>
        </span>
      )}
      {(legado.estado === 'notSent' || legado.estado === 'failed') && podeMarcar && (
        <div className="flex flex-wrap items-center gap-1">
          {!atendente && legado.estado === 'notSent' && (
            <Button variant="ghost" size="sm">
              <ListPlus strokeWidth={1.7} aria-hidden />
              Colocar na fila
            </Button>
          )}
          {!atendente && legado.estado === 'failed' && (
            <Button variant="ghost" size="sm">
              <RotateCcw strokeWidth={1.7} aria-hidden />
              Tentar de novo
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => onMarcar(linha)}>
            <ListPlus strokeWidth={1.7} aria-hidden />
            Lançado manualmente
          </Button>
        </div>
      )}
      {legado.estado === 'manual' && podeDesfazer && (
        <Button variant="ghost" size="sm" onClick={() => onDesfazer(linha)}>
          <Undo2 strokeWidth={1.7} aria-hidden />
          Desfazer
        </Button>
      )}
    </div>
  )
}

function TelaAtendimentos({
  perfil,
  linhas,
  onMarcar,
  onDesfazer,
}: {
  perfil: Perfil
  linhas: Linha[]
  onMarcar: (linha: Linha) => void
  onDesfazer: (linha: Linha) => void
}) {
  const mostraLegado = (linha: Linha) => {
    if (perfil === 'admin') return true
    if (perfil === 'supervisor') return linha.setor === 'Suporte Sistemas'
    return linha.encerradoPor === 'ana'
  }
  return (
    <>
      <Topbar
        breadcrumb={perfil === 'admin' ? 'Todos os setores' : 'Suporte Sistemas'}
        title="Atendimentos"
      />
      <div className="flex min-h-0 w-full flex-1 flex-col gap-4 overflow-hidden px-4 py-4 md:px-[30px] md:py-[30px]">
        <div className="flex flex-wrap items-end gap-3">
          <Field className="w-full sm:w-[calc(260px*var(--text-scale))]">
            <FieldLabel htmlFor="atendimentos-busca">Buscar</FieldLabel>
            <Input
              id="atendimentos-busca"
              placeholder="Protocolo, contato, telefone, órgão ou texto"
            />
          </Field>
          <Field className="w-full sm:w-[calc(190px*var(--text-scale))]">
            <FieldLabel htmlFor="atendimentos-periodo">Período</FieldLabel>
            <Select items={[{ value: 'all', label: 'Todo o período' }]} value="all">
              <SelectTrigger id="atendimentos-periodo">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todo o período</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <p className="caption ml-auto pb-2 text-ink-faint">8 chamados encontrados</p>
        </div>
        <Card className="min-h-0 flex-1 gap-0 py-0">
          <Table containerClassName="min-h-0 flex-1 overflow-y-auto">
            <TableHeader className="sticky top-0 z-10">
              <TableRow>
                <TableHead>Protocolo</TableHead>
                <TableHead>Data</TableHead>
                <TableHead>Contato</TableHead>
                <TableHead>Órgão</TableHead>
                {perfil === 'admin' && <TableHead>Setor</TableHead>}
                <TableHead>Responsável</TableHead>
                <TableHead>Assunto</TableHead>
                <TableHead>Situação</TableHead>
                <TableHead>Status no legado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {linhas.map((linha) => {
                const recusada = recusa && linha.id === 1
                const mostrada = recusada
                  ? {
                      ...linha,
                      legado: {
                        estado: 'launched' as const,
                        numero: '004821',
                        dataHora: '09/12/2026 15:47',
                      },
                    }
                  : linha
                return (
                  <Fragment key={linha.id}>
                    <TableRow>
                      <TableCell className="mono-num caption whitespace-nowrap">
                        <span className="body-strong text-accent-strong">{linha.protocolo}</span>
                      </TableCell>
                      <TableCell className="mono-num caption whitespace-nowrap">
                        {linha.data}
                      </TableCell>
                      <TableCell className="max-w-[110px]">
                        <p className="truncate">{linha.contato}</p>
                        <p className="mono-num caption text-ink-faint">{linha.telefone}</p>
                      </TableCell>
                      <TableCell className="max-w-[100px] truncate">{linha.orgao}</TableCell>
                      {perfil === 'admin' && (
                        <TableCell className="max-w-[100px] truncate">{linha.setor}</TableCell>
                      )}
                      <TableCell className="max-w-[90px] truncate">{linha.responsavel}</TableCell>
                      <TableCell className="max-w-[100px] truncate">{linha.assunto}</TableCell>
                      <TableCell>
                        <Badge tone={linha.situacao === 'Cancelado' ? 'danger' : 'neutral'}>
                          {linha.situacao}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {mostraLegado(linha) && (
                          <CelulaLegado
                            linha={mostrada}
                            perfil={perfil}
                            onMarcar={onMarcar}
                            onDesfazer={onDesfazer}
                          />
                        )}
                      </TableCell>
                    </TableRow>
                    {recusada && (
                      <TableRow>
                        <TableCell
                          colSpan={perfil === 'admin' ? 9 : 8}
                          className="px-4 pt-0 pb-2.5 whitespace-normal"
                        >
                          <Alert variant="warning">
                            <TriangleAlert strokeWidth={1.7} aria-hidden />
                            <AlertDescription>
                              Este chamado já foi lançado no 4R. Atualizamos a linha com a situação
                              atual; não é possível marcar Lançado manualmente.
                            </AlertDescription>
                          </Alert>
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                )
              })}
            </TableBody>
          </Table>
        </Card>
      </div>
    </>
  )
}

// --- janelas ----------------------------------------------------------------

function JanelaManual({
  alvo,
  perfil,
  onOpenChange,
  onConfirm,
}: {
  alvo: { protocolo: string; contato: string } | null
  perfil: Perfil
  onOpenChange: (aberto: boolean) => void
  onConfirm: (numero: string) => void
}) {
  const [numero, setNumero] = useState('')
  return (
    <FormDialog
      open={alvo !== null}
      onOpenChange={onOpenChange}
      title="Lançado manualmente"
      description={alvo ? `${alvo.protocolo} · ${alvo.contato}` : undefined}
      submitLabel="Marcar como lançado"
      pending={false}
      submitDisabled={false}
      onSubmit={(event) => {
        event.preventDefault()
        onConfirm(numero.trim())
      }}
    >
      <p className="body">
        O chamado sai da esteira do robô e do lote, e não será lançado de novo. O Andamento passa a
        contar este chamado junto com os lançados.
      </p>
      <Field>
        <FieldLabel htmlFor="manual-numero">Número no 4R (opcional)</FieldLabel>
        <Input
          id="manual-numero"
          value={numero}
          onChange={(event) => setNumero(event.target.value)}
          placeholder="Ex.: 004821"
          inputMode="numeric"
        />
        <FieldDescription>
          Se você já lançou no 4R e tem o número do atendimento, informe. Pode ficar em branco.
        </FieldDescription>
      </Field>
      <p className="caption text-ink-faint">
        Fica registrado que {porPerfil[perfil].usuario} marcou, com a data e a hora.
      </p>
    </FormDialog>
  )
}

function JanelaDesfazer({
  alvo,
  onOpenChange,
  onConfirm,
}: {
  alvo: { protocolo: string; contato: string } | null
  onOpenChange: (aberto: boolean) => void
  onConfirm: () => void
}) {
  return (
    <FormDialog
      open={alvo !== null}
      onOpenChange={onOpenChange}
      title="Desfazer Lançado manualmente"
      description={alvo ? `${alvo.protocolo} · ${alvo.contato}` : undefined}
      submitLabel="Voltar para Não enviado"
      pending={false}
      submitDisabled={false}
      onSubmit={(event) => {
        event.preventDefault()
        onConfirm()
      }}
    >
      <p className="body">
        O chamado volta para Não enviado. Ele pode entrar no lote de novo e o robô pode lançá-lo no
        4R.
      </p>
      <Alert variant="warning">
        <TriangleAlert strokeWidth={1.7} aria-hidden />
        <AlertDescription>
          Só desfaça se o atendimento não foi lançado no 4R. O sistema não confere o 4R.
        </AlertDescription>
      </Alert>
    </FormDialog>
  )
}

// --- barra do protótipo -----------------------------------------------------

function BarraPrototipo({
  variante,
  perfil,
  tela,
  tema,
}: {
  variante: Variante
  perfil: Perfil
  tela: Tela
  tema: Tema
}) {
  if (captura) return null
  const trocarVariante = (passo: number) => {
    const ordem: Variante[] = ['A', 'B', 'C']
    const atual = ordem.indexOf(variante)
    trocarParam({ variant: ordem[(atual + passo + ordem.length) % ordem.length] })
  }
  const botao = (label: string, ativo: boolean, onClick: () => void) => (
    <button
      key={label}
      type="button"
      onClick={onClick}
      className={cn(
        'rounded-(--radius-7) px-2 py-1 text-[calc(11px*var(--text-scale))]',
        ativo ? 'bg-accent text-on-accent' : 'text-white/80 hover:bg-white/10',
      )}
    >
      {label}
    </button>
  )
  return (
    <div className="fixed bottom-4 left-1/2 z-[100] flex -translate-x-1/2 items-center gap-2 rounded-(--radius-12) bg-zinc-900 px-2.5 py-2 text-white shadow-lg ring-1 ring-white/15">
      <button
        type="button"
        aria-label="Versão anterior"
        className="rounded px-1.5 py-1 hover:bg-white/10"
        onClick={() => trocarVariante(-1)}
      >
        ‹
      </button>
      <span className="min-w-11 text-center text-[calc(11px*var(--text-scale))] font-semibold">
        {variante}
      </span>
      <button
        type="button"
        aria-label="Próxima versão"
        className="rounded px-1.5 py-1 hover:bg-white/10"
        onClick={() => trocarVariante(1)}
      >
        ›
      </button>
      <span className="mx-1 h-5 w-px bg-white/20" />
      {(['atendente', 'supervisor', 'admin'] as Perfil[]).map((item) =>
        botao(
          item === 'admin' ? 'Administrador' : item === 'supervisor' ? 'Supervisor' : 'Atendente',
          perfil === item,
          () => trocarParam({ perfil: item, filtro: '' }),
        ),
      )}
      <span className="mx-1 h-5 w-px bg-white/20" />
      {(['legado', 'atendimentos'] as Tela[]).map((item) =>
        botao(item === 'legado' ? 'Sistema legado' : 'Atendimentos', tela === item, () =>
          trocarParam({ tela: item }),
        ),
      )}
      <span className="mx-1 h-5 w-px bg-white/20" />
      {botao('Claro', tema === 'claro', () => trocarParam({ tema: 'claro' }))}
      {botao('Escuro', tema === 'escuro', () => trocarParam({ tema: 'escuro' }))}
    </div>
  )
}

// --- raiz -------------------------------------------------------------------

export default function Prototype770() {
  const [variante] = useState<Variante>(varianteInicial)
  const [perfil] = useState<Perfil>(perfilInicial)
  const [tela] = useState<Tela>(telaInicial)
  const [tema] = useState<Tema>(temaInicial)
  const [filtro, setFiltro] = useState(filtroValido(perfilInicial, filtroInicial))
  const [manuais, setManuais] = useState<number[]>([])
  const [linhas, setLinhas] = useState<Linha[]>(linhasBase)
  const [janela, setJanela] = useState<'manual' | 'desfazer' | null>(
    janelaInicial === 'manual' || janelaInicial === 'desfazer' ? janelaInicial : null,
  )
  const [alvoErro, setAlvoErro] = useState<ErroLegado | null>(() => {
    if (janelaInicial !== 'manual' || telaInicial !== 'legado') return null
    return errosDoEscopo(perfilInicial, filtroValido(perfilInicial, filtroInicial))[0] ?? null
  })
  const [alvoLinha, setAlvoLinha] = useState<Linha | null>(() => {
    if (telaInicial !== 'atendimentos') return null
    const id = janelaInicial === 'manual' ? 1 : janelaInicial === 'desfazer' ? 4 : 0
    return linhasBase.find((linha) => linha.id === id) ?? null
  })

  const numerosBase = numerosDoEscopo(perfil, filtro)
  const errosNoEscopo = errosDoEscopo(perfil, filtro)
  const manuaisNoEscopo = errosNoEscopo.filter((erro) => manuais.includes(erro.id)).length
  const numeros = {
    ...numerosBase,
    lancados: numerosBase.lancados + manuaisNoEscopo,
    erros: Math.max(0, numerosBase.erros - manuaisNoEscopo),
    total: numerosBase.total,
  }
  const erros = errosNoEscopo.filter((erro) => !manuais.includes(erro.id))

  function abrirManualErro(erro: ErroLegado) {
    setAlvoErro(erro)
    setJanela('manual')
  }

  function abrirManualLinha(linha: Linha) {
    setAlvoLinha(linha)
    setJanela('manual')
  }

  function abrirDesfazer(linha: Linha) {
    setAlvoLinha(linha)
    setJanela('desfazer')
  }

  function fecharJanela() {
    setJanela(null)
    setAlvoErro(null)
    setAlvoLinha(null)
  }

  function confirmarManual(numero: string) {
    if (alvoErro) {
      setManuais((atual) => [...atual, alvoErro.id])
    }
    if (alvoLinha) {
      setLinhas((atual) =>
        atual.map((linha) =>
          linha.id === alvoLinha.id
            ? {
                ...linha,
                legado: {
                  estado: 'manual',
                  numero: numero || undefined,
                  marcadoPor: porPerfil[perfil].usuario,
                  dataHora: '09/12/2026 15:52',
                },
              }
            : linha,
        ),
      )
    }
    toast.success(alvoErro ? 'Lançado manualmente' : 'Chamado marcado como Lançado manualmente')
    fecharJanela()
  }

  function confirmarDesfazer() {
    if (alvoLinha) {
      setLinhas((atual) =>
        atual.map((linha) =>
          linha.id === alvoLinha.id ? { ...linha, legado: { estado: 'notSent' } } : linha,
        ),
      )
    }
    toast.success('Lançado manualmente desfeito')
    fecharJanela()
  }

  const erroDaJanela = alvoErro
  const linhaDaJanela = alvoLinha

  return (
    <>
      <Shell
        tema={tema}
        usuario={porPerfil[perfil].usuario}
        setor={perfil === 'admin' ? 'Administrador' : 'Suporte Sistemas'}
        tela={tela}
      >
        {tela === 'legado' ? (
          <>
            <Topbar
              breadcrumb="Configurações"
              title="Sistema legado"
              subtitle={<p className="caption text-ink-soft">{alcance(perfil, filtro)}</p>}
            />
            <div className="min-h-0 flex-1 overflow-y-auto">
              <TelaLegado
                perfil={perfil}
                variante={variante}
                filtro={filtro}
                onFiltro={(valor) => setFiltro(filtroValido(perfil, valor))}
                erros={erros}
                numeros={numeros}
                onMarcarErro={abrirManualErro}
                onRetryErro={() => undefined}
              />
            </div>
          </>
        ) : (
          <TelaAtendimentos
            perfil={perfil}
            linhas={linhas}
            onMarcar={abrirManualLinha}
            onDesfazer={abrirDesfazer}
          />
        )}
      </Shell>

      {janela === 'manual' && (
        <JanelaManual
          key={`${erroDaJanela?.id ?? 'x'}-${linhaDaJanela?.id ?? 'x'}`}
          alvo={
            erroDaJanela
              ? { protocolo: erroDaJanela.protocolo, contato: erroDaJanela.contato }
              : linhaDaJanela
                ? { protocolo: linhaDaJanela.protocolo, contato: linhaDaJanela.contato }
                : null
          }
          perfil={perfil}
          onOpenChange={(aberto) => !aberto && fecharJanela()}
          onConfirm={confirmarManual}
        />
      )}
      {janela === 'desfazer' && (
        <JanelaDesfazer
          alvo={
            linhaDaJanela
              ? { protocolo: linhaDaJanela.protocolo, contato: linhaDaJanela.contato }
              : null
          }
          onOpenChange={(aberto) => !aberto && fecharJanela()}
          onConfirm={confirmarDesfazer}
        />
      )}

      <BarraPrototipo variante={variante} perfil={perfil} tela={tela} tema={tema} />
    </>
  )
}

function errosDoEscopo(perfil: Perfil, filtro: string): ErroLegado[] {
  if (perfil === 'admin') {
    return filtro === 'todos' ? errosBase : errosBase.filter((erro) => erro.encerradoPor === filtro)
  }
  if (perfil === 'supervisor') {
    return errosBase.filter((erro) =>
      filtro === 'todos'
        ? doSetorDoSupervisor.includes(erro.encerradoPor)
        : erro.encerradoPor === filtro,
    )
  }
  return errosBase.filter((erro) => erro.encerradoPor === 'ana')
}
