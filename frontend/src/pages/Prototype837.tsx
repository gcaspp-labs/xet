// PROTÓTIPO #837 — descartável, não vai para a main.
// Três versões da lista de Atendimentos com filtro e ordenação no cabeçalho de cada coluna
// (spec #835), switcháveis por ?variant=A|B|C:
//   A — um menu por coluna: filtro em cima, ordenação embaixo, Aplicar no rodapé.
//   B — um menu por coluna em duas abas: Filtrar e Ordenar.
//   C — o nome da coluna ordena (como hoje) e o funil abre só o filtro.
// Em todas: funil destacado na coluna filtrada, etiquetas com ✕ e "Limpar filtros" acima da
// tabela, 10/20/50/100 por página no rodapé começando em 10, e no celular um botão "Filtros"
// com a contagem abrindo o painel com as mesmas colunas.
//   ?prototype=837&variant=A|B|C&tema=claro|escuro&perfil=admin|atendente&captura=1
// Dados fictícios (o repositório é público).
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Bell,
  BookUser,
  Boxes,
  Building2,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Funnel,
  Inbox,
  Landmark,
  LayoutDashboard,
  ListFilter,
  Menu as MenuIcon,
  MessagesSquare,
  Plus,
  QrCode,
  Search,
  Tags,
  X,
} from 'lucide-react'
import { type CSSProperties, type ReactNode, useEffect, useMemo, useState } from 'react'
import symbol from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo.svg'
import symbolDark from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo-escuro.svg'
import { SearchBox } from '@/components/SearchBox'
import { Topbar } from '@/components/Topbar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/components/ui/popover'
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useIsMobile } from '@/hooks/use-mobile'
import { cn } from '@/lib/utils'

// --- parâmetros -------------------------------------------------------------

type Variante = 'A' | 'B' | 'C'
type Tema = 'claro' | 'escuro'
type Perfil = 'admin' | 'atendente'

const params = new URLSearchParams(window.location.search)
const captura = params.get('captura') === '1'
const tema = (params.get('tema') ?? 'claro') as Tema
const perfil = (params.get('perfil') ?? 'admin') as Perfil
const varianteInicial = (params.get('variant') ?? 'A') as Variante

if (typeof document !== 'undefined') {
  document.documentElement.dataset.theme = tema
}

// --- dados fictícios --------------------------------------------------------

type Legado = 'nao-enviado' | 'na-fila' | 'enviando' | 'lancado' | 'erro' | 'nao-se-aplica'
type Situacao = 'encerrado' | 'cancelado' | 'transferido'

type Atendimento = {
  id: number
  protocolo: string
  encerradoEm: string
  contato: { nome: string; telefone: string }
  orgao: string
  setor: string
  responsavel: string | null
  assunto: string | null
  modulos: string[]
  situacao: Situacao
  legado: Legado
  canal: 'whatsapp' | 'phone'
}

const agora = new Date()
function diasAtras(dias: number, hora: number, minuto: number) {
  const momento = new Date(agora)
  momento.setDate(momento.getDate() - dias)
  momento.setHours(hora, minuto, 0, 0)
  return momento.toISOString()
}

type Linha = [
  protocolo: string,
  dias: number,
  hora: string,
  contato: string,
  telefone: string,
  orgao: string,
  setor: string,
  responsavel: string | null,
  assunto: string | null,
  modulos: string[],
  situacao: Situacao,
  legado: Legado,
  canal?: 'phone',
]

