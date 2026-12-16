// PROTÓTIPO #923 — descartável, não vai para a main.
// Versão A' (A com o posicionamento de B): o Topbar deixa de ser faixa com divisória e vira o
// título no topo do conteúdo, alinhado a ele, sem breadcrumb; o ajuste vale para todas as telas
// que usam o componente Topbar (título sempre a 30px do topo, ação centrada na linha do título
// sem aumentar a faixa e 16px até o primeiro bloco). Atendimentos traz também a barra de
// busca/etiquetas + "Registrar atendimento" entre o Ao vivo e a tabela e o filtro de Setor
// próprio do Ao vivo (admin).
//   ?prototype=923&tela=atendimentos|chamados|chamado|contatos
//   &aba=fila|atendimento|pendentes&perfil=admin|atendente
//   &setor=Tributos&filtros=1&tema=claro|escuro&captura=1
// Dados fictícios (o repositório é público).
import {
  ArrowRight,
  Bell,
  BookUser,
  Boxes,
  Building2,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CirclePause,
  ClipboardCheck,
  Download,
  Phone,
  Funnel,
  Inbox,
  Landmark,
  LayoutDashboard,
  MessagesSquare,
  Plus,
  QrCode,
  Tags,
  UserCheck,
  X,
} from 'lucide-react'
import { type CSSProperties, type ReactNode, useMemo, useState } from 'react'
import symbol from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo.svg'
import symbolDark from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo-escuro.svg'
import { ColumnFilterTag } from '@/components/ColumnFilter'
import { SearchBox } from '@/components/SearchBox'
import { PageContent, Topbar } from '@/components/Topbar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Empty, EmptyDescription, EmptyMedia } from '@/components/ui/empty'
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
import { cn } from '@/lib/utils'

// --- parâmetros -------------------------------------------------------------

type Tela = 'atendimentos' | 'chamados' | 'chamado' | 'contatos'
type Tema = 'claro' | 'escuro'
type Perfil = 'admin' | 'atendente'
type Aba = 'fila' | 'atendimento' | 'pendentes'

const params = new URLSearchParams(window.location.search)
const tema = (params.get('tema') ?? 'claro') as Tema
const perfil = (params.get('perfil') ?? 'admin') as Perfil
const tela = (
  ['atendimentos', 'chamados', 'chamado', 'contatos'].includes(params.get('tela') ?? '')
    ? params.get('tela')
    : 'atendimentos'
) as Tela
const abaInicial = (
  ['fila', 'atendimento', 'pendentes'].includes(params.get('aba') ?? '')
    ? params.get('aba')
    : 'atendimento'
) as Aba

if (typeof document !== 'undefined') {
  document.documentElement.dataset.theme = tema === 'escuro' ? 'dark' : 'light'
  document.title = 'Protótipo #923 — Atendimentos'
}

// --- dados fictícios --------------------------------------------------------

const setores = ['Suporte Sistemas', 'Tributos', 'Financeiro', 'Social'] as const
type Setor = (typeof setores)[number]

type LiveTicket = {
  id: number
  protocol: string
  contato: string
  orgao: string
  setor: Setor
  arrivedMin: number
  assignedMin?: number
  pendingMin?: number
  motivo?: string
  responsavel?: string
}

const emAtendimento: LiveTicket[] = [
  {
    id: 1,
    protocol: '2026-000612',
    contato: 'Maria Aparecida Oliveira de Souza',
    orgao: 'Prefeitura de Itupeva',
    setor: 'Suporte Sistemas',
    arrivedMin: 12,
    assignedMin: 8,
    responsavel: 'Juliana Prado',
  },
  {
    id: 2,
    protocol: '2026-000611',
    contato: 'João Pereira da Silva Santos',
    orgao: 'Prefeitura de Indaiatuba',
    setor: 'Tributos',
    arrivedMin: 34,
    assignedMin: 21,
    responsavel: 'Marcos Vinícius',
  },
  {
    id: 3,
    protocol: '2026-000610',
    contato: 'Ana Clara Menezes dos Santos',
    orgao: 'Itupeva Previdência',
    setor: 'Financeiro',
    arrivedMin: 55,
    assignedMin: 40,
    responsavel: 'Fernanda Lima',
  },
  {
    id: 4,
    protocol: '2026-000609',
    contato: 'Carlos Eduardo Nogueira',
    orgao: 'Câmara de Valinhos',
    setor: 'Suporte Sistemas',
    arrivedMin: 68,
    assignedMin: 52,
    responsavel: 'Larissa Mendes',
  },
  {
    id: 5,
    protocol: '2026-000608',
    contato: 'Regina da Conceição Albuquerque',
    orgao: 'Prefeitura de Itupeva',
    setor: 'Social',
    arrivedMin: 91,
    assignedMin: 70,
    responsavel: 'Ana Paula Souza',
  },
  {
    id: 6,
    protocol: '2026-000607',
    contato: 'Paulo Henrique Martins',
    orgao: 'Itupeva Previdência',
    setor: 'Financeiro',
    arrivedMin: 110,
    assignedMin: 84,
    responsavel: 'Fernanda Lima',
  },
  {
    id: 7,
    protocol: '2026-000606',
    contato: 'Luciana Ferreira dos Santos',
    orgao: 'Prefeitura de Hortolândia',
    setor: 'Tributos',
    arrivedMin: 128,
    assignedMin: 101,
    responsavel: 'Marcos Vinícius',
  },
]

