// PROTÓTIPO #927 — descartável, não vai para a main.
// Uma versão (proposta) do card novo do Histórico (só encerrados resolvidos, com o botão
// Visualizar) e da janela Visualizar só de leitura, reaproveitando o conteúdo da ficha só de
// leitura de Atendimentos (conversa + Detalhes do encerramento + lançamento no legado +
// correções). A mesma janela serve para chamado em andamento (só conversa + rodapé).
//   ?prototype=927&cena=chamados|busca|vazio|janela|avulso|andamento|ficha|ficha-historico
//   &tema=claro|escuro&captura=1
// Dados fictícios (o repositório é público).
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Clock,
  Eye,
  History,
  Inbox,
  Lock,
  MessagesSquare,
  Phone,
  Plus,
  SearchX,
  Send,
  UserCheck,
} from 'lucide-react'
import { type CSSProperties, type ReactNode, useEffect, useMemo, useState } from 'react'
import symbol from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo.svg'
import symbolDark from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo-escuro.svg'
import { MatchLine } from '@/components/SearchMatch'
import { SearchBox } from '@/components/SearchBox'
import { PhoneTag } from '@/components/TicketChannel'
import { Topbar } from '@/components/Topbar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Empty, EmptyDescription, EmptyMedia } from '@/components/ui/empty'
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { HistoryMatch } from '@/lib/conversation'
import { formatDateTime, formatTime, normalizeSearch } from '@/lib/format'
import { cn } from '@/lib/utils'

// --- parâmetros -------------------------------------------------------------

const cenas = [
  ['chamados', 'Chamados · Histórico'],
  ['busca', 'Chamados · busca'],
  ['vazio', 'Chamados · sem histórico'],
  ['janela', 'Janela · encerrado'],
  ['avulso', 'Janela · avulso'],
  ['andamento', 'Janela · em andamento'],
  ['ficha', 'Ficha · Histórico'],
  ['ficha-historico', 'Ficha · Histórico completo'],
] as const
type Cena = (typeof cenas)[number][0]

const params = new URLSearchParams(window.location.search)
const tema = params.get('tema') === 'escuro' ? 'escuro' : 'claro'
const cenaPedida = params.get('cena')
const cenaInicial: Cena = cenas.some(([id]) => id === cenaPedida)
  ? (cenaPedida as Cena)
  : 'chamados'
const captura = params.get('captura') === '1'

if (typeof document !== 'undefined') {
  document.documentElement.dataset.theme = tema === 'escuro' ? 'dark' : 'light'
  document.title = 'Protótipo #927 — Histórico e Visualizar'
}

// --- dados fictícios --------------------------------------------------------

const contato = {
  nome: 'Maria Aparecida Oliveira de Souza',
  telefone: '(11) 99999-0001',
  orgao: 'Prefeitura de Itupeva',
  municipio: 'Itupeva',
}

type Bubble = { id: number; side: 'in' | 'out'; at: string; body: string }
type Log = { id: number; at: string; text: string; kind: 'assume' | 'close' }
type Correcao = {
  id: number
  ator: string
  at: string
  motivo: string
  mudancas: { campo: string; de: string; para: string }[]
}
type Legacy =
  | { status: 'launched'; number: string; at: string }
  | { status: 'manual'; number: string; by: string; at: string }

type ResolvedItem = {
  id: number
  protocol: string
  sectorName: string
  subject: string
  resolution: string
  assigneeName: string | null
  arrivedAt: string
  closedAt: string
  channel: 'whatsapp' | 'phone'
  contactName?: string
  modules?: string[]
  messages?: Bubble[]
  logs?: Log[]
  startedAt?: string
  endedAt?: string
  legacy?: Legacy
  corrections?: Correcao[]
}

const mensagens512: Bubble[] = [
  {
    id: 1,
    side: 'in',
    at: '2026-12-16T14:31:00-03:00',
    body: 'Bom dia, não consigo gerar a guia do IPTU pelo portal. Aparece um erro ao escolher a inscrição.',
  },
  {
    id: 2,
    side: 'out',
    at: '2026-12-16T14:36:00-03:00',
    body: 'Bom dia, Maria. Vou conferir o cadastro do imóvel e já retorno.',
  },
  {
    id: 3,
    side: 'in',
    at: '2026-12-16T14:41:00-03:00',
    body: 'Obrigada. A inscrição é 01.234.005.',
  },
  {
    id: 4,
    side: 'out',
    at: '2026-12-16T15:32:00-03:00',
    body: 'Corrigimos o código de uso no cadastro. Pode tentar gerar a guia novamente.',
  },
  { id: 5, side: 'in', at: '2026-12-16T15:40:00-03:00', body: 'Deu certo agora, obrigada!' },
]

const logs512: Log[] = [
  {
    id: 1,
    at: '2026-12-16T14:33:00-03:00',
    text: 'Chamado assumido por Marcos Vinícius',
    kind: 'assume',
  },
  {
    id: 2,
    at: '2026-12-16T15:42:00-03:00',
    text: 'Chamado encerrado por Marcos Vinícius',
    kind: 'close',
  },
]

const correcao512: Correcao = {
  id: 1,
  ator: 'Marcos Vinícius',
  at: '2026-12-16T15:50:00-03:00',
  motivo: 'Complemento da resolução depois do retorno do contribuinte.',
  mudancas: [
    {
      campo: 'Resolução',
      de: 'Corrigimos o código de uso no cadastro.',
      para: 'O cadastro do imóvel estava sem o código de uso. Corrigimos o código no cadastro imobiliário e orientamos a emissão da guia pelo portal.',
    },
  ],
}