const linhas: Linha[] = [
  ['2026-000482', 0, '09:12', 'Maria Aparecida Oliveira de Souza', '5519999990001', 'Prefeitura de Itupeva', 'Suporte Sistemas', 'Juliana Prado', 'Erro ao gerar a guia no portal do cidadão', ['Protocolo'], 'encerrado', 'lancado'],
  ['2026-000481', 0, '08:47', 'João Pereira da Silva Santos', '5519988880042', 'Prefeitura de Indaiatuba', 'Tributos', 'Marcos Vinícius', 'Segunda via do IPTU 2026', ['Arrecadação', 'IPTU'], 'encerrado', 'na-fila'],
  ['2026-000479', 1, '17:30', 'Ana Clara Menezes dos Santos', '5519977770033', 'Itupeva Previdência', 'Financeiro', 'Fernanda Lima', 'Conferência da folha de dezembro', ['Folha de pagamento'], 'encerrado', 'enviando', 'phone'],
  ['2026-000477', 1, '15:02', 'Carlos Eduardo Nogueira', '5519966660022', 'Câmara de Valinhos', 'Tributos', 'Marcos Vinícius', 'Certidão negativa de débitos', ['Certidões'], 'encerrado', 'lancado'],
  ['2026-000475', 2, '11:20', 'Regina da Conceição Albuquerque e Silva', '5519955550011', 'Prefeitura de Itupeva', 'Social', 'Ana Paula Souza', 'Campo do prontuário não abre no sistema social', ['Social', 'GED'], 'encerrado', 'erro'],
  ['2026-000473', 2, '16:40', 'Paulo Henrique Martins', '5519944440099', 'Itupeva Previdência', 'Financeiro', 'Fernanda Lima', 'Reemissão de DAM do mês anterior', ['Arrecadação'], 'cancelado', 'nao-se-aplica'],
  ['2026-000470', 3, '10:15', 'Luciana Ferreira dos Santos', '5519933330088', 'Prefeitura de Hortolândia', 'Suporte Sistemas', 'Juliana Prado', 'Acesso ao portal do servidor', ['Protocolo'], 'encerrado', 'erro'],
  ['2026-000468', 4, '14:22', 'Roberto Alves Pinheiro', '5519922220077', 'Câmara de Valinhos', 'Tributos', null, null, [], 'transferido', 'nao-se-aplica', 'phone'],
  ['2026-000465', 5, '09:05', 'Fernanda Souza Lima', '5519911110066', 'Prefeitura de Indaiatuba', 'Protocolo', 'Larissa Mendes', 'Troca de titularidade do imóvel', ['Tributário'], 'encerrado', 'nao-enviado'],
  ['2026-000462', 6, '16:10', 'Antônio Carlos Ferreira', '5519900000055', 'Prefeitura de Hortolândia', 'Suporte Sistemas', 'Paulo Ricardo', 'Erro ao anexar documento no protocolo', ['Protocolo', 'GED'], 'encerrado', 'lancado'],
  ['2026-000460', 7, '10:40', 'Beatriz Almeida Rocha', '5519998880044', 'Câmara de Indaiatuba', 'Tributos', 'Marcos Vinícius', 'Segunda via do IPTU 2026', ['IPTU'], 'encerrado', 'na-fila'],
  ['2026-000458', 8, '13:55', 'Wagner José da Silva', '5519987770033', 'Prefeitura de Itupeva', 'Social', 'Ana Paula Souza', 'Cadastro desatualizado no CadÚnico', ['Social'], 'encerrado', 'lancado'],
  ['2026-000455', 9, '11:05', 'Cleide Ferreira dos Anjos', '5519976660022', 'Itupeva Previdência', 'Financeiro', 'Fernanda Lima', 'Conferência da folha de dezembro', ['Folha de pagamento'], 'encerrado', 'enviando'],
  ['2026-000451', 10, '15:30', 'Jonas Prado de Oliveira', '5519965550011', 'Prefeitura de Indaiatuba', 'Protocolo', 'Larissa Mendes', 'Certidão negativa de débitos', ['Certidões'], 'cancelado', 'nao-se-aplica'],
  ['2026-000449', 12, '09:20', 'Mariana Alves Barbosa', '5519954440099', 'Câmara de Valinhos', 'Tributos', 'Marcos Vinícius', 'Erro ao gerar a guia no portal do cidadão', ['Tributário'], 'encerrado', 'erro'],
  ['2026-000447', 13, '14:45', 'Sérgio Matos Pinheiro', '5519943330088', 'Prefeitura de Itupeva', 'Suporte Sistemas', 'Juliana Prado', 'Acesso ao portal do servidor', ['Protocolo'], 'encerrado', 'lancado'],
  ['2026-000444', 15, '10:10', 'Vanessa Cristina Lopes', '5519932220077', 'Prefeitura de Hortolândia', 'Social', 'Ana Paula Souza', 'Campo do prontuário não abre no sistema social', ['Social'], 'encerrado', 'nao-enviado'],
  ['2026-000441', 16, '16:25', 'Rodrigo Mendes Teixeira', '5519921110066', 'Itupeva Previdência', 'Financeiro', 'Paulo Ricardo', 'Reemissão de DAM do mês anterior', ['Arrecadação'], 'encerrado', 'na-fila'],
  ['2026-000438', 18, '11:35', 'Patrícia Gomes Ribeiro', '5519910000055', 'Câmara de Indaiatuba', 'Protocolo', 'Larissa Mendes', 'Troca de titularidade do imóvel', ['Tributário'], 'encerrado', 'lancado'],
  ['2026-000435', 19, '08:50', 'Eduardo Ramos Cardoso', '5519999990043', 'Prefeitura de Indaiatuba', 'Tributos', null, 'Segunda via do IPTU 2026', ['IPTU'], 'transferido', 'nao-se-aplica', 'phone'],
  ['2026-000432', 21, '15:15', 'Simone Aparecida Reis', '5519988880032', 'Prefeitura de Itupeva', 'Suporte Sistemas', 'Juliana Prado', 'Erro ao anexar documento no protocolo', ['Protocolo', 'GED'], 'encerrado', 'erro'],
  ['2026-000429', 22, '10:05', 'Marcelo Augusto Pereira', '5519977770021', 'Câmara de Valinhos', 'Tributos', 'Marcos Vinícius', 'Certidão negativa de débitos', ['Certidões'], 'encerrado', 'lancado'],
  ['2026-000426', 24, '13:40', 'Tatiane Oliveira Cruz', '5519966660010', 'Itupeva Previdência', 'Financeiro', 'Fernanda Lima', 'Conferência da folha de dezembro', ['Folha de pagamento'], 'cancelado', 'nao-se-aplica'],
  ['2026-000423', 25, '09:55', 'Luiz Fernando Barros', '5519955550099', 'Prefeitura de Hortolândia', 'Social', 'Ana Paula Souza', 'Cadastro desatualizado no CadÚnico', ['Social', 'GED'], 'encerrado', 'enviando'],
  ['2026-000420', 27, '16:05', 'Cristiane Maria da Silva', '5519944440088', 'Prefeitura de Itupeva', 'Protocolo', 'Larissa Mendes', 'Acesso ao portal do servidor', ['Protocolo'], 'encerrado', 'na-fila'],
  ['2026-000417', 28, '11:50', 'Gustavo Henrique Alves', '5519933330077', 'Câmara de Indaiatuba', 'Tributos', 'Marcos Vinícius', 'Erro ao gerar a guia no portal do cidadão', ['Arrecadação', 'IPTU'], 'encerrado', 'lancado'],
  ['2026-000414', 30, '14:20', 'Adriana Lopes Moreira', '5519922220066', 'Itupeva Previdência', 'Financeiro', 'Paulo Ricardo', 'Reemissão de DAM do mês anterior', ['Arrecadação'], 'encerrado', 'nao-enviado'],
  ['2026-000410', 32, '10:30', 'Fábio Junqueira Prado', '5519911110055', 'Prefeitura de Indaiatuba', 'Suporte Sistemas', 'Juliana Prado', 'Erro ao anexar documento no protocolo', ['Protocolo'], 'encerrado', 'erro'],
  ['2026-000407', 34, '15:45', 'Renata Cardoso Vieira', '5519900000044', 'Prefeitura de Itupeva', 'Social', 'Ana Paula Souza', 'Campo do prontuário não abre no sistema social', ['Social'], 'transferido', 'nao-se-aplica'],
  ['2026-000403', 36, '09:15', 'Osvaldo Ribeiro Neto', '5519998880021', 'Câmara de Valinhos', 'Protocolo', 'Larissa Mendes', 'Troca de titularidade do imóvel', ['Tributário'], 'encerrado', 'lancado'],
  ['2026-000399', 38, '13:10', 'Débora Cristina Farias', '5519987770010', 'Prefeitura de Hortolândia', 'Tributos', null, 'Segunda via do IPTU 2026', ['IPTU'], 'encerrado', 'na-fila'],
  ['2026-000395', 40, '16:35', 'Henrique Barbosa Lima', '5519976660099', 'Prefeitura de Itupeva', 'Financeiro', 'Fernanda Lima', 'Conferência da folha de dezembro', ['Folha de pagamento'], 'encerrado', 'lancado'],
  ['2026-000390', 42, '11:25', 'Silvana Maria Duarte', '5519965550088', 'Câmara de Indaiatuba', 'Suporte Sistemas', 'Paulo Ricardo', 'Acesso ao portal do servidor', ['Protocolo'], 'encerrado', 'erro'],
  ['2026-000385', 45, '14:55', 'Alexandre Pires Moura', '5519954440077', 'Prefeitura de Indaiatuba', 'Social', 'Ana Paula Souza', 'Cadastro desatualizado no CadÚnico', ['Social'], 'cancelado', 'nao-se-aplica'],
]

const atendimentos: Atendimento[] = linhas.map(
  ([protocolo, dias, hora, contato, telefone, orgao, setor, responsavel, assunto, modulos, situacao, legado, canal]) => {
    const [h, m] = hora.split(':').map(Number)
    return {
      id: Number(protocolo.slice(-3)),
      protocolo,
      encerradoEm: diasAtras(dias, h, m),
      contato: { nome: contato, telefone },
      orgao,
      setor,
      responsavel,
      assunto,
      modulos,
      situacao,
      legado,
      canal: canal ?? 'whatsapp',
    }
  },
)

// --- colunas ----------------------------------------------------------------

type Chave =
  | 'protocolo'
  | 'data'
  | 'contato'
  | 'orgao'
  | 'setor'
  | 'responsavel'
  | 'assunto'
  | 'modulos'
  | 'situacao'
  | 'legado'

type Coluna = {
  chave: Chave
  rotulo: string
  tipo: 'texto' | 'lista' | 'periodo'
  ordenavel: boolean
}

const colunas: Coluna[] = [
  { chave: 'protocolo', rotulo: 'Protocolo', tipo: 'texto', ordenavel: true },
  { chave: 'data', rotulo: 'Data', tipo: 'periodo', ordenavel: true },
  { chave: 'contato', rotulo: 'Contato', tipo: 'texto', ordenavel: true },
  { chave: 'orgao', rotulo: 'Órgão', tipo: 'lista', ordenavel: true },
  { chave: 'setor', rotulo: 'Setor', tipo: 'lista', ordenavel: true },
  { chave: 'responsavel', rotulo: 'Responsável', tipo: 'lista', ordenavel: true },
  { chave: 'assunto', rotulo: 'Assunto', tipo: 'lista', ordenavel: true },
  { chave: 'modulos', rotulo: 'Módulos', tipo: 'lista', ordenavel: false },
  { chave: 'situacao', rotulo: 'Situação', tipo: 'lista', ordenavel: true },
  { chave: 'legado', rotulo: 'Status no legado', tipo: 'lista', ordenavel: false },
]

const rotuloColuna: Record<Chave, string> = Object.fromEntries(
  colunas.map((coluna) => [coluna.chave, coluna.rotulo]),
) as Record<Chave, string>

// --- filtros ----------------------------------------------------------------

type Periodo = { escolha: 'all' | 'today' | '7d' | '30d' | 'custom'; de: string; ate: string }

type Filtros = {
  protocolo: string
  contato: string
  data: Periodo
  orgao: string[]
  setor: string[]
  responsavel: string[]
  assunto: string[]
  modulos: string[]
  situacao: string[]
  legado: string[]
}