const pendentesTodos: LiveTicket[] = [
  {
    id: 21,
    protocol: '2026-000598',
    contato: 'Roberto Alves Pinheiro',
    orgao: 'Câmara de Valinhos',
    setor: 'Tributos',
    arrivedMin: 160,
    pendingMin: 140,
    motivo: 'Aguardando retorno do contribuinte',
  },
  {
    id: 22,
    protocol: '2026-000597',
    contato: 'Fernanda Souza Lima',
    orgao: 'Prefeitura de Indaiatuba',
    setor: 'Suporte Sistemas',
    arrivedMin: 175,
    pendingMin: 152,
    motivo: 'Sem resposta do órgão',
  },
  {
    id: 23,
    protocol: '2026-000596',
    contato: 'Marcos Antônio Ribeiro',
    orgao: 'Prefeitura de Itupeva',
    setor: 'Social',
    arrivedMin: 190,
    pendingMin: 170,
    motivo: 'Aguardando documento',
  },
  {
    id: 24,
    protocol: '2026-000595',
    contato: 'Patrícia Gomes Azevedo',
    orgao: 'Itupeva Previdência',
    setor: 'Financeiro',
    arrivedMin: 205,
    pendingMin: 181,
    motivo: 'Transferido para outro setor',
  },
  {
    id: 25,
    protocol: '2026-000594',
    contato: 'Daniel Oliveira Costa',
    orgao: 'Prefeitura de Indaiatuba',
    setor: 'Tributos',
    arrivedMin: 220,
    pendingMin: 199,
    motivo: 'Aguardando retorno do contribuinte',
  },
  {
    id: 26,
    protocol: '2026-000593',
    contato: 'Beatriz Nunes Carvalho',
    orgao: 'Câmara de Valinhos',
    setor: 'Suporte Sistemas',
    arrivedMin: 235,
    pendingMin: 214,
    motivo: 'Sem resposta do órgão',
  },
  {
    id: 27,
    protocol: '2026-000592',
    contato: 'Eduardo Mendes Rocha',
    orgao: 'Prefeitura de Itupeva',
    setor: 'Financeiro',
    arrivedMin: 250,
    pendingMin: 226,
    motivo: 'Aguardando documento',
  },
  {
    id: 28,
    protocol: '2026-000591',
    contato: 'Juliana Alves Barros',
    orgao: 'Prefeitura de Hortolândia',
    setor: 'Social',
    arrivedMin: 265,
    pendingMin: 240,
    motivo: 'Aguardando retorno do contribuinte',
  },
  {
    id: 29,
    protocol: '2026-000590',
    contato: 'Antônio Carlos Ferreira',
    orgao: 'Itupeva Previdência',
    setor: 'Tributos',
    arrivedMin: 280,
    pendingMin: 258,
    motivo: 'Sem resposta do órgão',
  },
  {
    id: 30,
    protocol: '2026-000589',
    contato: 'Camila Rodrigues Dias',
    orgao: 'Prefeitura de Indaiatuba',
    setor: 'Suporte Sistemas',
    arrivedMin: 295,
    pendingMin: 271,
    motivo: 'Aguardando documento',
  },
  {
    id: 31,
    protocol: '2026-000588',
    contato: 'Rafael Lima Moreira',
    orgao: 'Câmara de Valinhos',
    setor: 'Financeiro',
    arrivedMin: 310,
    pendingMin: 286,
    motivo: 'Aguardando retorno do contribuinte',
  },
  {
    id: 32,
    protocol: '2026-000587',
    contato: 'Tatiane Souza Ramos',
    orgao: 'Prefeitura de Itupeva',
    setor: 'Social',
    arrivedMin: 325,
    pendingMin: 300,
    motivo: 'Sem resposta do órgão',
  },
  {
    id: 33,
    protocol: '2026-000586',
    contato: 'Gustavo Henrique Almeida',
    orgao: 'Prefeitura de Hortolândia',
    setor: 'Tributos',
    arrivedMin: 340,
    pendingMin: 316,
    motivo: 'Aguardando documento',
  },
  {
    id: 34,
    protocol: '2026-000585',
    contato: 'Vanessa Cristina Prado',
    orgao: 'Itupeva Previdência',
    setor: 'Suporte Sistemas',
    arrivedMin: 355,
    pendingMin: 330,
    motivo: 'Aguardando retorno do contribuinte',
  },
]

type Situacao = 'encerrado' | 'cancelado' | 'transferido'
type Legado = 'lancado' | 'manual' | 'na-fila' | 'erro' | 'nao-se-aplica'

type Realizado = {
  id: number
  protocolo: string
  encerrado: string
  contato: string
  telefone: string
  orgao: string
  setor: Setor
  responsavel: string | null
  assunto: string | null
  modulos: string[]
  situacao: Situacao
  legado: Legado
}