const contatoResolvidos: ResolvedItem[] = [
  {
    id: 512,
    protocol: '2026-000512',
    sectorName: 'Suporte Sistemas',
    subject: 'Erro ao gerar a guia no portal do cidadão',
    resolution:
      'O cadastro do imóvel estava sem o código de uso. Corrigimos o código no cadastro imobiliário e orientamos a emissão da guia pelo portal. Confirmado o pagamento da segunda via.',
    assigneeName: 'Marcos Vinícius',
    arrivedAt: '2026-12-16T14:30:00-03:00',
    closedAt: '2026-12-16T15:42:00-03:00',
    channel: 'whatsapp',
    modules: ['Tributário', 'Cadastro imobiliário'],
    messages: mensagens512,
    logs: logs512,
    startedAt: '2026-12-16T14:40:00-03:00',
    endedAt: '2026-12-16T15:35:00-03:00',
    legacy: { status: 'launched', number: '482913', at: '2026-12-16T15:43:00-03:00' },
    corrections: [correcao512],
  },
  {
    id: 498,
    protocol: '2026-000498',
    sectorName: 'Tributos',
    subject: 'Segunda via do IPTU 2026',
    resolution:
      'Emitimos a segunda via com vencimento para 20/12/2026 e enviamos o boleto em PDF pelo WhatsApp.',
    assigneeName: 'Juliana Prado',
    arrivedAt: '2026-12-12T09:40:00-03:00',
    closedAt: '2026-12-12T10:18:00-03:00',
    channel: 'whatsapp',
    modules: ['Tributário', 'Arrecadação'],
    startedAt: '2026-12-12T09:48:00-03:00',
    endedAt: '2026-12-12T10:12:00-03:00',
    legacy: { status: 'launched', number: '482760', at: '2026-12-12T10:19:00-03:00' },
  },
  {
    id: 481,
    protocol: '2026-000481',
    sectorName: 'Suporte Sistemas',
    subject: 'Acesso ao portal do servidor',
    resolution:
      'Atendimento por telefone: redefinimos a senha provisória do portal e confirmamos o acesso pela linha 0800.',
    assigneeName: 'Ana Paula Souza',
    arrivedAt: '2026-12-09T15:52:00-03:00',
    closedAt: '2026-12-09T16:05:00-03:00',
    channel: 'phone',
    modules: ['Portal do servidor'],
    startedAt: '2026-12-09T15:56:00-03:00',
    endedAt: '2026-12-09T16:02:00-03:00',
    legacy: {
      status: 'manual',
      number: '482601',
      by: 'Ana Paula Souza',
      at: '2026-12-09T16:06:00-03:00',
    },
  },
  {
    id: 465,
    protocol: '2026-000465',
    sectorName: 'Tributos',
    subject: 'Cadastro de imóvel novo',
    resolution:
      'Incluímos a inscrição imobiliária no cadastro municipal e vinculamos o contribuinte responsável.',
    assigneeName: 'Marcos Vinícius',
    arrivedAt: '2026-12-05T10:30:00-03:00',
    closedAt: '2026-12-05T11:22:00-03:00',
    channel: 'whatsapp',
    modules: ['Cadastro imobiliário'],
    startedAt: '2026-12-05T10:40:00-03:00',
    endedAt: '2026-12-05T11:15:00-03:00',
    legacy: { status: 'launched', number: '482540', at: '2026-12-05T11:23:00-03:00' },
  },
  {
    id: 452,
    protocol: '2026-000452',
    sectorName: 'Social',
    subject: 'Atualização de cadastro familiar',
    resolution:
      'Atualizamos o cadastro familiar com a inclusão de um dependente e a correção do endereço.',
    assigneeName: 'Ana Paula Souza',
    arrivedAt: '2026-12-02T13:20:00-03:00',
    closedAt: '2026-12-02T14:10:00-03:00',
    channel: 'whatsapp',
    modules: ['Social'],
    startedAt: '2026-12-02T13:30:00-03:00',
    endedAt: '2026-12-02T14:02:00-03:00',
    legacy: { status: 'launched', number: '482450', at: '2026-12-02T14:11:00-03:00' },
  },
  {
    id: 441,
    protocol: '2026-000441',
    sectorName: 'Financeiro',
    subject: 'Dúvida sobre desconto da folha',
    resolution: 'Conferimos o desconto de consignado e corrigimos o valor na folha de dezembro.',
    assigneeName: 'Fernanda Lima',
    arrivedAt: '2026-11-28T08:50:00-03:00',
    closedAt: '2026-11-28T09:15:00-03:00',
    channel: 'whatsapp',
    modules: ['Folha de pagamento'],
    startedAt: '2026-11-28T08:55:00-03:00',
    endedAt: '2026-11-28T09:10:00-03:00',
    legacy: { status: 'launched', number: '482380', at: '2026-11-28T09:16:00-03:00' },
  },
  {
    id: 430,
    protocol: '2026-000430',
    sectorName: 'Suporte Sistemas',
    subject: 'Erro no envio de anexo',
    resolution:
      'O documento estava acima do limite de tamanho. Orientamos a compactar o arquivo e o envio concluiu.',
    assigneeName: 'Juliana Prado',
    arrivedAt: '2026-11-25T16:20:00-03:00',
    closedAt: '2026-11-25T17:05:00-03:00',
    channel: 'whatsapp',
    modules: ['GED'],
    startedAt: '2026-11-25T16:30:00-03:00',
    endedAt: '2026-11-25T16:58:00-03:00',
    legacy: { status: 'launched', number: '482301', at: '2026-11-25T17:06:00-03:00' },
  },
  {
    id: 418,
    protocol: '2026-000418',
    sectorName: 'Tributos',
    subject: 'Certidão negativa de débitos',
    resolution: 'Emitimos a certidão negativa de débitos do imóvel e enviamos o arquivo assinado.',
    assigneeName: 'Marcos Vinícius',
    arrivedAt: '2026-11-21T09:10:00-03:00',
    closedAt: '2026-11-21T09:55:00-03:00',
    channel: 'whatsapp',
    modules: ['Tributário', 'Certidões'],
    startedAt: '2026-11-21T09:18:00-03:00',
    endedAt: '2026-11-21T09:48:00-03:00',
    legacy: { status: 'launched', number: '482210', at: '2026-11-21T09:56:00-03:00' },
  },
]

const orgaoResolvidos: ResolvedItem[] = [
  {
    id: 509,
    protocol: '2026-000509',
    sectorName: 'Tributos',
    subject: 'Retificação de lançamento',
    resolution:
      'Retificamos o lançamento do IPTU de 2026 e reenviamos o carnê atualizado ao contribuinte.',
    assigneeName: 'Marcos Vinícius',
    arrivedAt: '2026-12-15T10:25:00-03:00',
    closedAt: '2026-12-15T11:08:00-03:00',
    channel: 'whatsapp',
    contactName: 'João Pereira da Silva Santos',
    modules: ['Tributário'],
    legacy: { status: 'launched', number: '482880', at: '2026-12-15T11:09:00-03:00' },
  },
  {
    id: 495,
    protocol: '2026-000495',
    sectorName: 'Suporte Sistemas',
    subject: 'Portal do cidadão fora do ar',
    resolution: 'O serviço voltou às 10h40. Orientamos aguardar alguns minutos e tentar de novo.',
    assigneeName: 'Juliana Prado',
    arrivedAt: '2026-12-11T10:02:00-03:00',
    closedAt: '2026-12-11T10:48:00-03:00',
    channel: 'phone',
    contactName: 'Regina da Conceição Albuquerque',
    modules: ['Portal do cidadão'],
    legacy: { status: 'launched', number: '482720', at: '2026-12-11T10:49:00-03:00' },
  },
  {
    id: 470,
    protocol: '2026-000470',
    sectorName: 'Financeiro',
    subject: 'Reemissão de DAM do mês anterior',
    resolution: 'Reemitimos a DAM com o vencimento atualizado e enviamos o boleto em PDF.',
    assigneeName: 'Fernanda Lima',
    arrivedAt: '2026-12-06T14:05:00-03:00',
    closedAt: '2026-12-06T14:40:00-03:00',
    channel: 'whatsapp',
    contactName: 'Paulo Henrique Martins',
    modules: ['Arrecadação'],
    legacy: { status: 'launched', number: '482570', at: '2026-12-06T14:41:00-03:00' },
  },
  {
    id: 455,
    protocol: '2026-000455',
    sectorName: 'Tributos',
    subject: 'Parcelamento de débito atrasado',
    resolution:
      'Simulamos o parcelamento em até 12 vezes e orientamos a adesão pelo portal do contribuinte.',
    assigneeName: 'Larissa Mendes',
    arrivedAt: '2026-12-03T09:12:00-03:00',
    closedAt: '2026-12-03T10:04:00-03:00',
    channel: 'whatsapp',
    contactName: 'Daniel Oliveira Costa',
    modules: ['Dívida Ativa'],
    legacy: { status: 'launched', number: '482470', at: '2026-12-03T10:05:00-03:00' },
  },
  {
    id: 428,
    protocol: '2026-000428',
    sectorName: 'Social',
    subject: 'Campo do prontuário não abre',
    resolution:
      'O navegador estava desatualizado. Orientamos atualizar e o prontuário voltou a abrir.',
    assigneeName: 'Ana Paula Souza',
    arrivedAt: '2026-11-24T15:30:00-03:00',
    closedAt: '2026-11-24T16:10:00-03:00',
    channel: 'whatsapp',
    contactName: 'Carlos Eduardo Nogueira',
    modules: ['Social', 'GED'],
    legacy: { status: 'launched', number: '482290', at: '2026-11-24T16:11:00-03:00' },
  },
]