const periodoVazio: Periodo = { escolha: 'all', de: '', ate: '' }

function filtrosVazios(): Filtros {
  return {
    protocolo: '',
    contato: '',
    data: { ...periodoVazio },
    orgao: [],
    setor: [],
    responsavel: [],
    assunto: [],
    modulos: [],
    situacao: [],
    legado: [],
  }
}

type Rascunho = { texto: string; lista: string[]; periodo: Periodo }

function rascunhoDe(filtros: Filtros, chave: Chave): Rascunho {
  const valor = filtros[chave]
  if (typeof valor === 'string') return { texto: valor, lista: [], periodo: { ...periodoVazio } }
  if (Array.isArray(valor)) return { texto: '', lista: valor, periodo: { ...periodoVazio } }
  return { texto: '', lista: [], periodo: { ...valor } }
}

function valorDe(chave: Chave, rascunho: Rascunho): Partial<Filtros> {
  const coluna = colunas.find((item) => item.chave === chave)
  if (coluna?.tipo === 'texto') return { [chave]: rascunho.texto.trim() } as Partial<Filtros>
  if (coluna?.tipo === 'periodo') return { [chave]: rascunho.periodo } as Partial<Filtros>
  return { [chave]: rascunho.lista } as Partial<Filtros>
}

const situacaoTexto: Record<Situacao, string> = {
  encerrado: 'Encerrado',
  cancelado: 'Cancelado',
  transferido: 'Transferido',
}

const legadoTexto: Record<Legado, string> = {
  'nao-enviado': 'Não enviado',
  'na-fila': 'Na fila',
  enviando: 'Enviando',
  lancado: 'Lançado',
  erro: 'Erro',
  'nao-se-aplica': 'Não se aplica',
}

const legadoTone: Record<Legado, 'neutral' | 'warning' | 'success' | 'danger'> = {
  'nao-enviado': 'neutral',
  'na-fila': 'neutral',
  enviando: 'warning',
  lancado: 'success',
  erro: 'danger',
  'nao-se-aplica': 'neutral',
}

function valoresDaColuna(chave: Chave): string[] {
  const unicos = new Set<string>()
  for (const atendimento of atendimentos) {
    if (chave === 'orgao') unicos.add(atendimento.orgao)
    if (chave === 'setor') unicos.add(atendimento.setor)
    if (chave === 'responsavel' && atendimento.responsavel) unicos.add(atendimento.responsavel)
    if (chave === 'assunto' && atendimento.assunto) unicos.add(atendimento.assunto)
    if (chave === 'modulos') atendimento.modulos.forEach((modulo) => unicos.add(modulo))
    if (chave === 'situacao') unicos.add(situacaoTexto[atendimento.situacao])
    if (chave === 'legado') unicos.add(legadoTexto[atendimento.legado])
  }
  return [...unicos].sort((a, b) => a.localeCompare(b, 'pt-BR'))
}

const mesmoDia = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

function passaNoPeriodo(momento: Date, periodo: Periodo) {
  if (periodo.escolha === 'all') return true
  if (periodo.escolha === 'custom') {
    const inicio = periodo.de ? new Date(`${periodo.de}T00:00:00`) : null
    const fim = periodo.ate ? new Date(`${periodo.ate}T23:59:59`) : null
    if (inicio && momento < inicio) return false
    if (fim && momento > fim) return false
    return true
  }
  const limite = new Date(agora)
  limite.setHours(0, 0, 0, 0)
  if (periodo.escolha === 'today') return mesmoDia(momento, limite)
  limite.setDate(limite.getDate() - (periodo.escolha === '7d' ? 6 : 29))
  return momento >= limite
}

const contem = (campo: string | null | undefined, termo: string) =>
  (campo ?? '').toLocaleLowerCase('pt-BR').includes(termo.toLocaleLowerCase('pt-BR'))

function passaNosFiltros(atendimento: Atendimento, filtros: Filtros, busca: string) {
  if (filtros.protocolo && !contem(atendimento.protocolo, filtros.protocolo)) return false
  if (
    filtros.contato &&
    !contem(`${atendimento.contato.nome} ${atendimento.contato.telefone}`, filtros.contato)
  ) {
    return false
  }
  if (!passaNoPeriodo(new Date(atendimento.encerradoEm), filtros.data)) return false
  const naLista = (valores: string[], valor: string | null) =>
    valores.length === 0 || (valor !== null && valores.includes(valor))
  if (!naLista(filtros.orgao, atendimento.orgao)) return false
  if (!naLista(filtros.setor, atendimento.setor)) return false
  if (!naLista(filtros.responsavel, atendimento.responsavel)) return false
  if (!naLista(filtros.assunto, atendimento.assunto)) return false
  if (!naLista(filtros.situacao, situacaoTexto[atendimento.situacao])) return false
  if (!naLista(filtros.legado, legadoTexto[atendimento.legado])) return false
  if (filtros.modulos.length > 0 && !atendimento.modulos.some((m) => filtros.modulos.includes(m))) {
    return false
  }
  if (busca.trim()) {
    const termo = busca.trim()
    const alvo = [
      atendimento.protocolo,
      atendimento.contato.nome,
      atendimento.contato.telefone,
      atendimento.orgao,
      atendimento.assunto ?? '',
      ...atendimento.modulos,
    ].join(' ')
    if (!contem(alvo, termo)) return false
  }
  return true
}

function valorOrdenacao(atendimento: Atendimento, chave: Chave): string | number {
  switch (chave) {
    case 'protocolo':
      return atendimento.protocolo
    case 'data':
      return new Date(atendimento.encerradoEm).getTime()
    case 'contato':
      return atendimento.contato.nome
    case 'orgao':
      return atendimento.orgao
    case 'setor':
      return atendimento.setor
    case 'responsavel':
      return atendimento.responsavel ?? ''
    case 'assunto':
      return atendimento.assunto ?? ''
    case 'situacao':
      return situacaoTexto[atendimento.situacao]
    default:
      return ''
  }
}

// --- apoio ------------------------------------------------------------------

const dateFormat = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})
const timeFormat = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  hour: '2-digit',
  minute: '2-digit',
})
const dayFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' })

function formatarEncerrado(valor: string) {
  const momento = new Date(valor)
  const dia =
    dayFormat.format(momento) === dayFormat.format(new Date()) ? 'Hoje' : dateFormat.format(momento)
  return `${dia} ${timeFormat.format(momento)}`
}