const realizados: Realizado[] = [
  {
    id: 101,
    protocolo: '2026-000482',
    encerrado: 'Hoje 09:12',
    contato: 'Maria Aparecida Oliveira de Souza',
    telefone: '(11) 99999-0001',
    orgao: 'Prefeitura de Itupeva',
    setor: 'Suporte Sistemas',
    responsavel: 'Juliana Prado',
    assunto: 'Erro ao gerar a guia no portal do cidadão',
    modulos: ['Protocolo'],
    situacao: 'encerrado',
    legado: 'lancado',
  },
  {
    id: 102,
    protocolo: '2026-000481',
    encerrado: 'Hoje 08:47',
    contato: 'João Pereira da Silva Santos',
    telefone: '(11) 99999-0002',
    orgao: 'Prefeitura de Indaiatuba',
    setor: 'Tributos',
    responsavel: 'Marcos Vinícius',
    assunto: 'Segunda via do IPTU 2026',
    modulos: ['Arrecadação', 'IPTU'],
    situacao: 'encerrado',
    legado: 'na-fila',
  },
  {
    id: 103,
    protocolo: '2026-000479',
    encerrado: 'Ontem 17:30',
    contato: 'Ana Clara Menezes dos Santos',
    telefone: '(11) 99999-0003',
    orgao: 'Itupeva Previdência',
    setor: 'Financeiro',
    responsavel: 'Fernanda Lima',
    assunto: 'Conferência da folha de dezembro',
    modulos: ['Folha de pagamento'],
    situacao: 'encerrado',
    legado: 'lancado',
  },
  {
    id: 104,
    protocolo: '2026-000477',
    encerrado: 'Ontem 15:02',
    contato: 'Carlos Eduardo Nogueira',
    telefone: '(11) 99999-0004',
    orgao: 'Câmara de Valinhos',
    setor: 'Tributos',
    responsavel: 'Marcos Vinícius',
    assunto: 'Certidão negativa de débitos',
    modulos: ['Certidões'],
    situacao: 'encerrado',
    legado: 'manual',
  },
  {
    id: 105,
    protocolo: '2026-000475',
    encerrado: '14/12 11:20',
    contato: 'Regina da Conceição Albuquerque',
    telefone: '(11) 99999-0005',
    orgao: 'Prefeitura de Itupeva',
    setor: 'Social',
    responsavel: 'Ana Paula Souza',
    assunto: 'Campo do prontuário não abre no sistema social',
    modulos: ['Social', 'GED'],
    situacao: 'encerrado',
    legado: 'erro',
  },
  {
    id: 106,
    protocolo: '2026-000473',
    encerrado: '14/12 16:40',
    contato: 'Paulo Henrique Martins',
    telefone: '(11) 99999-0006',
    orgao: 'Itupeva Previdência',
    setor: 'Financeiro',
    responsavel: 'Fernanda Lima',
    assunto: 'Reemissão de DAM do mês anterior',
    modulos: ['Arrecadação'],
    situacao: 'cancelado',
    legado: 'nao-se-aplica',
  },
  {
    id: 107,
    protocolo: '2026-000470',
    encerrado: '13/12 10:15',
    contato: 'Luciana Ferreira dos Santos',
    telefone: '(11) 99999-0007',
    orgao: 'Prefeitura de Hortolândia',
    setor: 'Suporte Sistemas',
    responsavel: 'Juliana Prado',
    assunto: 'Acesso ao portal do servidor',
    modulos: ['Protocolo'],
    situacao: 'encerrado',
    legado: 'erro',
  },
  {
    id: 108,
    protocolo: '2026-000468',
    encerrado: '12/12 14:22',
    contato: 'Roberto Alves Pinheiro',
    telefone: '(11) 99999-0008',
    orgao: 'Câmara de Valinhos',
    setor: 'Tributos',
    responsavel: null,
    assunto: null,
    modulos: [],
    situacao: 'transferido',
    legado: 'nao-se-aplica',
  },
  {
    id: 109,
    protocolo: '2026-000465',
    encerrado: '12/12 09:05',
    contato: 'Fernanda Souza Lima',
    telefone: '(11) 99999-0009',
    orgao: 'Prefeitura de Indaiatuba',
    setor: 'Suporte Sistemas',
    responsavel: 'Larissa Mendes',
    assunto: 'Troca de titularidade do imóvel',
    modulos: ['Tributário'],
    situacao: 'encerrado',
    legado: 'lancado',
  },
  {
    id: 110,
    protocolo: '2026-000462',
    encerrado: '11/12 16:12',
    contato: 'Marcos Antônio Ribeiro',
    telefone: '(11) 99999-0010',
    orgao: 'Prefeitura de Itupeva',
    setor: 'Social',
    responsavel: 'Ana Paula Souza',
    assunto: 'Atualização de cadastro familiar',
    modulos: ['Social'],
    situacao: 'encerrado',
    legado: 'manual',
  },
  {
    id: 111,
    protocolo: '2026-000460',
    encerrado: '11/12 10:44',
    contato: 'Patrícia Gomes Azevedo',
    telefone: '(11) 99999-0011',
    orgao: 'Itupeva Previdência',
    setor: 'Financeiro',
    responsavel: 'Fernanda Lima',
    assunto: 'Dúvida sobre descontos da folha',
    modulos: ['Folha de pagamento'],
    situacao: 'encerrado',
    legado: 'lancado',
  },
  {
    id: 112,
    protocolo: '2026-000458',
    encerrado: '10/12 15:30',
    contato: 'Daniel Oliveira Costa',
    telefone: '(11) 99999-0012',
    orgao: 'Prefeitura de Indaiatuba',
    setor: 'Tributos',
    responsavel: 'Marcos Vinícius',
    assunto: 'Parcelamento de débito atrasado',
    modulos: ['Dívida Ativa'],
    situacao: 'encerrado',
    legado: 'manual',
  },
  {
    id: 113,
    protocolo: '2026-000455',
    encerrado: '10/12 09:18',
    contato: 'Beatriz Nunes Carvalho',
    telefone: '(11) 99999-0013',
    orgao: 'Câmara de Valinhos',
    setor: 'Suporte Sistemas',
    responsavel: 'Juliana Prado',
    assunto: 'Impressão de protocolo travando',
    modulos: ['Protocolo'],
    situacao: 'cancelado',
    legado: 'nao-se-aplica',
  },
  {
    id: 114,
    protocolo: '2026-000452',
    encerrado: '09/12 14:01',
    contato: 'Eduardo Mendes Rocha',
    telefone: '(11) 99999-0014',
    orgao: 'Prefeitura de Itupeva',
    setor: 'Financeiro',
    responsavel: 'Fernanda Lima',
    assunto: 'Emissão de nota de empenho',
    modulos: ['Financeiro'],
    situacao: 'encerrado',
    legado: 'lancado',
  },
  {
    id: 115,
    protocolo: '2026-000449',
    encerrado: '09/12 08:55',
    contato: 'Juliana Alves Barros',
    telefone: '(11) 99999-0015',
    orgao: 'Prefeitura de Hortolândia',
    setor: 'Social',
    responsavel: 'Ana Paula Souza',
    assunto: 'Agendamento de visita domiciliar',
    modulos: ['Social'],
    situacao: 'encerrado',
    legado: 'erro',
  },
  {
    id: 116,
    protocolo: '2026-000446',
    encerrado: '08/12 17:24',
    contato: 'Antônio Carlos Ferreira',
    telefone: '(11) 99999-0016',
    orgao: 'Itupeva Previdência',
    setor: 'Tributos',
    responsavel: 'Larissa Mendes',
    assunto: 'Isenção de IPTU para aposentado',
    modulos: ['IPTU', 'Certidões'],
    situacao: 'encerrado',
    legado: 'manual',
  },
  {
    id: 117,
    protocolo: '2026-000443',
    encerrado: '08/12 11:10',
    contato: 'Camila Rodrigues Dias',
    telefone: '(11) 99999-0017',
    orgao: 'Prefeitura de Indaiatuba',
    setor: 'Suporte Sistemas',
    responsavel: 'Larissa Mendes',
    assunto: 'Senha do sistema do servidor',
    modulos: ['Protocolo'],
    situacao: 'encerrado',
    legado: 'lancado',
  },
  {
    id: 118,
    protocolo: '2026-000440',
    encerrado: '07/12 16:02',
    contato: 'Rafael Lima Moreira',
    telefone: '(11) 99999-0018',
    orgao: 'Câmara de Valinhos',
    setor: 'Financeiro',
    responsavel: null,
    assunto: 'Segunda via de boleto',
    modulos: ['Arrecadação'],
    situacao: 'transferido',
    legado: 'nao-se-aplica',
  },
  {
    id: 119,
    protocolo: '2026-000438',
    encerrado: '07/12 09:33',
    contato: 'Tatiane Souza Ramos',
    telefone: '(11) 99999-0019',
    orgao: 'Prefeitura de Itupeva',
    setor: 'Social',
    responsavel: 'Ana Paula Souza',
    assunto: 'Cadastro do CadÚnico',
    modulos: ['Social'],
    situacao: 'encerrado',
    legado: 'lancado',
  },
  {
    id: 120,
    protocolo: '2026-000435',
    encerrado: '06/12 14:47',
    contato: 'Gustavo Henrique Almeida',
    telefone: '(11) 99999-0020',
    orgao: 'Prefeitura de Hortolândia',
    setor: 'Tributos',
    responsavel: 'Marcos Vinícius',
    assunto: 'Cadastro de imóvel novo',
    modulos: ['Cadastro imobiliário'],
    situacao: 'encerrado',
    legado: 'manual',
  },
  {
    id: 121,
    protocolo: '2026-000432',
    encerrado: '06/12 10:05',
    contato: 'Vanessa Cristina Prado',
    telefone: '(11) 99999-0021',
    orgao: 'Itupeva Previdência',
    setor: 'Suporte Sistemas',
    responsavel: 'Juliana Prado',
    assunto: 'Erro no envio de anexo',
    modulos: ['GED'],
    situacao: 'encerrado',
    legado: 'lancado',
  },
  {
    id: 122,
    protocolo: '2026-000430',
    encerrado: '05/12 15:20',
    contato: 'Rodrigo César Batista',
    telefone: '(11) 99999-0022',
    orgao: 'Prefeitura de Indaiatuba',
    setor: 'Tributos',
    responsavel: 'Larissa Mendes',
    assunto: 'Retificação de lançamento',
    modulos: ['Arrecadação'],
    situacao: 'encerrado',
    legado: 'erro',
  },
  {
    id: 123,
    protocolo: '2026-000427',
    encerrado: '05/12 08:40',
    contato: 'Denise Almeida Rocha',
    telefone: '(11) 99999-0023',
    orgao: 'Câmara de Valinhos',
    setor: 'Financeiro',
    responsavel: 'Fernanda Lima',
    assunto: 'Suprimento de fundos',
    modulos: ['Financeiro'],
    situacao: 'encerrado',
    legado: 'lancado',
  },
  {
    id: 24,
    protocolo: '2026-000425',
    encerrado: '04/12 13:15',
    contato: 'Sérgio Luiz Teixeira',
    telefone: '(11) 99999-0024',
    orgao: 'Prefeitura de Itupeva',
    setor: 'Social',
    responsavel: null,
    assunto: 'Reclamação sem assunto',
    modulos: [],
    situacao: 'cancelado',
    legado: 'nao-se-aplica',
  },
]