function plusMinutes(iso: string, minutes: number) {
  return new Date(Date.parse(iso) + minutes * 60_000).toISOString()
}

function defaultMessages(item: ResolvedItem): Bubble[] {
  if (item.channel === 'phone') return []
  return [
    {
      id: 1,
      side: 'in',
      at: plusMinutes(item.arrivedAt, 1),
      body: `Olá, preciso de ajuda com: ${item.subject}.`,
    },
    {
      id: 2,
      side: 'out',
      at: plusMinutes(item.arrivedAt, 6),
      body: 'Recebemos sua mensagem. Vou verificar e já retorno.',
    },
    { id: 3, side: 'out', at: plusMinutes(item.arrivedAt, 35), body: item.resolution },
  ]
}

type ViewTicket = {
  id: number
  protocol: string
  contactName: string
  phone: string
  sectorName: string
  organizationName: string
  municipalityName: string
  channel: 'whatsapp' | 'phone'
  status: 'in_progress' | 'closed'
  assigneeName: string | null
  arrivedAt: string
  assignedAt?: string
  closedAt?: string
  startedAt?: string
  endedAt?: string
  subject?: string
  resolution?: string
  modules?: string[]
  legacy?: Legacy
  corrections?: Correcao[]
  messages: Bubble[]
  logs: Log[]
}

function toView(item: ResolvedItem): ViewTicket {
  return {
    id: item.id,
    protocol: item.protocol,
    contactName: item.contactName ?? contato.nome,
    phone: contato.telefone,
    sectorName: item.sectorName,
    organizationName: contato.orgao,
    municipalityName: contato.municipio,
    channel: item.channel,
    status: 'closed',
    assigneeName: item.assigneeName,
    arrivedAt: item.arrivedAt,
    assignedAt: plusMinutes(item.arrivedAt, 3),
    closedAt: item.closedAt,
    startedAt: item.startedAt,
    endedAt: item.endedAt,
    subject: item.subject,
    resolution: item.resolution,
    modules: item.modules ?? ['Atendimento'],
    legacy: item.legacy ?? {
      status: 'launched',
      number: String(482800 - (item.id % 100)),
      at: plusMinutes(item.closedAt, 1),
    },
    corrections: item.corrections,
    messages: item.messages ?? defaultMessages(item),
    logs: item.logs ?? [],
  }
}

const emAndamento: ViewTicket = {
  id: 612,
  protocol: '2026-000612',
  contactName: contato.nome,
  phone: contato.telefone,
  sectorName: 'Suporte Sistemas',
  organizationName: contato.orgao,
  municipalityName: contato.municipio,
  channel: 'whatsapp',
  status: 'in_progress',
  assigneeName: 'Juliana Prado',
  arrivedAt: '2026-12-16T18:55:00-03:00',
  assignedAt: '2026-12-16T19:00:00-03:00',
  messages: [
    {
      id: 1,
      side: 'in',
      at: '2026-12-16T18:55:00-03:00',
      body: 'Boa tarde, o boleto do IPTU ainda não chegou no meu WhatsApp.',
    },
    {
      id: 2,
      side: 'out',
      at: '2026-12-16T19:02:00-03:00',
      body: 'Boa tarde, Maria. Vou reenviar o boleto agora.',
    },
    { id: 3, side: 'in', at: '2026-12-16T19:04:00-03:00', body: 'Obrigada!' },
  ],
  logs: [
    {
      id: 1,
      at: '2026-12-16T19:00:00-03:00',
      text: 'Chamado assumido por Juliana Prado',
      kind: 'assume',
    },
  ],
}

// --- peças do card do histórico ---------------------------------------------

function matchOf(item: ResolvedItem, term: string): HistoryMatch | null {
  const wanted = normalizeSearch(term.trim())
  if (!wanted) return null
  const has = (text: string | undefined) => !!text && normalizeSearch(text).includes(wanted)
  if (has(item.subject)) return { field: 'subject', excerpt: item.subject }
  if (has(item.resolution)) return { field: 'resolution', excerpt: item.resolution }
  const message = (item.messages ?? defaultMessages(item)).find((m) => has(m.body))
  if (message) return { field: 'message', excerpt: message.body }
  return null
}