function formatarTelefone(valor: string) {
  const digitos = valor.replace(/\D/g, '')
  const local = digitos.slice(2)
  return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`
}

function Faint({ children }: { children: ReactNode }) {
  return <span className="text-ink-faint">{children}</span>
}

const eu = 'Larissa Mendes'

// --- casca do app -----------------------------------------------------------

const nomesPerfil: Record<Perfil, string> = {
  admin: 'Administrador',
  atendente: 'Atendente · Suporte Sistemas',
}

function Sidebar({ tema, perfil }: { tema: Tema; perfil: Perfil }) {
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
      {item('Atendimentos', ClipboardCheck, true)}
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
        <div className="min-w-0">
          <p className="body-strong truncate">Thiago Calazans</p>
          <p className="caption truncate text-ink-soft">{nomesPerfil[perfil]}</p>
        </div>
      </div>
    </aside>
  )
}

function Shell({
  tema,
  perfil,
  children,
}: {
  tema: Tema
  perfil: Perfil
  children: ReactNode
}) {
  return (
    <div
      className="flex h-dvh flex-col bg-background text-foreground"
      // A tabela tem dez colunas com o menu em cada cabeçalho: usa a largura da janela.
      style={{ '--header-height': '3.5rem', '--content-max': '100%' } as CSSProperties}
    >
      <header className="flex h-(--header-height) shrink-0 items-center gap-2.5 border-b border-line bg-card px-2 md:px-4">
        <Button variant="ghost" size="icon" aria-label="Abrir menu" className="md:hidden">
          <MenuIcon strokeWidth={1.7} aria-hidden />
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
        <Sidebar tema={tema} perfil={perfil} />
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

// --- controles do filtro ----------------------------------------------------

function LinhaCheckbox({
  marcado,
  children,
  onClick,
}: {
  marcado: boolean
  children: ReactNode
  onClick: () => void
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={marcado}
      onClick={onClick}
      className="flex w-full items-center gap-2 rounded-(--radius-7) px-1.5 py-1.5 text-left outline-none hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
    >
      <span
        aria-hidden
        className={cn(
          'flex size-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors',
          marcado ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-card',
        )}
      >
        {marcado && <Check className="size-3.5" strokeWidth={1.7} />}
      </span>
      <span className="body-sm min-w-0 flex-1 truncate" title={typeof children === 'string' ? children : undefined}>
        {children}
      </span>
    </button>
  )
}

function ConteudoColuna({
  coluna,
  rascunho,
  onChange,
  travado,
  valores,
}: {
  coluna: Coluna
  rascunho: Rascunho
  onChange: (rascunho: Rascunho) => void
  travado?: boolean
  valores: string[]
}) {
  const [buscaValor, setBuscaValor] = useState('')

  if (coluna.tipo === 'texto') {
    return (
      <div className="flex flex-col gap-2">
        <Field>
          <FieldLabel htmlFor={`filtro-${coluna.chave}`}>Contém</FieldLabel>
          <Input
            id={`filtro-${coluna.chave}`}
            autoFocus
            value={rascunho.texto}
            placeholder={coluna.chave === 'protocolo' ? 'Parte do protocolo' : 'Nome ou telefone'}
            onChange={(event) => onChange({ ...rascunho, texto: event.target.value })}
          />
        </Field>
        <p className="caption text-ink-faint">
          Sem diferenciar maiúsculas nem acentos. Enter aplica.
        </p>
      </div>
    )
  }

  if (coluna.tipo === 'periodo') {
    const escolhas: { valor: Periodo['escolha']; rotulo: string }[] = [
      { valor: 'all', rotulo: 'Todo o período' },
      { valor: 'today', rotulo: 'Hoje' },
      { valor: '7d', rotulo: '7 dias' },
      { valor: '30d', rotulo: '30 dias' },
      { valor: 'custom', rotulo: 'Datas' },
    ]
    return (
      <div className="flex flex-col gap-2">
        <div role="radiogroup" aria-label="Período" className="flex flex-col">
          {escolhas.map((escolha) => {
            const ativa = rascunho.periodo.escolha === escolha.valor
            return (
              <button
                key={escolha.valor}
                type="button"
                role="radio"
                aria-checked={ativa}
                onClick={() =>
                  onChange({ ...rascunho, periodo: { ...rascunho.periodo, escolha: escolha.valor } })
                }
                className="flex items-center gap-2 rounded-(--radius-7) px-1.5 py-1.5 text-left outline-none hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
              >
                <span
                  aria-hidden
                  className={cn(
                    'flex size-4 shrink-0 items-center justify-center rounded-full border',
                    ativa ? 'border-primary' : 'border-input',
                  )}
                >
                  {ativa && <span className="size-2 rounded-full bg-primary" />}
                </span>
                <span className="body-sm">{escolha.rotulo}</span>
              </button>
            )
          })}
        </div>
        {rascunho.periodo.escolha === 'custom' && (
          <div className="flex gap-2">
            <Field className="flex-1">
              <FieldLabel htmlFor="filtro-de">De</FieldLabel>
              <Input
                id="filtro-de"
                type="date"
                value={rascunho.periodo.de}
                onChange={(event) =>
                  onChange({ ...rascunho, periodo: { ...rascunho.periodo, de: event.target.value } })
                }
              />
            </Field>
            <Field className="flex-1">
              <FieldLabel htmlFor="filtro-ate">Até</FieldLabel>
              <Input
                id="filtro-ate"
                type="date"
                value={rascunho.periodo.ate}
                onChange={(event) =>
                  onChange({ ...rascunho, periodo: { ...rascunho.periodo, ate: event.target.value } })
                }
              />
            </Field>
          </div>
        )}
        <p className="caption text-ink-faint">Horário de Brasília.</p>
      </div>
    )
  }

  const visiveis = valores.filter((valor) => contem(valor, buscaValor))
  const alternar = (valor: string) => {
    if (travado) return
    onChange({
      ...rascunho,
      lista: rascunho.lista.includes(valor)
        ? rascunho.lista.filter((item) => item !== valor)
        : [...rascunho.lista, valor],
    })
  }

  return (
    <div className="flex min-h-0 flex-col gap-2">
      {(
        <div className="relative">
          <Search
            strokeWidth={1.7}
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-[11px] size-[15px] -translate-y-1/2 text-ink-faint"
          />
          <Input
            type="search"
            aria-label={`Buscar valor de ${coluna.rotulo}`}
            placeholder="Buscar valor"
            value={buscaValor}
            onChange={(event) => setBuscaValor(event.target.value)}
            className="pl-[32px] [&::-webkit-search-cancel-button]:appearance-none"
          />
        </div>
      )}
      <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1" style={{ maxHeight: 220 }}>
        {visiveis.length === 0 ? (
          <p className="caption px-1.5 py-2 text-ink-faint">Nenhum valor encontrado.</p>
        ) : (
          visiveis.map((valor) => (
            <LinhaCheckbox
              key={valor}
              marcado={rascunho.lista.includes(valor)}
              onClick={() => alternar(valor)}
            >
              {valor}
            </LinhaCheckbox>
          ))
        )}
      </div>
      <p className="caption text-ink-faint">
        {travado ? 'Travado em você.' : 'Marque um ou mais valores. Enter aplica.'}
      </p>
    </div>
  )
}

function Ordenacao({
  coluna,
  ordem,
  onOrdenar,
  variante,
}: {
  coluna: Coluna
  ordem: { coluna: Chave; direcao: 'asc' | 'desc' }
  onOrdenar: (direcao: 'asc' | 'desc') => void
  variante: Variante
}) {
  const ativa = ordem.coluna === coluna.chave
  return (
    <div className="flex flex-col gap-1">
      {variante === 'A' && <p className="overline mb-1 text-ink-faint">Ordenar</p>}
      {(['asc', 'desc'] as const).map((direcao) => {
        const marcada = ativa && ordem.direcao === direcao
        const Icone = direcao === 'asc' ? ArrowUp : ArrowDown
        return (
          <button
            key={direcao}
            type="button"
            role="radio"
            aria-checked={marcada}
            onClick={() => onOrdenar(direcao)}
            className={cn(
              'flex items-center gap-2 rounded-(--radius-7) px-1.5 py-1.5 text-left outline-none hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring',
              marcada ? 'text-ink' : 'text-ink-soft',
            )}
          >
            <span
              aria-hidden
              className={cn(
                'flex size-4 shrink-0 items-center justify-center rounded-full border',
                marcada ? 'border-primary' : 'border-input',
              )}
            >
              {marcada && <span className="size-2 rounded-full bg-primary" />}
            </span>
            <Icone strokeWidth={1.7} aria-hidden className="size-[14px]" />
            <span className="body-sm">{direcao === 'asc' ? 'Crescente' : 'Decrescente'}</span>
          </button>
        )
      })}
    </div>
  )
}

// --- menu da coluna ---------------------------------------------------------

type MenuProps = {
  coluna: Coluna
  filtros: Filtros
  ordem: { coluna: Chave; direcao: 'asc' | 'desc' }
  variante: Variante
  perfil: Perfil
  onAplicar: (mudanca: Partial<Filtros>) => void
  onLimpar: (chave: Chave) => void
  onOrdenar: (coluna: Chave, direcao: 'asc' | 'desc') => void
  trigger: ReactNode
  alinhamento?: 'start' | 'center' | 'end'
}

function MenuColuna({
  coluna,
  filtros,
  ordem,
  variante,
  perfil,
  onAplicar,
  onLimpar,
  onOrdenar,
  trigger,
  alinhamento = 'start',
}: MenuProps) {
  const [aberto, setAberto] = useState(false)
  const [rascunho, setRascunho] = useState<Rascunho>(() => rascunhoDe(filtros, coluna.chave))
  const [direcao, setDirecao] = useState<'asc' | 'desc'>(
    ordem.coluna === coluna.chave ? ordem.direcao : 'asc',
  )
  const [aba, setAba] = useState<'filtrar' | 'ordenar'>('filtrar')
  const travado = coluna.chave === 'responsavel' && perfil !== 'admin'
  const valores = useMemo(
    () => (travado ? [eu] : valoresDaColuna(coluna.chave)),
    [coluna.chave, travado],
  )

  function aoAbrir(mudou: boolean) {
    setAberto(mudou)
    if (mudou) {
      setRascunho(rascunhoDe(filtros, coluna.chave))
      setDirecao(ordem.coluna === coluna.chave ? ordem.direcao : 'asc')
      setAba('filtrar')
    }
  }

  function aplicar() {
    onAplicar(valorDe(coluna.chave, rascunho))
    if (coluna.ordenavel) onOrdenar(coluna.chave, direcao)
    setAberto(false)
  }

  function limpar() {
    onLimpar(coluna.chave)
    setAberto(false)
  }

  const filtroAtivo = !rascunhoVazio(coluna.chave, filtros)

  const conteudo = (
    <div
      onKeyDown={(event) => {
        if (event.key === 'Enter' && !(event.target as HTMLElement).closest('input[type="date"]')) {
          event.preventDefault()
          aplicar()
        }
      }}
    >
      <ConteudoColuna
        coluna={coluna}
        rascunho={rascunho}
        onChange={setRascunho}
        travado={travado}
        valores={valores}
      />
    </div>
  )

  const rodape = (
    <div className="flex shrink-0 items-center justify-between gap-2 border-t border-line-soft px-4 py-2.5">
      <Button
        variant="ghost"
        size="sm"
        data-proto={`limpar-${coluna.chave}`}
        disabled={!filtroAtivo}
        onClick={limpar}
      >
        Limpar
      </Button>
      <Button size="sm" data-proto={`aplicar-${coluna.chave}`} onClick={aplicar}>
        Aplicar
      </Button>
    </div>
  )

  return (
    <Popover open={aberto} onOpenChange={aoAbrir}>
      <PopoverTrigger render={trigger as React.ReactElement} />
      <PopoverContent
        align={alinhamento}
        className="w-[calc(300px*var(--text-scale))] gap-0 p-0"
      >
        {variante === 'B' ? (
          <Tabs
            value={aba}
            onValueChange={(valor) => setAba(valor as 'filtrar' | 'ordenar')}
            className="gap-0"
          >
            <div className="border-b border-line-soft px-3 pt-2.5 pb-0">
              <PopoverTitle className="mb-1 px-1">{coluna.rotulo}</PopoverTitle>
              <TabsList>
                <TabsTrigger value="filtrar">Filtrar</TabsTrigger>
                {coluna.ordenavel && <TabsTrigger value="ordenar">Ordenar</TabsTrigger>}
              </TabsList>
            </div>
            <TabsContent value="filtrar" className="flex min-h-0 flex-col">
              <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">{conteudo}</div>
              {rodape}
            </TabsContent>
            <TabsContent value="ordenar" className="flex min-h-0 flex-col">
              <div className="flex-1 px-4 py-3">
                <Ordenacao
                  coluna={coluna}
                  ordem={ordem}
                  variante={variante}
                  onOrdenar={(valor) => setDirecao(valor)}
                />
              </div>
              {rodape}
            </TabsContent>
          </Tabs>
        ) : (
          <>
            <div className="shrink-0 border-b border-line-soft px-4 pt-3 pb-2">
              <PopoverTitle>{coluna.rotulo}</PopoverTitle>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">{conteudo}</div>
            {variante === 'A' && coluna.ordenavel && (
              <div className="shrink-0 border-t border-line-soft px-4 py-2">
                <Ordenacao
                  coluna={coluna}
                  ordem={ordem}
                  variante={variante}
                  onOrdenar={(valor) => setDirecao(valor)}
                />
              </div>
            )}
            {rodape}
          </>
        )}
      </PopoverContent>
    </Popover>
  )
}

function rascunhoVazio(chave: Chave, filtros: Filtros) {
  const valor = filtros[chave]
  if (typeof valor === 'string') return valor.trim() === ''
  if (Array.isArray(valor)) return valor.length === 0
  return valor.escolha === 'all'
}

// --- cabeçalho --------------------------------------------------------------

function CabecalhoColuna({
  coluna,
  filtros,
  ordem,
  variante,
  perfil,
  onAplicar,
  onLimpar,
  onOrdenar,
}: Omit<MenuProps, 'trigger' | 'alinhamento'>) {
  const ordenada = ordem.coluna === coluna.chave
  const ativa = !rascunhoVazio(coluna.chave, filtros)
  const IconeOrdem = !ordenada ? ArrowUpDown : ordem.direcao === 'asc' ? ArrowUp : ArrowDown
  const alinhamento = coluna.chave === 'legado' ? 'end' : 'start'

  const celula = (conteudo: ReactNode) => (
    <TableHead
      aria-sort={ordenada ? (ordem.direcao === 'asc' ? 'ascending' : 'descending') : 'none'}
    >
      {conteudo}
    </TableHead>
  )

  const estiloPilula = cn(
    'table-head -ml-2 inline-flex items-center gap-1 rounded-(--radius-7) px-2 py-1 outline-none transition-colors',
    ativa ? 'bg-accent-soft text-accent-strong' : 'text-ink-soft hover:bg-muted',
  )

  const funil = (destacado: boolean) => (
    <Funnel
      strokeWidth={1.7}
      aria-hidden
      className={cn('size-[13px]', destacado ? 'text-accent-strong' : 'text-ink-faint')}
    />
  )

  if (variante === 'C') {
    return celula(
      <span className="inline-flex items-center gap-0.5">
        {coluna.ordenavel ? (
          <button
            type="button"
            data-proto={`ordenar-${coluna.chave}`}
            onClick={() =>
              onOrdenar(coluna.chave, ordenada && ordem.direcao === 'asc' ? 'desc' : 'asc')
            }
            className={cn(estiloPilula, ordenada && 'text-ink')}
          >
            {coluna.rotulo}
            {ordenada && (
              <IconeOrdem
                strokeWidth={1.7}
                aria-hidden
                className="size-[13px] text-accent-strong"
              />
            )}
          </button>
        ) : (
          <span className="table-head inline-flex items-center px-2 py-1 text-ink-soft">
            {coluna.rotulo}
          </span>
        )}
        <MenuColuna
          coluna={coluna}
          filtros={filtros}
          ordem={ordem}
          variante={variante}
          perfil={perfil}
          onAplicar={onAplicar}
          onLimpar={onLimpar}
          onOrdenar={onOrdenar}
          alinhamento={alinhamento}
          trigger={
            <button
              type="button"
              data-proto={`menu-${coluna.chave}`}
              aria-label={`Filtrar ${coluna.rotulo}`}
              title={`Filtrar ${coluna.rotulo}`}
              className={cn(
                'flex size-6 items-center justify-center rounded-(--radius-6) outline-none hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring',
                ativa && 'bg-accent-soft hover:bg-accent-soft',
              )}
            >
              {funil(ativa)}
            </button>
          }
        />
      </span>,
    )
  }

  return celula(
    <MenuColuna
      coluna={coluna}
      filtros={filtros}
      ordem={ordem}
      variante={variante}
      perfil={perfil}
      onAplicar={onAplicar}
      onLimpar={onLimpar}
      onOrdenar={onOrdenar}
      alinhamento={alinhamento}
      trigger={
        <button type="button" data-proto={`menu-${coluna.chave}`} className={estiloPilula}>
          {coluna.rotulo}
          {coluna.ordenavel && ordenada && (
            <IconeOrdem
              strokeWidth={1.7}
              aria-hidden
              className={cn(
                'size-[13px]',
                ordenada ? 'text-accent-strong' : 'text-ink-faint',
              )}
            />
          )}
          {funil(ativa)}
        </button>
      }
    />
  )
}

// --- etiquetas --------------------------------------------------------------

function resumoFiltro(chave: Chave, filtros: Filtros): string {
  const valor = filtros[chave]
  if (typeof valor === 'string') return valor
  if (Array.isArray(valor)) return valor.join(', ')
  if (valor.escolha === 'all') return ''
  if (valor.escolha === 'today') return 'Hoje'
  if (valor.escolha === '7d') return 'Últimos 7 dias'
  if (valor.escolha === '30d') return 'Últimos 30 dias'
  const de = valor.de ? dateFormat.format(new Date(`${valor.de}T12:00:00`)) : 'início'
  const ate = valor.ate ? dateFormat.format(new Date(`${valor.ate}T12:00:00`)) : 'hoje'
  return `${de} a ${ate}`
}

function Etiqueta({
  chave,
  filtros,
  onRemover,
}: {
  chave: Chave
  filtros: Filtros
  onRemover: (chave: Chave) => void
}) {
  const resumo = resumoFiltro(chave, filtros)
  if (!resumo) return null
  return (
    <span
      data-proto={`tag-${chave}`}
      className="inline-flex max-w-full items-center gap-1 rounded-(--radius-pill) border border-line bg-card py-0.5 pr-1 pl-2 caption"
    >
      <span className="truncate">
        <span className="text-ink-soft">{rotuloColuna[chave]}:</span> {resumo}
      </span>
      <button
        type="button"
        aria-label={`Remover filtro ${rotuloColuna[chave]}`}
        title={`Remover filtro ${rotuloColuna[chave]}`}
        onClick={() => onRemover(chave)}
        className="flex size-4 shrink-0 items-center justify-center rounded-full text-ink-faint outline-none hover:bg-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
      >
        <X strokeWidth={1.7} aria-hidden className="size-3" />
      </button>
    </span>
  )
}

// --- rodapé -----------------------------------------------------------------

function numerosPagina(atual: number, total: number): (number | 'gap')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const paginas: (number | 'gap')[] = [1]
  const inicio = Math.max(2, atual - 1)
  const fim = Math.min(total - 1, atual + 1)
  if (inicio > 2) paginas.push('gap')
  for (let p = inicio; p <= fim; p++) paginas.push(p)
  if (fim < total - 1) paginas.push('gap')
  paginas.push(total)
  return paginas
}

function Rodape({
  pagina,
  tamanho,
  total,
  onPagina,
  onTamanho,
}: {
  pagina: number
  tamanho: number
  total: number
  onPagina: (pagina: number) => void
  onTamanho: (tamanho: number) => void
}) {
  const totalPaginas = Math.max(1, Math.ceil(total / tamanho))
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-2.5">
      <div className="flex flex-wrap items-center gap-4">
        <p className="caption text-ink-soft">
          Página <span className="mono-num">{pagina}</span> de{' '}
          <span className="mono-num">{totalPaginas}</span> · <span className="mono-num">{total}</span>{' '}
          chamados
        </p>
        <div className="flex items-center gap-1.5">
          <label htmlFor="tamanho-pagina" className="caption text-ink-soft">
            Por página
          </label>
          <Select
            items={[10, 20, 50, 100].map((valor) => ({ value: String(valor), label: String(valor) }))}
            value={String(tamanho)}
            onValueChange={(valor) => valor && onTamanho(Number(valor))}
          >
            <SelectTrigger
              id="tamanho-pagina"
              size="sm"
              data-proto="tamanho"
              className="w-[calc(68px*var(--text-scale))]"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[10, 20, 50, 100].map((valor) => (
                <SelectItem key={valor} value={String(valor)}>
                  {valor}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <nav aria-label="Paginação" className="flex items-center gap-1">
        <Button variant="outline" size="sm" disabled={pagina <= 1} onClick={() => onPagina(pagina - 1)}>
          <ChevronLeft strokeWidth={1.7} aria-hidden />
          Anterior
        </Button>
        {numerosPagina(pagina, totalPaginas).map((p, i) =>
          p === 'gap' ? (
            <span key={`gap-${i}`} className="px-1 text-ink-faint" aria-hidden>
              …
            </span>
          ) : (
            <Button
              key={p}
              variant={p === pagina ? 'default' : 'ghost'}
              size="sm"
              aria-label={`Página ${p}`}
              aria-current={p === pagina ? 'page' : undefined}
              className="mono-num min-w-8"
              onClick={() => onPagina(p)}
            >
              {p}
            </Button>
          ),
        )}
        <Button
          variant="outline"
          size="sm"
          disabled={pagina >= totalPaginas}
          onClick={() => onPagina(pagina + 1)}
        >
          Próxima
          <ChevronRight strokeWidth={1.7} aria-hidden />
        </Button>
      </nav>
    </div>
  )
}

// --- linhas e cartões -------------------------------------------------------

function Modulos({ modulos }: { modulos: string[] }) {
  return modulos.length > 0 ? (
    <span className="flex max-w-[105px] flex-col gap-(--space-4)">
      {modulos.map((modulo) => (
        <Badge key={modulo} variant="tag" className="block max-w-full truncate" title={modulo}>
          {modulo}
        </Badge>
      ))}
    </span>
  ) : (
    <Faint>—</Faint>
  )
}

function SituacaoBadge({ situacao }: { situacao: Situacao }) {
  return (
    <Badge tone={situacao === 'cancelado' ? 'danger' : 'neutral'}>{situacaoTexto[situacao]}</Badge>
  )
}

function Linha({ atendimento, perfil }: { atendimento: Atendimento; perfil: Perfil }) {
  return (
    <TableRow>
      <TableCell className="mono-num caption whitespace-nowrap">
        <a
          href="#"
          onClick={(event) => event.preventDefault()}
          className="body-strong underline-offset-2 hover:text-accent-strong hover:underline"
        >
          {atendimento.protocolo}
        </a>
      </TableCell>
      <TableCell className="mono-num caption whitespace-nowrap">
        {formatarEncerrado(atendimento.encerradoEm)}
      </TableCell>
      <TableCell className="max-w-[120px]">
        <p className="truncate" title={atendimento.contato.nome}>
          {atendimento.contato.nome}
        </p>
        <p className="mono-num caption text-ink-faint">
          {formatarTelefone(atendimento.contato.telefone)}
        </p>
      </TableCell>
      <TableCell className="max-w-[110px] truncate" title={atendimento.orgao}>
        {atendimento.orgao}
      </TableCell>
      {perfil === 'admin' && (
        <TableCell className="max-w-[110px] truncate" title={atendimento.setor}>
          {atendimento.setor}
        </TableCell>
      )}
      <TableCell className="max-w-[100px] truncate" title={atendimento.responsavel ?? undefined}>
        {atendimento.responsavel ?? <Faint>—</Faint>}
      </TableCell>
      <TableCell className="max-w-[110px] truncate" title={atendimento.assunto ?? undefined}>
        {atendimento.assunto ?? <Faint>—</Faint>}
      </TableCell>
      <TableCell>
        <Modulos modulos={atendimento.modulos} />
      </TableCell>
      <TableCell>
        <span className="flex flex-col items-start gap-(--space-4)">
          <SituacaoBadge situacao={atendimento.situacao} />
          {atendimento.canal === 'phone' && <Badge tone="neutral">Telefone</Badge>}
        </span>
      </TableCell>
      <TableCell>
        <Badge tone={legadoTone[atendimento.legado]}>{legadoTexto[atendimento.legado]}</Badge>
      </TableCell>
    </TableRow>
  )
}

function Cartao({ atendimento, perfil }: { atendimento: Atendimento; perfil: Perfil }) {
  return (
    <li className="flex flex-col gap-1 border-b border-line-soft px-4 py-3 last:border-0">
      <div className="flex items-center gap-2">
        <a
          href="#"
          onClick={(event) => event.preventDefault()}
          className="mono-num body-strong text-accent-strong underline-offset-2 hover:underline"
        >
          {atendimento.protocolo}
        </a>
        <span className="ml-auto flex items-center gap-1.5">
          {atendimento.canal === 'phone' && <Badge tone="neutral">Telefone</Badge>}
          <SituacaoBadge situacao={atendimento.situacao} />
        </span>
      </div>
      <p className="body-strong truncate" title={atendimento.contato.nome}>
        {atendimento.contato.nome}
      </p>
      <p className="caption text-ink-faint">
        <span className="mono-num">{formatarTelefone(atendimento.contato.telefone)}</span>
        {` · ${atendimento.orgao}`}
      </p>
      <div className="caption flex flex-wrap items-center gap-x-1.5 text-ink-faint">
        <span className="mono-num">{formatarEncerrado(atendimento.encerradoEm)}</span>
        {atendimento.responsavel && <span>· {atendimento.responsavel}</span>}
        {perfil === 'admin' && <span>· {atendimento.setor}</span>}
      </div>
      {atendimento.assunto && <p className="body-sm line-clamp-2">{atendimento.assunto}</p>}
      <div className="caption mt-0.5 flex items-center gap-1.5 text-ink-faint">
        <span>No legado</span>
        <Badge tone={legadoTone[atendimento.legado]}>{legadoTexto[atendimento.legado]}</Badge>
      </div>
    </li>
  )
}

// --- painel do celular ------------------------------------------------------

function PainelFiltros({
  aberto,
  onFechar,
  filtros,
  ordem,
  perfil,
  onAplicar,
}: {
  aberto: boolean
  onFechar: () => void
  filtros: Filtros
  ordem: { coluna: Chave; direcao: 'asc' | 'desc' }
  perfil: Perfil
  onAplicar: (filtros: Filtros, ordem: { coluna: Chave; direcao: 'asc' | 'desc' }) => void
}) {
  const [rascunho, setRascunho] = useState<Filtros>(filtros)
  const [rascunhoOrdem, setRascunhoOrdem] = useState(ordem)
  const [aberta, setAberta] = useState<Chave | null>(null)

  useEffect(() => {
    if (aberto) {
      setRascunho(filtros)
      setRascunhoOrdem(ordem)
      setAberta(null)
    }
  }, [aberto, filtros, ordem])

  const visiveis = colunas.filter(
    (coluna) => perfil === 'admin' || coluna.chave !== 'setor',
  )
  const ativos = visiveis.filter((coluna) => !rascunhoVazio(coluna.chave, rascunho)).length

  return (
    <Dialog open={aberto} onOpenChange={(mudou) => !mudou && onFechar()}>
      <DialogContent className="w-[min(420px,92vw)] gap-0 p-0">
        <DialogHeader>
          <DialogTitle>Filtros</DialogTitle>
          <p className="caption text-ink-faint">
            {ativos === 0 ? 'Nenhum filtro ativo' : `${ativos} ${ativos === 1 ? 'ativo' : 'ativos'}`}
          </p>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          <div className="flex flex-col gap-2 pb-3">
            <p className="overline text-ink-faint">Ordenar por</p>
            <div className="flex gap-2">
              <Select
                items={visiveis
                  .filter((coluna) => coluna.ordenavel)
                  .map((coluna) => ({ value: coluna.chave, label: coluna.rotulo }))}
                value={rascunhoOrdem.coluna}
                onValueChange={(valor) =>
                  valor &&
                  setRascunhoOrdem({ ...rascunhoOrdem, coluna: valor as Chave })
                }
              >
                <SelectTrigger className="min-w-0 flex-1" aria-label="Ordenar por">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {visiveis
                    .filter((coluna) => coluna.ordenavel)
                    .map((coluna) => (
                      <SelectItem key={coluna.chave} value={coluna.chave}>
                        {coluna.rotulo}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              <Button
                variant="outline"
                size="icon"
                aria-label={
                  rascunhoOrdem.direcao === 'asc' ? 'Ordem crescente' : 'Ordem decrescente'
                }
                onClick={() =>
                  setRascunhoOrdem({
                    ...rascunhoOrdem,
                    direcao: rascunhoOrdem.direcao === 'asc' ? 'desc' : 'asc',
                  })
                }
              >
                {rascunhoOrdem.direcao === 'asc' ? (
                  <ArrowUp strokeWidth={1.7} aria-hidden />
                ) : (
                  <ArrowDown strokeWidth={1.7} aria-hidden />
                )}
              </Button>
            </div>
          </div>
          <div className="flex flex-col">
            {visiveis.map((coluna) => {
              const expandida = aberta === coluna.chave
              const resumo = resumoFiltro(coluna.chave, rascunho)
              return (
                <div key={coluna.chave} className="border-t border-line-soft">
                  <button
                    type="button"
                    data-proto={`painel-${coluna.chave}`}
                    aria-expanded={expandida}
                    onClick={() => setAberta(expandida ? null : coluna.chave)}
                    className="flex w-full items-center gap-2 py-2.5 text-left outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                  >
                    <span className="body-sm min-w-0 flex-1">
                      <span className={cn('block', resumo ? 'text-ink' : 'text-ink-soft')}>
                        {coluna.rotulo}
                      </span>
                      {resumo && (
                        <span className="caption block truncate text-accent-strong">{resumo}</span>
                      )}
                    </span>
                    {resumo && <Funnel strokeWidth={1.7} aria-hidden className="size-[13px] text-accent-strong" />}
                    <ChevronDown
                      strokeWidth={1.7}
                      aria-hidden
                      className={cn(
                        'size-[15px] text-ink-faint transition-transform',
                        expandida && 'rotate-180',
                      )}
                    />
                  </button>
                  {expandida && (
                    <div className="pb-3">
                      <ConteudoColuna
                        coluna={coluna}
                        rascunho={rascunhoDe(rascunho, coluna.chave)}
                        travado={coluna.chave === 'responsavel' && perfil !== 'admin'}
                        valores={
                          coluna.chave === 'responsavel' && perfil !== 'admin'
                            ? [eu]
                            : valoresDaColuna(coluna.chave)
                        }
                        onChange={(valor) =>
                          setRascunho((atual) => ({
                            ...atual,
                            ...valorDe(coluna.chave, valor),
                          }))
                        }
                      />
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
        <DialogFooter>
          <Button
            variant="ghost"
            onClick={() => setRascunho(filtrosVazios())}
            data-proto="painel-limpar"
          >
            Limpar filtros
          </Button>
          <Button
            data-proto="painel-aplicar"
            onClick={() => {
              onAplicar(rascunho, rascunhoOrdem)
              onFechar()
            }}
          >
            Aplicar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// --- seletor de versões -----------------------------------------------------

const versoes: { valor: Variante; rotulo: string }[] = [
  { valor: 'A', rotulo: 'A (um menu: filtro e ordenação)' },
  { valor: 'B', rotulo: 'B (menu com abas)' },
  { valor: 'C', rotulo: 'C (nome ordena, funil filtra)' },
]

function Seletor({ variante, onTrocar }: { variante: Variante; onTrocar: (v: Variante) => void }) {
  useEffect(() => {
    const aoTeclar = (event: KeyboardEvent) => {
      const alvo = event.target as HTMLElement
      if (alvo.closest('input, textarea, [contenteditable="true"]')) return
      if (event.key === 'ArrowLeft') {
        const i = versoes.findIndex((item) => item.valor === variante)
        onTrocar(versoes[(i + versoes.length - 1) % versoes.length].valor)
      }
      if (event.key === 'ArrowRight') {
        const i = versoes.findIndex((item) => item.valor === variante)
        onTrocar(versoes[(i + 1) % versoes.length].valor)
      }
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [variante, onTrocar])

  if (captura) return null

  return (
    <div className="fixed bottom-4 left-1/2 z-[80] flex -translate-x-1/2 items-center gap-2 rounded-(--radius-pill) border border-line bg-card py-1 pr-3 pl-1 shadow-(--shadow)">
      <Button
        variant="ghost"
        size="icon"
        aria-label="Versão anterior"
        onClick={() => {
          const i = versoes.findIndex((item) => item.valor === variante)
          onTrocar(versoes[(i + versoes.length - 1) % versoes.length].valor)
        }}
      >
        <ChevronLeft strokeWidth={1.7} aria-hidden />
      </Button>
      <span className="caption whitespace-nowrap">
        Versão <span className="body-strong">{variante}</span> ·{' '}
        {versoes.find((item) => item.valor === variante)?.rotulo.slice(3)}
      </span>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Próxima versão"
        onClick={() => {
          const i = versoes.findIndex((item) => item.valor === variante)
          onTrocar(versoes[(i + 1) % versoes.length].valor)
        }}
      >
        <ChevronRight strokeWidth={1.7} aria-hidden />
      </Button>
    </div>
  )
}

// --- tela -------------------------------------------------------------------

export default function Prototype837() {
  const [variante, setVariante] = useState<Variante>(varianteInicial)
  const [filtros, setFiltros] = useState<Filtros>(filtrosVazios)
  const [busca, setBusca] = useState('')
  const [ordem, setOrdem] = useState<{ coluna: Chave; direcao: 'asc' | 'desc' }>({
    coluna: 'data',
    direcao: 'desc',
  })
  const [pagina, setPagina] = useState(1)
  const [tamanho, setTamanho] = useState(10)
  const [painel, setPainel] = useState(false)
  const isMobile = useIsMobile()

  useEffect(() => {
    const url = new URL(window.location.href)
    url.searchParams.set('variant', variante)
    window.history.replaceState(null, '', url)
  }, [variante])

  const filtrados = useMemo(() => {
    const lista = atendimentos.filter((atendimento) =>
      passaNosFiltros(atendimento, filtros, busca),
    )
    const sinal = ordem.direcao === 'asc' ? 1 : -1
    return [...lista].sort((a, b) => {
      const va = valorOrdenacao(a, ordem.coluna)
      const vb = valorOrdenacao(b, ordem.coluna)
      if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * sinal
      return String(va).localeCompare(String(vb), 'pt-BR') * sinal
    })
  }, [filtros, busca, ordem])

  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / tamanho))
  const paginaAtual = Math.min(pagina, totalPaginas)
  const visiveis = filtrados.slice((paginaAtual - 1) * tamanho, paginaAtual * tamanho)

  const ativos = colunas.filter(
    (coluna) =>
      (perfil === 'admin' || coluna.chave !== 'setor') && !rascunhoVazio(coluna.chave, filtros),
  )
  const temFiltro = ativos.length > 0 || busca.trim() !== ''

  function aplicar(mudanca: Partial<Filtros>) {
    setFiltros((atual) => ({ ...atual, ...mudanca }))
    setPagina(1)
  }

  function limparColuna(chave: Chave) {
    setFiltros((atual) => ({ ...atual, ...valorDe(chave, { texto: '', lista: [], periodo: { ...periodoVazio } }) }))
    setPagina(1)
  }

  function limparTudo() {
    setFiltros(filtrosVazios())
    setBusca('')
    setPagina(1)
  }

  function ordenar(coluna: Chave, direcao: 'asc' | 'desc') {
    setOrdem({ coluna, direcao })
    setPagina(1)
  }

  const colunasVisiveis = colunas.filter(
    (coluna) => perfil === 'admin' || coluna.chave !== 'setor',
  )

  return (
    <Shell tema={tema} perfil={perfil}>
      <Topbar
        breadcrumb={perfil === 'admin' ? 'Todos os setores' : 'Suporte Sistemas'}
        title="Atendimentos"
        action={
          <Button>
            <Plus strokeWidth={1.7} aria-hidden />
            Novo atendimento
          </Button>
        }
      />
      <div className="flex min-h-0 flex-1 flex-col gap-3 px-4 py-4 md:px-[30px] md:py-[30px]">
        <div className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1.5">
          <div className={cn('flex items-center gap-2', isMobile && 'w-full')}>
          <SearchBox
            value={busca}
            onChange={(valor) => {
              setBusca(valor)
              setPagina(1)
            }}
            label="Buscar chamados"
            placeholder="Protocolo, contato, telefone, órgão ou texto"
            onClear={() => {
              setBusca('')
              setPagina(1)
            }}
          />
          {isMobile && (
            <Button
              variant="outline"
              data-proto="filtros-celular"
              onClick={() => setPainel(true)}
              aria-label={
                ativos.length > 0
                  ? `Filtros, ${ativos.length} ${ativos.length === 1 ? 'ativo' : 'ativos'}`
                  : 'Filtros'
              }
            >
              <ListFilter strokeWidth={1.7} aria-hidden />
              Filtros
              {ativos.length > 0 && (
                <span
                  aria-hidden
                  className="mono-num flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[calc(10px*var(--text-scale))] leading-none font-medium text-primary-foreground"
                >
                  {ativos.length}
                </span>
              )}
            </Button>
          )}
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            {ativos.map((coluna) => (
              <Etiqueta
                key={coluna.chave}
                chave={coluna.chave}
                filtros={filtros}
                onRemover={limparColuna}
              />
            ))}
            {temFiltro && (
              <Button variant="ghost" size="sm" onClick={limparTudo} data-proto="limpar-tudo">
                <X strokeWidth={1.7} aria-hidden />
                Limpar filtros
              </Button>
            )}
          </div>
        </div>

        <Card className="min-h-0 flex-1 gap-0 py-0">
          {visiveis.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 py-10">
              <Inbox strokeWidth={1.7} aria-hidden className="size-[30px] text-ink-faint opacity-50" />
              <p className="caption text-ink-faint">Nenhum chamado encontrado.</p>
            </div>
          ) : isMobile ? (
            <ul aria-label="Atendimentos" className="min-h-0 flex-1 overflow-y-auto">
              {visiveis.map((atendimento) => (
                <Cartao key={atendimento.id} atendimento={atendimento} perfil={perfil} />
              ))}
            </ul>
          ) : (
            <Table containerClassName="min-h-0 flex-1 overflow-auto">
              <TableHeader className="sticky top-0 z-10 in-data-[contrast=high]:bg-background">
                <TableRow>
                  {colunasVisiveis.map((coluna) => (
                    <CabecalhoColuna
                      key={coluna.chave}
                      coluna={coluna}
                      filtros={filtros}
                      ordem={ordem}
                      variante={variante}
                      perfil={perfil}
                      onAplicar={aplicar}
                      onLimpar={limparColuna}
                      onOrdenar={ordenar}
                    />
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {visiveis.map((atendimento) => (
                  <Linha key={atendimento.id} atendimento={atendimento} perfil={perfil} />
                ))}
              </TableBody>
            </Table>
          )}
          <Rodape
            pagina={paginaAtual}
            tamanho={tamanho}
            total={filtrados.length}
            onPagina={setPagina}
            onTamanho={(valor) => {
              setTamanho(valor)
              setPagina(1)
            }}
          />
        </Card>
      </div>
      <PainelFiltros
        aberto={painel}
        onFechar={() => setPainel(false)}
        filtros={filtros}
        ordem={ordem}
        perfil={perfil}
        onAplicar={(novos, novaOrdem) => {
          setFiltros(novos)
          setOrdem(novaOrdem)
          setPagina(1)
        }}
      />
      <Seletor variante={variante} onTrocar={setVariante} />
    </Shell>
  )
}