// --- formato ----------------------------------------------------------------

function tempo(min: number) {
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m === 0 ? `${h} h` : `${h} h ${m} min`
}

const situacaoLabel: Record<Situacao, string> = {
  encerrado: 'Encerrado',
  cancelado: 'Cancelado',
  transferido: 'Transferido',
}
const legadoLabel: Record<Legado, string> = {
  lancado: 'Lançado',
  manual: 'Lançado manualmente',
  'na-fila': 'Na fila',
  erro: 'Erro',
  'nao-se-aplica': 'Não se aplica',
}

// --- casca do app -----------------------------------------------------------

function Sidebar({ tema, ativo }: { tema: Tema; ativo: string }) {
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
      {item('Atendimentos', ClipboardCheck, ativo === 'Atendimentos')}
      {item('Chamados', MessagesSquare, ativo === 'Chamados')}
      {item('Contatos', BookUser, ativo === 'Contatos')}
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
          <p className="caption truncate text-ink-soft">
            {perfil === 'admin' ? 'Administrador' : 'Atendente · Suporte Sistemas'}
          </p>
        </div>
      </div>
    </aside>
  )
}

function Shell({ ativo, children }: { ativo: string; children: ReactNode }) {
  return (
    <div
      className="flex h-dvh flex-col overflow-hidden bg-background text-foreground"
      style={{ '--header-height': '3.5rem', '--content-max': '100%' } as CSSProperties}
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
        <Sidebar tema={tema} ativo={ativo} />
        <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">{children}</main>
      </div>
    </div>
  )
}

// --- peças do Ao vivo -------------------------------------------------------

const livePageSize = 5

function Count({ value }: { value: number }) {
  return <span className="mono-num font-semibold text-accent-strong">({value})</span>
}

function ContactCell({
  ticket,
  showSector,
  className = 'w-full max-w-0',
}: {
  ticket: LiveTicket
  showSector: boolean
  className?: string
}) {
  return (
    <TableCell className={cn('whitespace-normal', className)}>
      <p className="body-strong truncate underline-offset-2 hover:text-accent-strong hover:underline">
        {ticket.contato}
      </p>
      <p className="caption truncate text-ink-faint">
        <span className="mono-num">{ticket.protocol}</span> · {ticket.orgao}
        {showSector && <> · {ticket.setor}</>}
      </p>
    </TableCell>
  )
}

function FillerRows({
  rows,
  variant,
}: {
  rows: number
  variant: 'fila' | 'atendimento' | 'pendentes'
}) {
  return Array.from({ length: rows }, (_, index) => (
    <TableRow
      key={`filler-${index}`}
      aria-hidden
      className="h-[calc(3.65rem*var(--text-scale))] border-b border-transparent hover:bg-transparent"
    >
      <TableCell className="w-full max-w-0 whitespace-normal">
        <span className="body-strong">&nbsp;</span>
        <p className="caption truncate text-ink-faint">
          <span className="mono-num">&nbsp;</span>
        </p>
      </TableCell>
      {variant === 'pendentes' ? (
        <>
          <TableCell className="max-w-0 whitespace-normal">
            <p className="body-sm">&nbsp;</p>
          </TableCell>
          <TableCell className="w-[120px] text-right">
            <p className="mono-num">&nbsp;</p>
          </TableCell>
        </>
      ) : (
        <>
          <TableCell className="whitespace-nowrap text-right">
            <p className="mono-num">&nbsp;</p>
            <p className="caption text-ink-faint">&nbsp;</p>
          </TableCell>
          {variant === 'fila' && <TableCell className="w-0" />}
        </>
      )}
    </TableRow>
  ))
}

function EmptyOverlay({ icon: Icon, text }: { icon: typeof Inbox; text: string }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-10 bottom-0 flex items-center justify-center">
      <Empty className="gap-2 p-4">
        <EmptyMedia>
          <Icon strokeWidth={1.7} aria-hidden />
        </EmptyMedia>
        <EmptyDescription>{text}</EmptyDescription>
      </Empty>
    </div>
  )
}

function LivePagination({
  page,
  total,
  noun,
  onPage,
  label,
}: {
  page: number
  total: number
  noun: [string, string]
  onPage: (page: number) => void
  label: string
}) {
  const totalPages = Math.max(1, Math.ceil(total / livePageSize))
  return (
    <div className="flex shrink-0 items-center justify-between gap-3 border-t border-line px-4 py-2.5">
      <p className="caption text-ink-soft">
        Página <span className="mono-num">{page}</span> de{' '}
        <span className="mono-num">{totalPages}</span> · <span className="mono-num">{total}</span>{' '}
        {total === 1 ? noun[0] : noun[1]}
      </p>
      <nav aria-label={label} className="flex items-center gap-1">
        <Button
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
          aria-label="Página anterior"
        >
          <ChevronLeft strokeWidth={1.7} aria-hidden />
          Anterior
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onPage(page + 1)}
          aria-label="Próxima página"
        >
          Próxima
          <ChevronRight strokeWidth={1.7} aria-hidden />
        </Button>
      </nav>
    </div>
  )
}