function HistoryCard({
  item,
  active,
  onView,
}: {
  item: ResolvedItem
  active: string
  onView: (ticket: ViewTicket) => void
}) {
  const match = active ? matchOf(item, active) : null
  return (
    <li className="flex flex-col gap-1.5 py-3">
      <div className="flex items-center gap-2">
        <span className="mono-num body-strong text-ink">{item.protocol}</span>
        <Badge tone="neutral">Encerrado</Badge>
        <span className="min-w-0 flex-1" />
        <Tooltip>
          <TooltipTrigger delay={0} render={<span className="inline-flex shrink-0" />}>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Visualizar chamado ${item.protocol}`}
              onClick={() => onView(toView(item))}
            >
              <Eye strokeWidth={1.7} aria-hidden />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top" sideOffset={4}>
            Visualizar chamado
          </TooltipContent>
        </Tooltip>
      </div>
      <p className="caption flex flex-wrap items-center gap-1.5 text-ink-soft">
        <span>{item.sectorName}</span>
        {item.channel === 'phone' && <PhoneTag />}
      </p>
      <p className="body-strong line-clamp-2">{item.subject}</p>
      <p className="body-sm line-clamp-2 text-ink-soft">{item.resolution}</p>
      {match && <MatchLine match={match} term={active} />}
      <p className="caption text-right text-ink-faint">
        {item.assigneeName ?? 'Sem responsável'} ·{' '}
        <span className="mono-num">{formatDateTime(item.closedAt)}</span>
      </p>
    </li>
  )
}

function HistoricoContato({
  termInicial = '',
  vazio = false,
  excludeId,
  onView,
}: {
  termInicial?: string
  vazio?: boolean
  excludeId?: number
  onView: (ticket: ViewTicket) => void
}) {
  const [term, setTerm] = useState(termInicial)
  const [search, setSearch] = useState(termInicial.trim().length >= 2 ? termInicial.trim() : '')
  const [visible, setVisible] = useState({ search: '', count: 5 })
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(term.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [term])
  const active = search.length >= 2 ? search : ''
  const base = useMemo(
    () => (vazio ? [] : contatoResolvidos.filter((item) => item.id !== excludeId)),
    [vazio, excludeId],
  )
  const entries = useMemo(
    () => (active ? base.filter((item) => matchOf(item, active)) : base),
    [base, active],
  )
  const shownCount = visible.search === active ? visible.count : 5
  const shown = entries.slice(0, shownCount)
  const clear = () => {
    setTerm('')
    setSearch('')
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <SearchBox
        value={term}
        onChange={setTerm}
        onClear={clear}
        label="Buscar no histórico do contato"
        placeholder="Buscar no histórico"
        className="max-w-none"
      />
      <p
        className={cn('caption -mt-1 text-ink-soft', active && entries.length > 0 ? '' : 'sr-only')}
        aria-live="polite"
      >
        {active && entries.length > 0 && (
          <>
            {entries.length === 1 ? '1 chamado' : `${entries.length} chamados`} com{' '}
            <strong className="font-medium text-ink">“{active}”</strong>
          </>
        )}
      </p>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {active && entries.length === 0 ? (
          <Empty>
            <EmptyMedia>
              <SearchX strokeWidth={1.7} aria-hidden />
            </EmptyMedia>
            <EmptyDescription>
              <span className="body-strong block text-ink">Nenhum chamado com “{active}”</span>A
              busca olha as mensagens, as transcrições dos áudios, as legendas, o assunto e a
              resolução deste contato.
            </EmptyDescription>
            <Button variant="outline" size="sm" onClick={clear}>
              Limpar busca
            </Button>
          </Empty>
        ) : !active && base.length === 0 ? (
          <Empty>
            <EmptyMedia>
              <History strokeWidth={1.7} aria-hidden />
            </EmptyMedia>
            <EmptyDescription>
              Primeiro chamado deste contato. O histórico começa aqui.
            </EmptyDescription>
          </Empty>
        ) : (
          <>
            <ul
              aria-label="Chamados do contato"
              className="flex flex-col divide-y divide-line-soft"
            >
              {shown.map((item) => (
                <HistoryCard key={item.id} item={item} active={active} onView={onView} />
              ))}
            </ul>
            {shownCount < entries.length && (
              <div className="flex justify-center pt-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setVisible({ search: active, count: shownCount + 5 })}
                >
                  Carregar mais
                  <ChevronDown strokeWidth={1.7} aria-hidden />
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

// --- janela Visualizar ------------------------------------------------------

type TimelineItem =
  | { kind: 'msg'; at: number; order: number; msg: Bubble }
  | { kind: 'log'; at: number; order: number; log: Log }

function Conversa({ ticket }: { ticket: ViewTicket }) {
  const items = useMemo<TimelineItem[]>(() => {
    const list: TimelineItem[] = [
      ...ticket.messages.map((msg) => ({
        kind: 'msg' as const,
        at: Date.parse(msg.at),
        order: 1,
        msg,
      })),
      ...ticket.logs.map((log) => ({
        kind: 'log' as const,
        at: Date.parse(log.at),
        order: 0,
        log,
      })),
    ]
    return list.sort((a, b) => a.at - b.at || a.order - b.order)
  }, [ticket])
  if (items.length === 0) {
    return (
      <Empty>
        <EmptyMedia>
          <MessagesSquare strokeWidth={1.7} aria-hidden />
        </EmptyMedia>
        <EmptyDescription>Nenhuma mensagem.</EmptyDescription>
      </Empty>
    )
  }
  return (
    <ol className="flex flex-col gap-2">
      {items.map((item) => {
        if (item.kind === 'log') {
          const Icon = item.log.kind === 'close' ? CircleCheck : UserCheck
          return (
            <li
              key={`log-${item.log.id}`}
              aria-label="Registro do chamado"
              className="caption flex items-start gap-1.5 self-center rounded-(--radius-7) border border-dashed border-line px-2.5 py-1 text-ink-soft"
            >
              <Icon strokeWidth={1.7} className="size-[15px] shrink-0" aria-hidden />
              <span className="min-w-0">
                {item.log.text} · <span className="mono-num">{formatTime(item.log.at)}</span>
              </span>
            </li>
          )
        }
        const outbound = item.msg.side === 'out'
        return (
          <li
            key={`msg-${item.msg.id}`}
            aria-label={outbound ? 'Mensagem enviada' : 'Mensagem recebida'}
            className={cn(
              'flex max-w-[78%] flex-col gap-1 rounded-(--radius-12) border px-3 py-2',
              outbound
                ? 'self-end rounded-br-(--radius-6) border-primary bg-primary text-primary-foreground'
                : 'self-start rounded-bl-(--radius-6) border-line bg-card',
            )}
          >
            <p className="whitespace-pre-wrap break-words">{item.msg.body}</p>
            <span
              className={cn(
                'mono-num caption text-right',
                outbound ? 'text-primary-foreground/80' : 'text-ink-faint',
              )}
            >
              {formatTime(item.msg.at)}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

function notaSomenteLeitura(ticket: ViewTicket) {
  if (ticket.status === 'in_progress') {
    return `Em atendimento com ${ticket.assigneeName ?? 'a equipe do setor'}.`
  }
  const at = ticket.closedAt ? formatDateTime(ticket.closedAt) : ''
  const by = ticket.assigneeName ? ` por ${ticket.assigneeName}` : ''
  return `Encerrado em ${at}${by}.`
}

function SomenteLeitura({ ticket }: { ticket: ViewTicket }) {
  return (
    <div
      role="status"
      aria-label="Só leitura"
      className="caption flex shrink-0 items-center gap-2 border-t border-line-soft bg-muted px-5 py-3 text-ink-soft"
    >
      <Lock strokeWidth={1.7} className="size-[15px] shrink-0" aria-hidden />
      <span>
        <span className="font-medium text-foreground">Só leitura.</span>{' '}
        {notaSomenteLeitura(ticket)}
      </span>
    </div>
  )
}

function ConversaAvulsa({ ticket }: { ticket: ViewTicket }) {
  const callTime = ticket.startedAt ? formatTime(ticket.startedAt) : null
  const endTime = ticket.endedAt ? formatTime(ticket.endedAt) : null
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center px-6 py-10 max-md:flex-none">
      <Empty className="border-0 p-0">
        <EmptyMedia>
          <Phone strokeWidth={1.7} aria-hidden />
        </EmptyMedia>
        <EmptyDescription>
          <span className="body-strong block text-ink">Atendimento avulso, sem conversa</span>
          {callTime && endTime
            ? `Atendimento das ${callTime} às ${endTime}.`
            : 'O registro fica nos Detalhes, ao lado.'}
        </EmptyDescription>
      </Empty>
    </div>
  )
}

function Legado({ launch }: { launch: Legacy }) {
  const manual = launch.status === 'manual'
  return (
    <div
      role="status"
      aria-label="Lançamento no 4R"
      className="flex flex-col gap-2 rounded-(--radius-9) bg-success-soft px-3 py-2.5 text-success"
    >
      <div className="flex items-start gap-2">
        <CircleCheck strokeWidth={1.7} className="mt-0.5 size-[15px] shrink-0" aria-hidden />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="body-strong flex flex-wrap items-center gap-2">
            Lançamento no 4R{' '}
            <Badge tone="success">{manual ? 'Lançado manualmente' : 'Lançado'}</Badge>
          </p>
          <p className="caption break-words">
            {manual ? (
              <>
                nº <span className="mono-num">{launch.number}</span> · Marcado por {launch.by} em{' '}
                <span className="mono-num">{formatDateTime(launch.at)}</span>
              </>
            ) : (
              <>
                nº <span className="mono-num">{launch.number}</span> em{' '}
                <span className="mono-num">{formatDateTime(launch.at)}</span>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  )
}

function Correcoes({ correcoes }: { correcoes: Correcao[] }) {
  return (
    <section className="mt-4">
      <h3 className="overline text-ink-soft">Histórico de alterações</h3>
      <ol aria-label="Histórico de alterações" className="mt-1 flex flex-col gap-2">
        {correcoes.map((correcao) => (
          <li
            key={correcao.id}
            className="rounded-(--radius-7) border border-line-soft bg-card px-3 py-2"
          >
            <p className="caption text-ink-faint">
              {correcao.ator} · <span className="mono-num">{formatDateTime(correcao.at)}</span>
            </p>
            <p className="whitespace-pre-wrap break-words">Motivo: {correcao.motivo}</p>
            <dl className="mt-1 flex flex-col gap-1">
              {correcao.mudancas.map((mudanca) => (
                <div key={mudanca.campo}>
                  <dt className="label text-ink-soft">{mudanca.campo}</dt>
                  <dd className="caption break-words">
                    <span className="text-ink-faint line-through">{mudanca.de}</span> →{' '}
                    {mudanca.para}
                  </dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ol>
    </section>
  )
}

function DetalhesEncerramento({ ticket }: { ticket: ViewTicket }) {
  const row = (label: string, value: ReactNode) => (
    <div>
      <dt className="label text-ink-soft">{label}</dt>
      <dd>{value}</dd>
    </div>
  )
  return (
    <div className="flex flex-col gap-3">
      {ticket.legacy && <Legado launch={ticket.legacy} />}
      <dl className="flex flex-col gap-3">
        {row('Protocolo', <span className="mono-num">{ticket.protocol}</span>)}
        {row('Situação', <Badge tone="neutral">Encerrado</Badge>)}
        {row('Canal', ticket.channel === 'phone' ? <PhoneTag /> : 'WhatsApp')}
        {row('Setor', ticket.sectorName)}
        {row(
          'Contato',
          <>
            {ticket.contactName}
            <span className="caption mono-num block text-ink-faint">{ticket.phone}</span>
          </>,
        )}
        {row('Órgão', `${ticket.organizationName} — ${ticket.municipalityName}`)}
        {row('Responsável', ticket.assigneeName ?? 'Sem responsável')}
        {row('Chegada', <span className="mono-num">{formatDateTime(ticket.arrivedAt)}</span>)}
        {ticket.assignedAt &&
          row('Assumido em', <span className="mono-num">{formatDateTime(ticket.assignedAt)}</span>)}
        {ticket.closedAt &&
          row('Encerrado em', <span className="mono-num">{formatDateTime(ticket.closedAt)}</span>)}
        {row('Assunto', ticket.subject)}
        {row(
          'Resolução',
          <span className="whitespace-pre-wrap break-words">{ticket.resolution}</span>,
        )}
        {row(
          'Módulos',
          <span className="flex flex-wrap gap-1">
            {(ticket.modules ?? []).map((module) => (
              <Badge key={module} variant="tag">
                {module}
              </Badge>
            ))}
          </span>,
        )}
        {ticket.startedAt &&
          row('Início', <span className="mono-num">{formatDateTime(ticket.startedAt)}</span>)}
        {ticket.endedAt &&
          row('Fim', <span className="mono-num">{formatDateTime(ticket.endedAt)}</span>)}
      </dl>
      {ticket.corrections && ticket.corrections.length > 0 && (
        <Correcoes correcoes={ticket.corrections} />
      )}
    </div>
  )
}

function VisualizarDialog({ ticket, onClose }: { ticket: ViewTicket | null; onClose: () => void }) {
  const closed = ticket?.status === 'closed'
  return (
    <Dialog
      open={ticket !== null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      {ticket && (
        <DialogContent
          className={cn(
            'gap-0 p-0',
            closed
              ? 'h-[min(860px,calc(100dvh-2rem))] w-[1120px]'
              : 'max-h-[min(860px,calc(100dvh-2rem))] w-[760px]',
            'max-md:top-0 max-md:left-0 max-md:h-dvh max-md:max-h-dvh max-md:w-full max-md:max-w-none max-md:translate-x-0 max-md:translate-y-0 max-md:rounded-none max-md:border-0',
          )}
        >
          <DialogHeader className="pr-12">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <DialogTitle className="min-w-0 break-words">{ticket.contactName}</DialogTitle>
              <Badge tone={closed ? 'neutral' : 'success'}>
                {closed ? 'Encerrado' : 'Em atendimento'}
              </Badge>
            </div>
            <DialogDescription className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
              <span className="mono-num">{ticket.protocol}</span>
              <span aria-hidden>·</span>
              <span>{ticket.sectorName}</span>
              {ticket.channel === 'phone' && <PhoneTag />}
            </DialogDescription>
          </DialogHeader>
          <div
            className={cn(
              'min-h-0 flex-1 overflow-hidden',
              closed ? 'grid grid-cols-[minmax(0,1fr)_360px]' : 'flex flex-col',
              'max-md:flex max-md:flex-col max-md:overflow-y-auto',
            )}
          >
            <section
              aria-label="Conversa"
              className="flex min-h-0 min-w-0 flex-1 flex-col max-md:flex-none"
            >
              {ticket.channel === 'phone' ? (
                <ConversaAvulsa ticket={ticket} />
              ) : (
                <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 max-md:overflow-visible">
                  <Conversa ticket={ticket} />
                </div>
              )}
              <SomenteLeitura ticket={ticket} />
            </section>
            {closed && (
              <aside
                aria-label="Detalhes do encerramento"
                className="min-h-0 overflow-y-auto border-l border-line-soft px-5 py-4 max-md:overflow-visible max-md:border-t max-md:border-l-0"
              >
                <h2 className="title-panel mb-3">Detalhes do encerramento</h2>
                <DetalhesEncerramento ticket={ticket} />
              </aside>
            )}
          </div>
        </DialogContent>
      )}
    </Dialog>
  )
}

// --- casca do app -----------------------------------------------------------

function Sidebar({ ativo }: { ativo: string }) {
  const item = (label: string, Icon: typeof MessagesSquare, active = false) => (
    <p
      key={label}
      className={cn(
        'flex items-center gap-2 rounded-(--radius-7) px-2 py-2 text-[calc(13px*var(--text-scale))]',
        active ? 'bg-accent-soft font-medium text-accent-strong' : 'text-sidebar-text',
      )}
    >
      <Icon strokeWidth={1.7} className="size-[17px] shrink-0" aria-hidden />
      {label}
    </p>
  )
  return (
    <aside className="hidden w-(--sidebar-width) shrink-0 flex-col gap-1 border-r border-line bg-sidebar px-2 py-3 md:flex">
      {item('Dashboard', Inbox)}
      <p className="overline px-2 pt-3 pb-1 text-ink-faint">Helpdesk</p>
      {item('Atendimentos', Clock, ativo === 'Atendimentos')}
      {item('Chamados', MessagesSquare, ativo === 'Chamados')}
      {item('Contatos', UserCheck)}
      {item('Conexão', Phone)}
      <p className="overline px-2 pt-5 pb-1 text-ink-faint">Cadastro</p>
      {item('Órgãos', History)}
      {item('Módulos', Plus)}
      {item('Setores', CircleAlert)}
      <div className="mt-auto flex items-center gap-2 border-t border-line-soft px-2 pt-3">
        <img src={tema === 'escuro' ? symbolDark : symbol} alt="" className="size-7 shrink-0" />
        <div className="min-w-0">
          <p className="body-strong truncate">Thiago Calazans</p>
          <p className="caption truncate text-ink-soft">Administrador</p>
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
          <CircleAlert strokeWidth={1.7} aria-hidden />
        </Button>
      </header>
      <div className="flex min-h-0 flex-1">
        <Sidebar ativo={ativo} />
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

// --- tela Chamados ----------------------------------------------------------

function PainelConversaChamados() {
  return (
    <Card className="min-h-0 gap-0 overflow-hidden py-0">
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line-soft px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="body-strong truncate">{contato.nome}</p>
          <p className="caption truncate text-ink-faint">
            <span className="mono-num">2026-000612</span> · Suporte Sistemas
          </p>
        </div>
        <Button variant="ghost" size="sm">
          Ver chamado
        </Button>
        <Button size="sm">Encerrar</Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto bg-background px-4 py-4">
        <Conversa ticket={emAndamento} />
      </div>
      <div className="flex shrink-0 items-center gap-2 border-t border-line-soft px-4 py-3">
        <Input
          readOnly
          aria-label="Mensagem"
          placeholder="Escreva uma mensagem"
          className="flex-1"
        />
        <Button variant="outline" size="icon" aria-label="Enviar mensagem">
          <Send strokeWidth={1.7} aria-hidden />
        </Button>
      </div>
    </Card>
  )
}

function PainelLateralChamados({
  termInicial,
  vazio,
  onView,
}: {
  termInicial: string
  vazio: boolean
  onView: (ticket: ViewTicket) => void
}) {
  return (
    <Card role="region" aria-label="Fila, pendentes, assuntos e histórico" className="min-h-0">
      <Tabs value="history" onValueChange={() => {}} className="min-h-0 flex-1 p-5">
        <TabsList className="gap-3">
          <TabsTrigger
            value="queue"
            className="gap-1"
            aria-label="Fila, 2 a assumir"
            onClick={(event) => event.preventDefault()}
          >
            Fila
            <span
              aria-hidden
              className="mono-num flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-2xs leading-none font-medium text-primary-foreground"
            >
              2
            </span>
          </TabsTrigger>
          <TabsTrigger
            value="pending"
            className="gap-1"
            aria-label="Pendentes, 1 para retomar"
            onClick={(event) => event.preventDefault()}
          >
            Pendentes
            <span
              aria-hidden
              className="mono-num flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-2xs leading-none font-medium text-primary-foreground"
            >
              1
            </span>
          </TabsTrigger>
          <TabsTrigger value="subjects" onClick={(event) => event.preventDefault()}>
            Assuntos
          </TabsTrigger>
          <TabsTrigger value="history">Histórico</TabsTrigger>
        </TabsList>
        <TabsContent value="queue" />
        <TabsContent value="pending" />
        <TabsContent value="subjects" />
        <TabsContent value="history" className="flex min-h-0 flex-col">
          <HistoricoContato termInicial={termInicial} vazio={vazio} onView={onView} />
        </TabsContent>
      </Tabs>
    </Card>
  )
}

function TelaChamados({
  termInicial,
  vazio,
  abertura,
}: {
  termInicial: string
  vazio: boolean
  abertura: ViewTicket | null
}) {
  const [viewing, setViewing] = useState<ViewTicket | null>(abertura)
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
      <div className="flex min-h-0 w-full flex-1 flex-col overflow-hidden px-4 pb-4 md:px-[30px] md:pb-[30px]">
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] gap-4 xl:grid-cols-[260px_minmax(0,1fr)_320px]">
          <Card role="region" aria-labelledby="my-conversations-title" className="min-h-0">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle id="my-conversations-title">Meus chamados (2)</CardTitle>
              <Button variant="ghost" size="icon" aria-label="Novo chamado">
                <Plus strokeWidth={1.7} aria-hidden />
              </Button>
            </CardHeader>
            <nav aria-label="Meus chamados" className="flex-1 overflow-y-auto">
              <ul className="flex flex-col divide-y divide-line-soft border-t border-line-soft">
                <li className="flex flex-col gap-1 border-l-3 border-primary bg-accent-soft px-4 py-2.5">
                  <p className="body-strong truncate">{contato.nome}</p>
                  <p className="caption truncate text-ink-faint">
                    <span className="mono-num">2026-000612</span> · Suporte Sistemas
                  </p>
                  <p className="caption text-ink-soft">Boa tarde, o boleto do IPTU...</p>
                </li>
                <li className="flex flex-col gap-1 border-l-3 border-transparent px-4 py-2.5">
                  <p className="body-strong truncate">João Pereira da Silva Santos</p>
                  <p className="caption truncate text-ink-faint">
                    <span className="mono-num">2026-000611</span> · Tributos
                  </p>
                  <p className="caption text-ink-soft">Segunda via do boleto...</p>
                </li>
              </ul>
            </nav>
          </Card>
          <PainelConversaChamados />
          <PainelLateralChamados termInicial={termInicial} vazio={vazio} onView={setViewing} />
        </div>
      </div>
      <VisualizarDialog ticket={viewing} onClose={() => setViewing(null)} />
    </>
  )
}

// --- tela Ficha do atendimento ---------------------------------------------

type HistoryRow = {
  id: number
  protocol: string
  arrivedAt: string
  subject: string | null
  sectorName: string
  assigneeName: string | null
  statusLabel: string
  tone: 'success' | 'warning' | 'neutral'
  contactName?: string
  current?: boolean
}

const contatoCompleto: HistoryRow[] = [
  ...contatoResolvidos.map((item) => ({
    id: item.id,
    protocol: item.protocol,
    arrivedAt: item.arrivedAt,
    subject: item.subject,
    sectorName: item.sectorName,
    assigneeName: item.assigneeName,
    statusLabel: 'Encerrado',
    tone: 'neutral' as const,
    current: item.id === 512,
  })),
  {
    id: 475,
    protocol: '2026-000475',
    arrivedAt: '2026-12-08T16:40:00-03:00',
    subject: 'Reemissão de DAM do mês anterior',
    sectorName: 'Tributos',
    assigneeName: 'Marcos Vinícius',
    statusLabel: 'Cancelado',
    tone: 'neutral',
  },
  {
    id: 402,
    protocol: '2026-000402',
    arrivedAt: '2026-11-18T11:20:00-03:00',
    subject: 'Segunda via do IPTU 2025',
    sectorName: 'Tributos',
    assigneeName: 'Juliana Prado',
    statusLabel: 'Mesclado',
    tone: 'neutral',
  },
  {
    id: 388,
    protocol: '2026-000388',
    arrivedAt: '2026-11-12T09:05:00-03:00',
    subject: 'Acesso ao portal do servidor',
    sectorName: 'Suporte Sistemas',
    assigneeName: 'Juliana Prado',
    statusLabel: 'Em atendimento',
    tone: 'success',
  },
  {
    id: 371,
    protocol: '2026-000371',
    arrivedAt: '2026-11-05T14:30:00-03:00',
    subject: 'Dúvida sobre desconto da folha',
    sectorName: 'Financeiro',
    assigneeName: 'Fernanda Lima',
    statusLabel: 'Encerrado',
    tone: 'neutral',
  },
].sort((a, b) => Date.parse(b.arrivedAt) - Date.parse(a.arrivedAt))

const orgaoCompleto: HistoryRow[] = [
  ...orgaoResolvidos.map((item) => ({
    id: item.id,
    protocol: item.protocol,
    arrivedAt: item.arrivedAt,
    subject: item.subject,
    sectorName: item.sectorName,
    assigneeName: item.assigneeName,
    statusLabel: 'Encerrado',
    tone: 'neutral' as const,
    contactName: item.contactName,
  })),
  {
    id: 447,
    protocol: '2026-000447',
    arrivedAt: '2026-12-01T10:15:00-03:00',
    subject: 'Cadastro de imóvel novo',
    sectorName: 'Tributos',
    assigneeName: 'Marcos Vinícius',
    statusLabel: 'Pendente',
    tone: 'warning',
    contactName: 'Luciana Ferreira dos Santos',
  },
  {
    id: 421,
    protocol: '2026-000421',
    arrivedAt: '2026-11-22T15:10:00-03:00',
    subject: 'Reclamação sem assunto',
    sectorName: 'Social',
    assigneeName: null,
    statusLabel: 'Cancelado',
    tone: 'neutral',
    contactName: 'Sérgio Luiz Teixeira',
  },
  {
    id: 395,
    protocol: '2026-000395',
    arrivedAt: '2026-11-14T08:45:00-03:00',
    subject: 'Retificação de lançamento',
    sectorName: 'Tributos',
    assigneeName: 'Larissa Mendes',
    statusLabel: 'Em atendimento',
    tone: 'success',
    contactName: 'Roberto Alves Pinheiro',
  },
  {
    id: 362,
    protocol: '2026-000362',
    arrivedAt: '2026-11-02T11:30:00-03:00',
    subject: 'Erro no envio de anexo',
    sectorName: 'Suporte Sistemas',
    assigneeName: 'Juliana Prado',
    statusLabel: 'Na fila',
    tone: 'warning',
    contactName: 'Tatiane Souza Ramos',
  },
].sort((a, b) => Date.parse(b.arrivedAt) - Date.parse(a.arrivedAt))

function HistorySheetPrototype({
  kind,
  onClose,
}: {
  kind: 'contact' | 'organization' | null
  onClose: () => void
}) {
  const [page, setPage] = useState(1)
  const rows = kind === 'organization' ? orgaoCompleto : contatoCompleto
  const total = rows.length
  const pageSize = 6
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const shown = rows.slice((page - 1) * pageSize, page * pageSize)
  const title = kind === 'organization' ? contato.orgao : contato.nome
  return (
    <Dialog
      open={kind !== null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      {kind && (
        <DialogContent className="w-[980px]">
          <DialogHeader className="pr-12">
            <DialogTitle>Histórico</DialogTitle>
            <DialogDescription>{title}</DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Protocolo</TableHead>
                  <TableHead>Chegada</TableHead>
                  {kind === 'organization' && <TableHead>Contato</TableHead>}
                  <TableHead>Setor</TableHead>
                  <TableHead>Responsável</TableHead>
                  <TableHead>Situação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <span className="mono-num body-strong text-accent-strong underline-offset-2">
                        {row.protocol}
                      </span>
                      <p className="caption text-ink-faint">
                        {row.current ? 'Este chamado' : (row.subject ?? 'Sem assunto')}
                      </p>
                    </TableCell>
                    <TableCell className="mono-num">{formatDateTime(row.arrivedAt)}</TableCell>
                    {kind === 'organization' && <TableCell>{row.contactName}</TableCell>}
                    <TableCell>{row.sectorName}</TableCell>
                    <TableCell>
                      {row.assigneeName ?? <span className="text-ink-faint">Ninguém</span>}
                    </TableCell>
                    <TableCell>
                      <Badge tone={row.tone}>{row.statusLabel}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="flex shrink-0 items-center justify-between gap-3 border-t border-line-soft px-5 py-[15px]">
            <p className="caption text-ink-soft">
              Página <span className="mono-num">{page}</span> de{' '}
              <span className="mono-num">{pages}</span> · <span className="mono-num">{total}</span>{' '}
              {total === 1 ? 'chamado' : 'chamados'}
            </p>
            <nav aria-label="Paginação do histórico" className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                aria-label="Página anterior"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft strokeWidth={1.7} aria-hidden />
                Anterior
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= pages}
                aria-label="Próxima página"
                onClick={() => setPage((p) => Math.min(pages, p + 1))}
              >
                Próxima
                <ChevronRight strokeWidth={1.7} aria-hidden />
              </Button>
            </nav>
          </div>
        </DialogContent>
      )}
    </Dialog>
  )
}

function ListaFicha({
  titulo,
  itens,
  total,
  onVerTodos,
  onView,
}: {
  titulo: string
  itens: ResolvedItem[]
  total: number
  onVerTodos?: () => void
  onView: (ticket: ViewTicket) => void
}) {
  return (
    <section>
      <h3 className="overline text-ink-soft">{titulo}</h3>
      {itens.length === 0 ? (
        <Empty>
          <EmptyMedia>
            <History strokeWidth={1.7} aria-hidden />
          </EmptyMedia>
          <EmptyDescription>Nenhum chamado no histórico.</EmptyDescription>
        </Empty>
      ) : (
        <ul className="flex flex-col divide-y divide-line-soft">
          {itens.slice(0, 5).map((item) => (
            <HistoryCard key={item.id} item={item} active="" onView={onView} />
          ))}
        </ul>
      )}
      {onVerTodos && total > 5 && (
        <Button variant="outline" className="mt-2 w-full" onClick={onVerTodos}>
          <History strokeWidth={1.7} aria-hidden />
          Ver os {total} chamados
        </Button>
      )}
    </section>
  )
}

function TelaFicha({
  abertura,
  sheetInicial,
}: {
  abertura: ViewTicket | null
  sheetInicial: boolean
}) {
  const [viewing, setViewing] = useState<ViewTicket | null>(abertura)
  const [sheet, setSheet] = useState<'contact' | 'organization' | null>(
    sheetInicial ? 'contact' : null,
  )
  const [aba, setAba] = useState('history')
  const atual = contatoResolvidos[0]!
  const ticket = useMemo(() => toView(atual), [atual])
  const doContato = contatoResolvidos.filter((item) => item.id !== atual.id)
  const doOrgao = orgaoResolvidos.filter((item) => item.id !== atual.id)

  return (
    <>
      <Topbar
        back={{ to: '/atendimentos', label: 'Voltar à lista' }}
        breadcrumb={`${ticket.sectorName} · ${ticket.protocol}`}
        title={`${contato.nome} · ${contato.orgao} — ${contato.municipio}`}
        avatar={
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-soft body-strong text-accent-strong">
            MO
          </span>
        }
      />
      <div className="flex min-h-0 flex-1 flex-col px-4 py-4 md:px-[30px] md:py-[30px]">
        <div className="grid min-h-0 w-full flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,3fr)_minmax(0,2fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:grid-rows-[minmax(0,1fr)]">
          <Card role="region" aria-label="Conversa" className="flex min-h-0 flex-col">
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
              <Conversa ticket={ticket} />
            </div>
            <SomenteLeitura ticket={ticket} />
          </Card>
          <Card role="region" aria-labelledby="ticket-info-title" className="min-h-0">
            <CardHeader>
              <CardTitle id="ticket-info-title">Atendimento</CardTitle>
            </CardHeader>
            <Tabs
              value={aba}
              onValueChange={(next) => setAba(String(next))}
              className="min-h-0 flex-1 px-5 pb-5"
            >
              <TabsList>
                <TabsTrigger value="details">Detalhes</TabsTrigger>
                <TabsTrigger value="history">Histórico</TabsTrigger>
              </TabsList>
              <TabsContent value="details" className="min-h-0 overflow-y-auto">
                <DetalhesEncerramento ticket={ticket} />
              </TabsContent>
              <TabsContent value="history" className="min-h-0 overflow-y-auto">
                <div className="flex flex-col gap-4">
                  <ListaFicha
                    titulo="Do contato"
                    itens={doContato}
                    total={contatoCompleto.length}
                    onVerTodos={() => setSheet('contact')}
                    onView={setViewing}
                  />
                  <ListaFicha
                    titulo="Do órgão"
                    itens={doOrgao}
                    total={orgaoCompleto.length}
                    onVerTodos={() => setSheet('organization')}
                    onView={setViewing}
                  />
                </div>
              </TabsContent>
            </Tabs>
          </Card>
        </div>
      </div>
      <VisualizarDialog ticket={viewing} onClose={() => setViewing(null)} />
      <HistorySheetPrototype key={sheet ?? 'fechado'} kind={sheet} onClose={() => setSheet(null)} />
    </>
  )
}

// --- página -----------------------------------------------------------------

function cenaParaEstado(cena: Cena) {
  const item512 = toView(contatoResolvidos[0]!)
  const item481 = toView(contatoResolvidos[2]!)
  switch (cena) {
    case 'busca':
      return { tela: 'chamados' as const, termInicial: 'cadastro', vazio: false, abertura: null }
    case 'vazio':
      return { tela: 'chamados' as const, termInicial: '', vazio: true, abertura: null }
    case 'janela':
      return {
        tela: 'chamados' as const,
        termInicial: '',
        vazio: false,
        abertura: item512,
      }
    case 'avulso':
      return {
        tela: 'chamados' as const,
        termInicial: '',
        vazio: false,
        abertura: item481,
      }
    case 'andamento':
      return {
        tela: 'chamados' as const,
        termInicial: '',
        vazio: false,
        abertura: emAndamento,
      }
    case 'ficha':
      return { tela: 'ficha' as const, termInicial: '', vazio: false, abertura: null, sheet: false }
    case 'ficha-historico':
      return { tela: 'ficha' as const, termInicial: '', vazio: false, abertura: null, sheet: true }
    default:
      return { tela: 'chamados' as const, termInicial: '', vazio: false, abertura: null }
  }
}

export default function Prototype927() {
  const [cena, setCena] = useState<Cena>(cenaInicial)
  const index = cenas.findIndex(([id]) => id === cena)

  function irPara(next: number) {
    const item = cenas[(next + cenas.length) % cenas.length]!
    setCena(item[0])
    const url = new URL(window.location.href)
    url.searchParams.set('prototype', '927')
    url.searchParams.set('cena', item[0])
    window.history.replaceState(null, '', url)
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null
      if (
        target?.closest('input, textarea, [contenteditable="true"]') ||
        (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')
      ) {
        return
      }
      event.preventDefault()
      irPara(index + (event.key === 'ArrowRight' ? 1 : -1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const estado = cenaParaEstado(cena)

  return (
    <div className="h-dvh">
      <div key={cena} className="h-full">
        {estado.tela === 'chamados' ? (
          <Shell ativo="Chamados">
            <TelaChamados
              termInicial={estado.termInicial}
              vazio={estado.vazio}
              abertura={estado.abertura}
            />
          </Shell>
        ) : (
          <Shell ativo="Atendimentos">
            <TelaFicha
              abertura={estado.abertura ?? null}
              sheetInicial={'sheet' in estado ? estado.sheet : false}
            />
          </Shell>
        )}
      </div>
      {!captura && (
        <div className="fixed bottom-4 left-1/2 z-[70] flex max-w-[calc(100vw-1rem)] -translate-x-1/2 items-center gap-1 rounded-(--radius-pill) border border-line bg-foreground px-1.5 py-1 text-background shadow-(--shadow)">
          <button
            type="button"
            aria-label="Cena anterior"
            className="flex size-7 shrink-0 items-center justify-center rounded-full text-background transition-colors hover:bg-background/15"
            onClick={() => irPara(index - 1)}
          >
            <ChevronLeft strokeWidth={1.7} className="size-[15px]" aria-hidden />
          </button>
          <span className="caption min-w-0 truncate px-1 font-medium whitespace-nowrap">
            Protótipo #927 · {index + 1}/{cenas.length} · {cenas[index]![1]}
          </span>
          <button
            type="button"
            aria-label="Próxima cena"
            className="flex size-7 shrink-0 items-center justify-center rounded-full text-background transition-colors hover:bg-background/15"
            onClick={() => irPara(index + 1)}
          >
            <ChevronRight strokeWidth={1.7} className="size-[15px]" aria-hidden />
          </button>
        </div>
      )}
    </div>
  )
}