function LiveBody({
  aba,
  showSector,
  tickets,
  page,
  onPage,
  reason,
}: {
  aba: Aba
  showSector: boolean
  tickets: LiveTicket[]
  page: number
  onPage: (page: number) => void
  reason?: string
}) {
  const shown = tickets.slice((page - 1) * livePageSize, page * livePageSize)
  const empty = aba === 'fila' ? true : tickets.length === 0
  const emptyText =
    reason === 'erro'
      ? 'Não foi possível carregar a fila.'
      : aba === 'fila'
        ? 'Nenhum chamado na fila.'
        : aba === 'atendimento'
          ? 'Nenhum chamado em atendimento.'
          : 'Nenhum chamado pendente.'
  const EmptyIcon = aba === 'fila' ? Inbox : aba === 'atendimento' ? MessagesSquare : CirclePause
  return (
    <>
      <div className="relative h-[calc(21.75rem*var(--text-scale))] overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className={cn('text-ink', aba === 'pendentes' && 'w-[20rem]')}>
                Chamado
              </TableHead>
              {aba === 'pendentes' ? (
                <>
                  <TableHead className="text-ink">Motivo</TableHead>
                  <TableHead className="w-[120px] whitespace-nowrap text-right text-ink">
                    Parado há
                  </TableHead>
                </>
              ) : (
                <>
                  <TableHead className="w-[140px] whitespace-nowrap text-right text-ink">
                    {aba === 'fila' ? 'Na fila há' : 'Responsável'}
                  </TableHead>
                  {aba === 'fila' && (
                    <TableHead className="w-[150px]">
                      <span className="sr-only">Ações</span>
                    </TableHead>
                  )}
                </>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.length === 0 ? (
              <FillerRows rows={livePageSize} variant={aba} />
            ) : (
              <>
                {shown.map((ticket) => (
                  <TableRow
                    key={ticket.id}
                    className="relative h-[calc(3.65rem*var(--text-scale))]"
                  >
                    <ContactCell
                      ticket={ticket}
                      showSector={showSector}
                      className={aba === 'pendentes' ? 'w-[20rem] max-w-0' : 'w-full max-w-0'}
                    />
                    {aba === 'pendentes' ? (
                      <>
                        <TableCell className="max-w-0 whitespace-normal">
                          <p className="truncate">{ticket.motivo}</p>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-right">
                          <p className="mono-num">{tempo(ticket.pendingMin ?? 0)}</p>
                        </TableCell>
                      </>
                    ) : (
                      <>
                        <TableCell className="whitespace-nowrap text-right">
                          {aba === 'fila' ? (
                            <>
                              <p className="mono-num">{tempo(ticket.arrivedMin)}</p>
                              <p className="caption text-ink-faint">na fila</p>
                            </>
                          ) : (
                            <>
                              <p className="body-sm truncate">
                                {ticket.responsavel === 'Larissa Mendes' ? (
                                  <Badge tone="success">Você</Badge>
                                ) : (
                                  ticket.responsavel
                                )}
                              </p>
                              <p className="caption text-ink-faint">
                                há{' '}
                                <span className="mono-num">{tempo(ticket.assignedMin ?? 0)}</span>
                              </p>
                            </>
                          )}
                        </TableCell>
                        {aba === 'fila' && (
                          <TableCell className="w-0">
                            <div className="flex items-center justify-end gap-1">
                              <Button size="sm">
                                <UserCheck strokeWidth={1.7} aria-hidden />
                                Assumir
                              </Button>
                            </div>
                          </TableCell>
                        )}
                      </>
                    )}
                  </TableRow>
                ))}
                <FillerRows rows={livePageSize - shown.length} variant={aba} />
              </>
            )}
          </TableBody>
        </Table>
        {empty && <EmptyOverlay icon={EmptyIcon} text={emptyText} />}
      </div>
      <LivePagination
        page={page}
        total={tickets.length}
        noun={['chamado', 'chamados']}
        onPage={onPage}
        label={
          aba === 'fila'
            ? 'Paginação da Fila'
            : aba === 'atendimento'
              ? 'Paginação de Em atendimento'
              : 'Paginação de Pendentes'
        }
      />
    </>
  )
}

// --- filtro de Setor do Ao vivo ---------------------------------------------

const sectorKey = 'atendimentos-live-sector'

function readSavedSector(): string {
  try {
    return localStorage.getItem(sectorKey) ?? 'todos'
  } catch {
    return 'todos'
  }
}

function saveSector(value: string) {
  try {
    if (value === 'todos') localStorage.removeItem(sectorKey)
    else localStorage.setItem(sectorKey, value)
  } catch {
    // sem localStorage: vale só a memória do protótipo
  }
}

// --- barra de busca, etiquetas e botão --------------------------------------

type Tag = { key: string; label: string; value: string }

function FilterBar({
  query,
  onQuery,
  tags,
  onRemoveTag,
  onClearAll,
  onRegister,
}: {
  query: string
  onQuery: (value: string) => void
  tags: Tag[]
  onRemoveTag: (key: string) => void
  onClearAll: () => void
  onRegister: () => void
}) {
  const search = (
    <SearchBox
      value={query}
      onChange={onQuery}
      label="Buscar chamados"
      placeholder="Protocolo, contato, telefone, órgão ou texto"
      onClear={query ? () => onQuery('') : undefined}
    />
  )
  const chips = (
    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
      {tags.map((tag) => (
        <ColumnFilterTag
          key={tag.key}
          columnKey={tag.key}
          label={tag.label}
          value={tag.value}
          onRemove={() => onRemoveTag(tag.key)}
        />
      ))}
      {tags.length > 0 && (
        <Button variant="ghost" size="sm" onClick={onClearAll}>
          <X strokeWidth={1.7} aria-hidden />
          Limpar filtros
        </Button>
      )}
    </div>
  )
  const button = (
    <Button onClick={onRegister} aria-label="Registrar atendimento">
      <Plus strokeWidth={1.7} aria-hidden />
      Registrar atendimento
    </Button>
  )

  return (
    <div className="flex shrink-0 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {search}
        <div className="ml-auto">{button}</div>
      </div>
      {chips}
    </div>
  )
}

// --- tabela de atendimentos realizados --------------------------------------

function RealizadoRow({ item, isAdmin }: { item: Realizado; isAdmin: boolean }) {
  const tone =
    item.situacao === 'cancelado'
      ? 'danger'
      : item.situacao === 'transferido'
        ? 'warning'
        : 'neutral'
  return (
    <TableRow className="relative">
      <TableCell className="mono-num caption whitespace-nowrap">
        <span className="body-strong underline-offset-2 hover:text-accent-strong hover:underline">
          {item.protocolo}
        </span>
      </TableCell>
      <TableCell className="mono-num caption whitespace-nowrap">{item.encerrado}</TableCell>
      <TableCell className="max-w-[120px]">
        <p className="truncate" title={item.contato}>
          {item.contato}
        </p>
        <p className="mono-num caption text-ink-faint">{item.telefone}</p>
      </TableCell>
      <TableCell className="max-w-[110px] truncate" title={item.orgao}>
        {item.orgao}
      </TableCell>
      {isAdmin && (
        <TableCell className="max-w-[110px] truncate" title={item.setor}>
          {item.setor}
        </TableCell>
      )}
      <TableCell className="max-w-[100px] truncate" title={item.responsavel ?? undefined}>
        {item.responsavel ?? <span className="text-ink-faint">—</span>}
      </TableCell>
      <TableCell className="max-w-[110px] truncate" title={item.assunto ?? undefined}>
        {item.assunto ?? <span className="text-ink-faint">—</span>}
      </TableCell>
      <TableCell>
        {item.modulos.length > 0 ? (
          <span className="flex max-w-[105px] flex-col gap-(--space-4)">
            {item.modulos.map((modulo) => (
              <Badge
                key={modulo}
                variant="tag"
                className="block max-w-full truncate"
                title={modulo}
              >
                {modulo}
              </Badge>
            ))}
          </span>
        ) : (
          <span className="text-ink-faint">—</span>
        )}
      </TableCell>
      <TableCell>
        <Badge tone={tone}>{situacaoLabel[item.situacao]}</Badge>
      </TableCell>
      <TableCell>
        <Badge
          tone={
            item.legado === 'erro'
              ? 'danger'
              : item.legado === 'lancado' || item.legado === 'manual'
                ? 'success'
                : 'neutral'
          }
        >
          {legadoLabel[item.legado]}
        </Badge>
      </TableCell>
    </TableRow>
  )
}

function RealizadosTable({
  items,
  isAdmin,
  page,
  pageSize,
  onPage,
  onPageSize,
}: {
  items: Realizado[]
  isAdmin: boolean
  page: number
  pageSize: number
  onPage: (page: number) => void
  onPageSize: (size: number) => void
}) {
  const total = items.length
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const current = Math.min(page, totalPages)
  const shown = items.slice((current - 1) * pageSize, current * pageSize)
  const columns: { key: string; label: string }[] = [
    { key: 'protocolo', label: 'Protocolo' },
    { key: 'data', label: 'Data' },
    { key: 'contato', label: 'Contato' },
    { key: 'orgao', label: 'Órgão' },
    ...(isAdmin ? [{ key: 'setor', label: 'Setor' }] : []),
    { key: 'responsavel', label: 'Responsável' },
    { key: 'assunto', label: 'Assunto' },
    { key: 'modulos', label: 'Módulos' },
    { key: 'situacao', label: 'Situação' },
    { key: 'legado', label: 'Status no legado' },
  ]
  return (
    <Card className="min-h-0 flex-1 gap-0 overflow-hidden py-0">
      <Table containerClassName="min-h-0 flex-1 overflow-auto">
        <TableHeader className="sticky top-0 z-10 in-data-[contrast=high]:bg-background">
          <TableRow>
            {columns.map((column) => (
              <TableHead key={column.key}>
                <span className="inline-flex items-center gap-1.5">
                  {column.label}
                  <Funnel strokeWidth={1.7} className="size-3.5 text-ink-faint" aria-hidden />
                </span>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {shown.length === 0 ? (
            <TableRow>
              <TableCell colSpan={columns.length} className="py-10 text-center text-ink-faint">
                Nenhum chamado encontrado.
              </TableCell>
            </TableRow>
          ) : (
            shown.map((item) => <RealizadoRow key={item.id} item={item} isAdmin={isAdmin} />)
          )}
        </TableBody>
      </Table>
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
        <div className="flex flex-wrap items-center gap-4">
          <p className="caption text-ink-soft">
            Página <span className="mono-num">{current}</span> de{' '}
            <span className="mono-num">{totalPages}</span> ·{' '}
            <span className="mono-num">{total}</span> {total === 1 ? 'chamado' : 'chamados'}
          </p>
          <div className="flex items-center gap-1.5">
            <span className="caption text-ink-soft">Por página</span>
            <Select
              items={[10, 20, 50, 100].map((size) => ({
                value: String(size),
                label: String(size),
              }))}
              value={String(pageSize)}
              onValueChange={(value) => value && onPageSize(Number(value))}
            >
              <SelectTrigger
                size="sm"
                aria-label="Por página"
                className="w-[calc(68px*var(--text-scale))]"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[10, 20, 50, 100].map((size) => (
                  <SelectItem key={size} value={String(size)}>
                    {size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <nav aria-label="Paginação de Atendimentos" className="flex items-center gap-1">
          <Button
            variant="outline"
            size="sm"
            disabled={current <= 1}
            onClick={() => onPage(current - 1)}
          >
            <ChevronLeft strokeWidth={1.7} aria-hidden />
            Anterior
          </Button>
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
            <Button
              key={p}
              variant={p === current ? 'default' : 'ghost'}
              size="sm"
              aria-label={`Página ${p}`}
              aria-current={p === current ? 'page' : undefined}
              className="mono-num min-w-8"
              onClick={() => onPage(p)}
            >
              {p}
            </Button>
          ))}
          <Button
            variant="outline"
            size="sm"
            disabled={current >= totalPages}
            onClick={() => onPage(current + 1)}
          >
            Próxima
            <ChevronRight strokeWidth={1.7} aria-hidden />
          </Button>
        </nav>
      </div>
    </Card>
  )
}

// --- outras telas que usam o Topbar (molde, dados fictícios) ----------------

const contatosFake = [
  {
    nome: 'Maria Aparecida Oliveira de Souza',
    orgao: 'Prefeitura de Itupeva',
    setores: 'Tributos · IPTU',
  },
  {
    nome: 'João Pereira da Silva Santos',
    orgao: 'Prefeitura de Indaiatuba',
    setores: 'Suporte Sistemas · Acesso',
  },
  {
    nome: 'Ana Clara Menezes dos Santos',
    orgao: 'Itupeva Previdência',
    setores: 'Financeiro · Folha',
  },
  { nome: 'Carlos Eduardo Nogueira', orgao: 'Câmara de Valinhos', setores: 'Suporte Sistemas' },
  {
    nome: 'Regina da Conceição Albuquerque',
    orgao: 'Prefeitura de Itupeva',
    setores: 'Social · Cadastro Único',
  },
  { nome: 'Fernanda Lima Pereira', orgao: 'Prefeitura de Indaiatuba', setores: 'Tributos · ISS' },
]

function TelaContatos() {
  return (
    <>
      <Topbar
        title="Contatos"
        action={
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline">
              <Download strokeWidth={1.7} aria-hidden />
              Importar contatos
            </Button>
            <Button>
              <Plus strokeWidth={1.7} aria-hidden />
              Novo contato
            </Button>
          </div>
        }
      />
      <PageContent>
        <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2">
          <SearchBox
            value=""
            onChange={() => {}}
            label="Buscar contatos"
            placeholder="Nome, município, telefone ou CNPJ"
          />
          <Button variant="outline" className="ml-auto">
            <Funnel strokeWidth={1.7} aria-hidden />
            Filtros
          </Button>
        </div>
        <Card className="gap-0 overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Contato</TableHead>
                <TableHead>Órgão</TableHead>
                <TableHead>Setores e módulos</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {contatosFake.map((c) => (
                <TableRow key={c.nome}>
                  <TableCell>
                    <p className="body-strong">{c.nome}</p>
                    <p className="caption mono-num text-ink-faint">(19) 99123-0042</p>
                  </TableCell>
                  <TableCell>{c.orgao}</TableCell>
                  <TableCell>
                    <Badge variant="tag">{c.setores}</Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-1">
                      <Button size="sm" variant="outline">
                        Conversar
                      </Button>
                      <Button size="sm" variant="ghost">
                        Editar
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="caption border-t border-line-soft px-4 py-3 text-ink-faint">
            Mostrando 1–6 de 128 contatos · 10 por página
          </p>
        </Card>
      </PageContent>
    </>
  )
}

function TelaChamados() {
  return (
    <>
      <Topbar
        title="Chamados"
        action={
          <Select items={[{ value: 'all', label: 'Todos os setores' }]} value="all">
            <SelectTrigger aria-label="Setor" className="w-[240px]">
              <span className="text-muted-foreground">Setor:</span>
              <SelectValue className="truncate" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os setores</SelectItem>
            </SelectContent>
          </Select>
        }
      />
      <div className="flex min-h-0 w-full flex-1 flex-col gap-4 overflow-hidden px-4 pb-4 md:px-[30px] md:pb-[30px]">
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] gap-4 xl:grid-cols-[260px_minmax(0,1fr)_320px]">
          <Card className="min-h-0 gap-0 overflow-hidden py-0">
            <div className="flex items-center justify-between border-b border-line-soft px-4 py-3">
              <h2 className="title-panel">Meus chamados (2)</h2>
              <Button size="icon" variant="ghost" aria-label="Novo chamado">
                <Plus strokeWidth={1.7} aria-hidden />
              </Button>
            </div>
            <ul className="flex flex-col divide-y divide-line-soft">
              {[
                ['Maria Aparecida Oliveira', '2026-000612 · Tributos', 'há 8 min'],
                ['João Pereira da Silva', '2026-000611 · Suporte Sistemas', 'há 21 min'],
              ].map(([nome, linha, tempo]) => (
                <li
                  key={nome}
                  className="flex flex-col gap-1 border-l-3 border-transparent px-4 py-2.5"
                >
                  <p className="body-strong truncate">{nome}</p>
                  <p className="caption truncate text-ink-faint">{linha}</p>
                  <p className="caption text-ink-soft">{tempo}</p>
                </li>
              ))}
            </ul>
          </Card>
          <Card className="min-h-0 items-center justify-center gap-2 py-0">
            <Empty>
              <EmptyMedia>
                <MessagesSquare strokeWidth={1.7} aria-hidden />
              </EmptyMedia>
              <EmptyDescription>Escolha um chamado para ver a conversa.</EmptyDescription>
            </Empty>
          </Card>
          <Card className="min-h-0 gap-0 overflow-hidden py-0">
            <div className="border-b border-line-soft px-4 py-3">
              <h2 className="title-panel">Fila (3)</h2>
            </div>
            <div className="flex flex-col gap-3 px-4 py-3">
              {[
                ['Ana Clara Menezes', 'Tributos · aguarda há 12 min'],
                ['Carlos Eduardo Nogueira', 'Suporte Sistemas · aguarda há 19 min'],
                ['Regina da Conceição', 'Social · aguarda há 34 min'],
              ].map(([nome, linha]) => (
                <div key={nome}>
                  <p className="body-strong truncate">{nome}</p>
                  <p className="caption text-ink-faint">{linha}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </>
  )
}

function TelaChamado() {
  return (
    <>
      <Topbar
        back={{ to: '/chamados', label: 'Voltar' }}
        wrapTitle
        title="João Pereira da Silva Santos"
        avatar={
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-soft body-strong text-accent-strong">
            JP
          </span>
        }
        subtitle={
          <p className="caption flex flex-wrap items-center gap-x-2 text-ink-soft">
            <span className="mono-num inline-flex items-center gap-1">
              <Phone strokeWidth={1.7} className="size-3.5" aria-hidden />
              (19) 98123-0042
            </span>
            <span aria-hidden>·</span>
            <span>Tributos</span>
            <span aria-hidden>·</span>
            <span className="mono-num">2026-000611</span>
          </p>
        }
        action={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button variant="outline">Transferir</Button>
            <Button>Encerrar chamado</Button>
          </div>
        }
      />
      <div className="grid min-h-0 w-full flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,3fr)_minmax(0,2fr)] gap-4 overflow-hidden px-4 pb-4 md:px-[30px] md:pb-[30px] lg:grid-cols-[minmax(0,1fr)_380px] lg:grid-rows-[minmax(0,1fr)]">
        <Card className="min-h-0 gap-0 overflow-hidden py-0">
          <div className="flex flex-col gap-3 p-4">
            <div className="max-w-[70%] self-start rounded-(--radius-12) bg-muted px-3 py-2">
              <p className="body">Preciso da segunda via do boleto do IPTU deste ano.</p>
              <p className="caption mono-num mt-1 text-right text-ink-faint">14:32</p>
            </div>
            <div className="max-w-[70%] self-end rounded-(--radius-12) bg-accent-soft px-3 py-2 text-accent-strong">
              <p className="body">Claro! Vou verificar o cadastro e já envio.</p>
              <p className="caption mono-num mt-1 text-right text-ink-soft">14:34</p>
            </div>
          </div>
        </Card>
        <Card className="min-h-0 gap-3 overflow-hidden py-4">
          <div className="px-5">
            <h2 className="title-panel">Atendimento</h2>
          </div>
          <div className="flex flex-col gap-2 px-5">
            <p className="caption text-ink-faint">Setor</p>
            <p className="body">Tributos</p>
            <p className="caption mt-2 text-ink-faint">Responsável</p>
            <p className="body">Marcos Vinícius</p>
            <p className="caption mt-2 text-ink-faint">Aberto em</p>
            <p className="mono-num caption">16/12/2026 14:30</p>
          </div>
        </Card>
      </div>
    </>
  )
}

// --- página -----------------------------------------------------------------

function TelaAtendimentos() {
  const [aba, setAba] = useState<Aba>(abaInicial)
  const [setorLive, setSetorLive] = useState<string>(() => {
    const asked = params.get('setor')
    if (asked && (setores as readonly string[]).includes(asked)) return asked
    return readSavedSector()
  })
  const [paginas, setPaginas] = useState<Record<Aba, number>>({
    fila: 1,
    atendimento: 1,
    pendentes: 1,
  })
  const [busca, setBusca] = useState('')
  const [pagina, setPagina] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [tags, setTags] = useState<Tag[]>(() =>
    params.get('filtros') === '1'
      ? [
          { key: 'setor', label: 'Setor', value: 'Tributos' },
          { key: 'situacao', label: 'Situação', value: 'Encerrado' },
        ]
      : [],
  )
  const [registering, setRegistering] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [erroLive, setErroLive] = useState(params.get('erro') === '1')

  const isAdmin = perfil === 'admin'
  const setorAtivo = isAdmin ? setorLive : 'Suporte Sistemas'
  const showSector = isAdmin && setorAtivo === 'todos'

  function trocarAba(next: string) {
    setAba(next as Aba)
    if (params.get('erro') === '1') setErroLive(false)
  }

  function escolherSetor(value: string | null) {
    if (!value) return
    setSetorLive(value)
    saveSector(value)
    setPaginas({ fila: 1, atendimento: 1, pendentes: 1 })
  }

  const atendeFiltroSetor = (t: LiveTicket) =>
    !isAdmin || setorAtivo === 'todos' || t.setor === setorAtivo

  const emAtendimentoFiltrado = useMemo(
    () => emAtendimento.filter(atendeFiltroSetor),
    [setorAtivo, isAdmin],
  )
  const pendentesFiltrados = useMemo(
    () =>
      pendentesTodos
        .filter(atendeFiltroSetor)
        .sort((a, b) => (b.pendingMin ?? 0) - (a.pendingMin ?? 0)),
    [setorAtivo, isAdmin],
  )
  const apiPendentes = pendentesFiltrados.slice(0, 10)

  const filtrados = useMemo(() => {
    let list = realizados
    for (const tag of tags) {
      if (tag.key === 'setor') list = list.filter((item) => item.setor === tag.value)
      if (tag.key === 'situacao')
        list = list.filter((item) => situacaoLabel[item.situacao] === tag.value)
    }
    const term = busca.trim().toLowerCase()
    if (term) {
      list = list.filter((item) =>
        [item.protocolo, item.contato, item.telefone, item.orgao, item.assunto ?? '']
          .join(' ')
          .toLowerCase()
          .includes(term),
      )
    }
    return list
  }, [busca, tags, isAdmin])

  const pagAtual = paginas[aba]
  const setPaginaAba = (next: number) => setPaginas((atual) => ({ ...atual, [aba]: next }))

  const liveBody = (
    <div className="flex min-h-0 flex-col gap-2">
      <div className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1">
        <h2 className="title-panel">Ao vivo</h2>
        <Button
          variant="ghost"
          size="icon"
          aria-expanded={!collapsed}
          aria-label={`${collapsed ? 'Abrir' : 'Recolher'} Ao vivo`}
          onClick={() => setCollapsed((value) => !value)}
        >
          <ChevronRight
            strokeWidth={1.7}
            aria-hidden
            className={cn('transition-transform', !collapsed && 'rotate-90')}
          />
        </Button>
        {collapsed && (
          <p className="caption flex flex-wrap items-center gap-x-2 text-ink-soft">
            <span>
              Fila <Count value={0} />
            </span>
            <span>
              Em atendimento <Count value={emAtendimentoFiltrado.length} />
            </span>
            <span>
              Pendentes <Count value={pendentesFiltrados.length} />
            </span>
          </p>
        )}
        {isAdmin && !collapsed && (
          <div className="ml-auto flex items-center gap-2">
            <label htmlFor="setor-ao-vivo" className="caption text-ink-soft">
              Setor do Ao vivo
            </label>
            <Select
              items={[
                { value: 'todos', label: 'Todos os setores' },
                ...setores.map((s) => ({ value: s, label: s })),
              ]}
              value={setorAtivo}
              onValueChange={escolherSetor}
            >
              <SelectTrigger
                id="setor-ao-vivo"
                size="sm"
                aria-label="Setor do ao vivo"
                className="w-[calc(190px*var(--text-scale))]"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos os setores</SelectItem>
                {setores.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>
      {!collapsed && (
        <Tabs value={aba} onValueChange={trocarAba}>
          <TabsList aria-label="Listas ao vivo" className="shrink-0">
            <TabsTrigger value="fila">
              Fila <Count value={0} />
            </TabsTrigger>
            <TabsTrigger value="atendimento">
              Em atendimento <Count value={emAtendimentoFiltrado.length} />
            </TabsTrigger>
            <TabsTrigger value="pendentes">
              Pendentes <Count value={pendentesFiltrados.length} />
            </TabsTrigger>
          </TabsList>
          {erroLive && (
            <div className="flex items-center gap-2 rounded-(--radius-8) bg-warning-soft px-3 py-2 caption text-warning-ink">
              <CircleAlert strokeWidth={1.7} className="size-4" aria-hidden />
              Não foi possível atualizar as listas ao vivo. Tentando de novo…
            </div>
          )}
          <TabsContent value="fila">
            <Card className="gap-0 overflow-hidden py-0">
              <LiveBody
                aba="fila"
                showSector={showSector}
                tickets={[]}
                page={1}
                onPage={setPaginaAba}
                reason={erroLive ? 'erro' : undefined}
              />
            </Card>
          </TabsContent>
          <TabsContent value="atendimento">
            <Card className="gap-0 overflow-hidden py-0">
              <LiveBody
                aba="atendimento"
                showSector={showSector}
                tickets={erroLive ? [] : emAtendimentoFiltrado}
                page={pagAtual}
                onPage={setPaginaAba}
                reason={erroLive ? 'erro' : undefined}
              />
            </Card>
          </TabsContent>
          <TabsContent value="pendentes">
            <Card className="gap-0 overflow-hidden py-0">
              <LiveBody
                aba="pendentes"
                showSector={showSector}
                tickets={erroLive ? [] : apiPendentes}
                page={pagAtual}
                onPage={setPaginaAba}
                reason={erroLive ? 'erro' : undefined}
              />
            </Card>
          </TabsContent>
        </Tabs>
      )}
      <div
        className="flex h-[calc(1.5rem*var(--text-scale))] shrink-0 items-center"
        aria-hidden={aba !== 'pendentes'}
      >
        {aba === 'pendentes' && !collapsed && (
          <p className="caption inline-flex items-center gap-1 px-1 text-accent-strong underline-offset-2 hover:underline">
            Ver todos os pendentes em Chamados
            <ArrowRight strokeWidth={1.7} className="size-3.5" aria-hidden />
          </p>
        )}
      </div>
    </div>
  )

  const contentPadding =
    'mx-auto flex min-h-0 w-full max-w-(--content-max) flex-1 flex-col gap-4 overflow-hidden px-4 pb-4 md:px-[30px] md:pb-[30px]'

  return (
    <>
      <Topbar title="Atendimentos" />
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className={contentPadding}>
          {liveBody}
          <FilterBar
            query={busca}
            onQuery={(value) => {
              setBusca(value)
              setPagina(1)
            }}
            tags={tags}
            onRemoveTag={(key) => setTags((atual) => atual.filter((tag) => tag.key !== key))}
            onClearAll={() => setTags([])}
            onRegister={() => setRegistering(true)}
          />
          <RealizadosTable
            items={filtrados}
            isAdmin={isAdmin}
            page={pagina}
            pageSize={pageSize}
            onPage={setPagina}
            onPageSize={(size) => {
              setPageSize(size)
              setPagina(1)
            }}
          />
        </div>
      </div>
      <Dialog open={registering} onOpenChange={setRegistering}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Registrar atendimento avulso</DialogTitle>
          </DialogHeader>
          <div className="px-5 py-4">
            <DialogDescription>
              Aqui abre a mesma janela de Registrar atendimento avulso de hoje, sem mudança.
            </DialogDescription>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRegistering(false)}>
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

export default function Prototype923() {
  return (
    <Shell ativo={tela === 'chamado' ? 'Chamados' : tela[0].toUpperCase() + tela.slice(1)}>
      {tela === 'contatos' && <TelaContatos />}
      {tela === 'chamados' && <TelaChamados />}
      {tela === 'chamado' && <TelaChamado />}
      {tela === 'atendimentos' && <TelaAtendimentos />}
    </Shell>
  )
}
