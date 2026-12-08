// PROTÓTIPO #728 — descartável, não vai para a main.
// Uma proposta (ajuste de tela existente): a lista de Atendimentos com a coluna
// "Status no legado" e o envio individual, para administrador e supervisor do setor.
//   ?prototype=728&perfil=admin|supervisor|atendente&pausado=0|1&tema=claro|escuro
//   &captura=1
// Dados fictícios (o repositório é público).
import {
  Bell,
  BookUser,
  Boxes,
  Building2,
  CircleAlert,
  ClipboardCheck,
  Landmark,
  LayoutDashboard,
  ListPlus,
  Menu,
  MessagesSquare,
  Plus,
  QrCode,
  RotateCcw,
  Tags,
} from 'lucide-react'
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import symbol from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo.svg'
import symbolDark from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo-escuro.svg'
import { Pagination } from '@/components/Pagination'
import { SearchBox } from '@/components/SearchBox'
import { SortableTableHead } from '@/components/SortableTableHead'
import { PhoneTag } from '@/components/TicketChannel'
import { Topbar } from '@/components/Topbar'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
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
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useIsMobile } from '@/hooks/use-mobile'
import { cn } from '@/lib/utils'

// --- parâmetros -------------------------------------------------------------

type Tema = 'claro' | 'escuro'
type Perfil = 'admin' | 'supervisor' | 'atendente'

const params = new URLSearchParams(window.location.search)
const temaInicial = (params.get('tema') ?? 'claro') as Tema
const perfilInicial = (params.get('perfil') ?? 'admin') as Perfil
const pausadoInicial = params.get('pausado') === '1'
const captura = params.get('captura') === '1'

function trocarParam(mudancas: Record<string, string>) {
  const url = new URL(window.location.href)
  for (const [chave, valor] of Object.entries(mudancas)) {
    if (valor) url.searchParams.set(chave, valor)
    else url.searchParams.delete(chave)
  }
  window.location.href = url.toString()
}

// --- dados fictícios --------------------------------------------------------

type EstadoLegado = 'nao-enviado' | 'na-fila' | 'enviando' | 'lancado' | 'erro' | 'nao-se-aplica'

type Legado = {
  estado: EstadoLegado
  numero?: string | null
  lancadoEm?: string | null
  motivo?: string | null
}

type Situacao = { label: string; tone: 'neutral' | 'danger' }

type Atendimento = {
  id: number
  protocolo: string
  encerradoEm: string
  contato: { nome: string; telefone: string | null }
  orgao: string | null
  setor: string
  responsavel: string | null
  assunto: string | null
  modulos: string[]
  canal: 'whatsapp' | 'phone'
  situacao: Situacao
  legado: Legado
}

// Um atendimento para cada estado da coluna, mais dois de apoio para a lista
// parecer a de todo dia.
const atendimentos: Atendimento[] = [
  {
    id: 482,
    protocolo: '2026-000482',
    encerradoEm: '2026-12-08T09:12:00-03:00',
    contato: { nome: 'Maria Aparecida Oliveira de Souza', telefone: '5519999990001' },
    orgao: 'Prefeitura de Hortolândia · Hortolândia',
    setor: 'Suporte Sistemas',
    responsavel: 'Juliana Prado',
    assunto: 'Erro ao gerar a guia no portal do cidadão',
    modulos: ['Protocolo'],
    canal: 'whatsapp',
    situacao: { label: 'Encerrado', tone: 'neutral' },
    legado: { estado: 'nao-enviado' },
  },
  {
    id: 481,
    protocolo: '2026-000481',
    encerradoEm: '2026-12-08T08:47:00-03:00',
    contato: { nome: 'João Pereira da Silva Santos Filho', telefone: '5519988880042' },
    orgao: 'Prefeitura de Sumaré · Sumaré',
    setor: 'Tributos',
    responsavel: 'Marcos Vinícius',
    assunto: 'Segunda via do IPTU 2026',
    modulos: ['Arrecadação', 'IPTU'],
    canal: 'whatsapp',
    situacao: { label: 'Encerrado', tone: 'neutral' },
    legado: { estado: 'na-fila' },
  },
  {
    id: 479,
    protocolo: '2026-000479',
    encerradoEm: '2026-12-07T17:30:00-03:00',
    contato: { nome: 'Ana Clara Menezes dos Santos', telefone: '5519977770033' },
    orgao: 'Itupeva Previdência · Itupeva',
    setor: 'Financeiro',
    responsavel: 'Fernanda Lima',
    assunto: 'Conferência da folha de dezembro',
    modulos: ['Folha de pagamento'],
    canal: 'phone',
    situacao: { label: 'Encerrado', tone: 'neutral' },
    legado: { estado: 'enviando' },
  },
  {
    id: 477,
    protocolo: '2026-000477',
    encerradoEm: '2026-12-07T15:02:00-03:00',
    contato: { nome: 'Carlos Eduardo Nogueira', telefone: '5519966660022' },
    orgao: 'Câmara de Valinhos · Valinhos',
    setor: 'Tributos',
    responsavel: 'Marcos Vinícius',
    assunto: 'Certidão negativa de débitos',
    modulos: ['Certidões'],
    canal: 'whatsapp',
    situacao: { label: 'Encerrado', tone: 'neutral' },
    legado: { estado: 'lancado', numero: '458721', lancadoEm: '2026-12-07T15:10:00-03:00' },
  },
  {
    id: 475,
    protocolo: '2026-000475',
    encerradoEm: '2026-12-07T11:20:00-03:00',
    contato: { nome: 'Regina da Conceição Albuquerque e Silva', telefone: '5519955550011' },
    orgao: 'Prefeitura de Itupeva · Itupeva',
    setor: 'Social',
    responsavel: 'Ana Paula Souza',
    assunto: 'Campo do prontuário não abre no sistema social',
    modulos: ['Social', 'GED'],
    canal: 'whatsapp',
    situacao: { label: 'Encerrado', tone: 'neutral' },
    legado: { estado: 'erro', motivo: 'Módulo não configurado: Social sem Sistema no legado' },
  },
  {
    id: 473,
    protocolo: '2026-000473',
    encerradoEm: '2026-12-05T16:40:00-03:00',
    contato: { nome: 'Paulo Henrique Martins', telefone: '5519944440099' },
    orgao: 'Itupeva Previdência · Itupeva',
    setor: 'Financeiro',
    responsavel: 'Fernanda Lima',
    assunto: 'Reemissão de DAM do mês anterior',
    modulos: ['Arrecadação'],
    canal: 'whatsapp',
    situacao: { label: 'Cancelado', tone: 'danger' },
    legado: { estado: 'nao-se-aplica' },
  },
  {
    id: 470,
    protocolo: '2026-000470',
    encerradoEm: '2026-12-04T10:15:00-03:00',
    contato: { nome: 'Luciana Ferreira dos Santos', telefone: '5519933330088' },
    orgao: 'Prefeitura de Hortolândia · Hortolândia',
    setor: 'Suporte Sistemas',
    responsavel: 'Juliana Prado',
    assunto: 'Acesso ao portal do servidor',
    modulos: ['Protocolo'],
    canal: 'whatsapp',
    situacao: { label: 'Encerrado', tone: 'neutral' },
    legado: { estado: 'erro', motivo: 'Usuário não encontrado no legado: atendente Juliana Prado' },
  },
  {
    id: 468,
    protocolo: '2026-000468',
    encerradoEm: '2026-12-03T14:22:00-03:00',
    contato: { nome: 'Roberto Alves Pinheiro', telefone: '5519922220077' },
    orgao: 'Câmara de Valinhos · Valinhos',
    setor: 'Tributos',
    responsavel: null,
    assunto: null,
    modulos: [],
    canal: 'phone',
    situacao: { label: 'Transferido', tone: 'neutral' },
    legado: { estado: 'nao-se-aplica' },
  },
]

// --- textos e tons dos estados (o modelo da faixa da ficha, #421) ------------

const estadoLegado: Record<
  EstadoLegado,
  { label: string; tone: 'neutral' | 'warning' | 'success' | 'danger' }
> = {
  'nao-enviado': { label: 'Não enviado', tone: 'neutral' },
  'na-fila': { label: 'Na fila', tone: 'neutral' },
  enviando: { label: 'Enviando', tone: 'warning' },
  lancado: { label: 'Lançado', tone: 'success' },
  erro: { label: 'Erro', tone: 'danger' },
  'nao-se-aplica': { label: 'Não se aplica', tone: 'neutral' },
}

// A mensagem do 409 da fila pausada, a mesma da API (docs/features/legacy-launch.md).
const avisoPausa =
  'O lançamento está pausado por falhas seguidas. Retome em Configurações › Sistema legado.'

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

function formatClosedAt(value: string) {
  const momento = new Date(value)
  const dia =
    dayFormat.format(momento) === dayFormat.format(new Date()) ? 'Hoje' : dateFormat.format(momento)
  return `${dia} ${timeFormat.format(momento)}`
}

function formatPhone(value: string | null) {
  if (!value) return 'Sem telefone'
  const digits = value.replace(/\D/g, '')
  const local = digits.slice(2)
  return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`
}

function Faint({ children }: { children: ReactNode }) {
  return <span className="text-ink-faint">{children}</span>
}

// --- casca do app -----------------------------------------------------------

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

function Shell({ tema, perfil, children }: { tema: Tema; perfil: Perfil; children: ReactNode }) {
  return (
    <div
      className="flex h-dvh flex-col bg-background text-foreground"
      // A lista tem dez colunas: usa a largura da janela, como a tela Chamados, e a
      // Topbar acompanha (sem a largura máxima de conteúdo).
      style={{ '--header-height': '3.5rem', '--content-max': '100%' } as CSSProperties}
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
        <Sidebar tema={tema} perfil={perfil} />
        {/* A Topbar é sticky dentro do main; aqui o main já começa abaixo da barra do app. */}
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

// --- filtros (estáticos, com o mesmo desenho da tela de hoje) ----------------

const periodos = [
  { value: 'all', label: 'Todo o período' },
  { value: 'today', label: 'Hoje' },
  { value: '7d', label: '7 dias' },
  { value: '30d', label: '30 dias' },
  { value: 'custom', label: 'Datas' },
]

function CampoSelect({ label, valor, opcoes }: { label: string; valor: string; opcoes: string[] }) {
  return (
    <Field className="w-full sm:w-[calc(190px*var(--text-scale))]">
      <FieldLabel>{label}</FieldLabel>
      <Select items={opcoes.map((opcao) => ({ value: opcao, label: opcao }))} value={valor}>
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {opcoes.map((opcao) => (
            <SelectItem key={opcao} value={opcao}>
              {opcao}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  )
}

function Filters({ perfil }: { perfil: Perfil }) {
  const [busca, setBusca] = useState('')
  const [periodo, setPeriodo] = useState('all')
  return (
    <div className="flex max-h-[45%] min-h-0 shrink-0 flex-col gap-(--space-12)">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-(--space-12)">
        <SearchBox
          value={busca}
          onChange={setBusca}
          label="Buscar chamados"
          placeholder="Protocolo, contato, telefone, órgão ou texto"
          onClear={() => setBusca('')}
        />
        <div className="flex flex-wrap items-center gap-(--space-12)">
          <ToggleGroup
            aria-label="Período"
            value={[periodo]}
            onValueChange={(values: string[]) => {
              const [value] = values
              if (value) setPeriodo(value)
            }}
          >
            {periodos.map((escolha) => (
              <ToggleGroupItem key={escolha.value} value={escolha.value}>
                {escolha.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <Button>
            <Plus strokeWidth={1.7} aria-hidden />
            Novo atendimento
          </Button>
        </div>
      </div>
      <div className="-m-1 flex min-h-0 flex-wrap items-end gap-(--space-12) overflow-y-auto p-1">
        {periodo === 'custom' && (
          <>
            <Field className="w-full sm:w-[calc(160px*var(--text-scale))]">
              <FieldLabel>Início</FieldLabel>
              <Input type="date" defaultValue="2026-12-01" />
            </Field>
            <Field className="w-full sm:w-[calc(160px*var(--text-scale))]">
              <FieldLabel>Fim</FieldLabel>
              <Input type="date" defaultValue="2026-12-08" />
            </Field>
          </>
        )}
        <CampoSelect label="Canal" valor="Todos" opcoes={['Todos', 'WhatsApp', 'Avulso']} />
        {perfil === 'admin' && (
          <CampoSelect
            label="Setor"
            valor="Todos os setores"
            opcoes={['Todos os setores', 'Suporte Sistemas', 'Tributos', 'Financeiro', 'Social']}
          />
        )}
        <CampoSelect
          label="Responsável"
          valor="Todos os responsáveis"
          opcoes={['Todos os responsáveis', 'Juliana Prado', 'Marcos Vinícius', 'Fernanda Lima']}
        />
        <Field className="w-full sm:w-[calc(190px*var(--text-scale))]">
          <FieldLabel>Módulo</FieldLabel>
          <Input placeholder="Parte do módulo" />
        </Field>
        <Field className="w-full sm:w-[calc(220px*var(--text-scale))]">
          <FieldLabel>Assunto</FieldLabel>
          <Input placeholder="Parte do assunto" />
        </Field>
      </div>
    </div>
  )
}

// --- a coluna Status no legado ---------------------------------------------

type Ancora = { top: number; right: number }

const larguraCartao = 320

// O motivo do erro num cartão flutuante. Fica em portal para não ser cortado pela
// rolagem da tabela; o leitor de tela ouve o motivo pelo texto ligado ao status.
function CartaoMotivo({ motivo, ancora }: { motivo: string; ancora: Ancora | null }) {
  if (!ancora) return null
  const largura = Math.min(larguraCartao, window.innerWidth - 24)
  const left = Math.max(12, Math.min(ancora.right - largura, window.innerWidth - largura - 12))
  const top = Math.max(12, Math.min(ancora.top + 4, window.innerHeight - 148))
  return createPortal(
    <div
      aria-hidden
      className="pointer-events-none fixed z-[70] flex flex-col gap-1 rounded-(--radius-12) border border-line bg-card p-3 shadow-lg"
      style={{ top, left, width: largura }}
    >
      <p className="overline text-ink-faint">Motivo do erro</p>
      <p className="text-[calc(12.5px*var(--text-scale))] break-words">{motivo}</p>
    </div>,
    document.body,
  )
}

// O estado e as ações de uma linha, no computador e no cartão do celular.
function StatusLegado({
  atendimento,
  legado,
  onEnfileirar,
  onTentar,
  celular = false,
}: {
  atendimento: Atendimento
  legado: Legado
  onEnfileirar: () => void
  onTentar: () => void
  celular?: boolean
}) {
  const meta = estadoLegado[legado.estado]
  const [aberto, setAberto] = useState(false)
  const [ancora, setAncora] = useState<Ancora | null>(null)
  const celula = useRef<HTMLDivElement>(null)
  const id = `motivo-erro-${atendimento.id}`
  const erro = legado.estado === 'erro'

  function abrir() {
    const rect = celula.current?.getBoundingClientRect()
    if (rect) {
      setAncora({ top: rect.bottom, right: rect.right })
    }
    setAberto(true)
  }

  function fechar() {
    setAberto(false)
  }

  // Fecha ao clicar fora e com Esc; ao rolar, o cartão acompanha a linha.
  useEffect(() => {
    if (!aberto) return
    const fora = (event: Event) => {
      if (!celula.current?.contains(event.target as Node)) fechar()
    }
    const tecla = (event: KeyboardEvent) => {
      if (event.key === 'Escape') fechar()
    }
    document.addEventListener('pointerdown', fora)
    document.addEventListener('keydown', tecla)
    window.addEventListener('scroll', abrir, true)
    window.addEventListener('resize', abrir)
    return () => {
      document.removeEventListener('pointerdown', fora)
      document.removeEventListener('keydown', tecla)
      window.removeEventListener('scroll', abrir, true)
      window.removeEventListener('resize', abrir)
    }
  }, [aberto])

  return (
    <div ref={celula} className="relative z-10 flex flex-col gap-1.5">
      <div
        className={cn(
          'flex gap-2',
          celular ? 'flex-wrap items-center' : 'flex-col items-start gap-1.5',
        )}
      >
        {celular && <span className="caption shrink-0 text-ink-faint">No legado</span>}
        {erro ? (
          <button
            type="button"
            aria-describedby={id}
            aria-expanded={aberto}
            onClick={abrir}
            onMouseEnter={abrir}
            onMouseLeave={fechar}
            onFocus={abrir}
            onBlur={(event) => {
              if (!celula.current?.contains(event.relatedTarget)) fechar()
            }}
            className="rounded-(--radius-pill) outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <Badge tone={meta.tone}>{meta.label}</Badge>
          </button>
        ) : (
          // Os demais estados não abrem nada: o texto é lido normalmente.
          <Badge tone={meta.tone}>{meta.label}</Badge>
        )}

        {legado.estado === 'lancado' && (
          // O número e a data em duas linhas: na coluna estreita, um embaixo do outro.
          <span className="flex flex-col text-ink-soft">
            <span className="caption mono-num whitespace-nowrap">nº {legado.numero}</span>
            <span className="caption mono-num whitespace-nowrap">
              {legado.lancadoEm ? formatClosedAt(legado.lancadoEm) : '—'}
            </span>
          </span>
        )}

        {legado.estado === 'nao-enviado' && (
          <Button size="sm" variant="outline" onClick={onEnfileirar} aria-label="Colocar na fila">
            <ListPlus strokeWidth={1.7} aria-hidden />
            Colocar na fila
          </Button>
        )}

        {erro && (
          <Button size="sm" variant="outline" onClick={onTentar} aria-label="Tentar de novo">
            <RotateCcw strokeWidth={1.7} aria-hidden />
            Tentar de novo
          </Button>
        )}
      </div>

      {/* O motivo fica sempre disponível ao leitor de tela, aberto ou não. */}
      <span id={id} className="sr-only">
        {legado.motivo}
      </span>

      {/* No celular o motivo abre dentro do próprio cartão, sem cobrir os vizinhos. */}
      {erro && aberto && celular && (
        <div className="mt-1 flex w-full flex-col gap-0.5 rounded-(--radius-9) bg-danger-soft px-2.5 py-2 text-danger">
          <span className="overline">Motivo do erro</span>
          <span className="text-[calc(12.5px*var(--text-scale))] break-words">{legado.motivo}</span>
        </div>
      )}
      {erro && aberto && !celular && <CartaoMotivo motivo={legado.motivo ?? ''} ancora={ancora} />}
    </div>
  )
}

function AvisoPausa() {
  return (
    <Alert variant="warning">
      <CircleAlert strokeWidth={1.7} aria-hidden />
      <AlertDescription>{avisoPausa}</AlertDescription>
    </Alert>
  )
}

// --- a linha da tabela ------------------------------------------------------

const colunasDaTabela = 9

function LinkDaFicha({ protocolo }: { protocolo: string }) {
  // O link se estica sobre a linha inteira; os controles do status ficam por cima (z-10).
  return (
    <a
      href="#"
      onClick={(event) => event.preventDefault()}
      className="body-strong underline-offset-2 after:absolute after:inset-0 hover:text-accent-strong hover:underline"
    >
      {protocolo}
    </a>
  )
}

function CelulaSituacao({ atendimento }: { atendimento: Atendimento }) {
  return (
    <span className="flex flex-col items-start gap-(--space-4)">
      <Badge tone={atendimento.situacao.tone}>{atendimento.situacao.label}</Badge>
      {atendimento.canal === 'phone' && <PhoneTag />}
    </span>
  )
}

function CelulaModulos({ modulos }: { modulos: string[] }) {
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

function TicketRow({
  atendimento,
  legado,
  perfil,
  aviso,
  onEnfileirar,
  onTentar,
}: {
  atendimento: Atendimento
  legado: Legado
  perfil: Perfil
  aviso: boolean
  onEnfileirar: () => void
  onTentar: () => void
}) {
  const isAdmin = perfil === 'admin'
  const mostraLegado = perfil !== 'atendente'
  const colunas = colunasDaTabela + (isAdmin ? 1 : 0) + (mostraLegado ? 1 : 0)
  return (
    <>
      <TableRow className={cn('relative', aviso && 'border-b-0')}>
        <TableCell className="mono-num caption whitespace-nowrap">
          <LinkDaFicha protocolo={atendimento.protocolo} />
        </TableCell>
        <TableCell className="mono-num caption whitespace-nowrap">
          {formatClosedAt(atendimento.encerradoEm)}
        </TableCell>
        <TableCell className="max-w-[120px]">
          <p className="truncate" title={atendimento.contato.nome}>
            {atendimento.contato.nome}
          </p>
          <p className="mono-num caption text-ink-faint">
            {formatPhone(atendimento.contato.telefone)}
          </p>
        </TableCell>
        <TableCell className="max-w-[110px] truncate" title={atendimento.orgao ?? undefined}>
          {atendimento.orgao ?? <Faint>Não cadastrado</Faint>}
        </TableCell>
        {isAdmin && <TableCell className="max-w-[110px] truncate">{atendimento.setor}</TableCell>}
        <TableCell className="max-w-[100px] truncate">
          {atendimento.responsavel ?? <Faint>—</Faint>}
        </TableCell>
        <TableCell className="max-w-[110px] truncate" title={atendimento.assunto ?? undefined}>
          {atendimento.assunto ?? <Faint>—</Faint>}
        </TableCell>
        <TableCell>
          <CelulaModulos modulos={atendimento.modulos} />
        </TableCell>
        <TableCell>
          <CelulaSituacao atendimento={atendimento} />
        </TableCell>
        {mostraLegado && (
          <TableCell>
            <StatusLegado
              atendimento={atendimento}
              legado={legado}
              onEnfileirar={onEnfileirar}
              onTentar={onTentar}
            />
          </TableCell>
        )}
      </TableRow>
      {aviso && (
        <TableRow className="relative">
          <TableCell colSpan={colunas} className="px-4 pt-0 pb-2.5 whitespace-normal">
            <AvisoPausa />
          </TableCell>
        </TableRow>
      )}
    </>
  )
}

// --- o cartão do celular ----------------------------------------------------

function TicketCard({
  atendimento,
  legado,
  perfil,
  aviso,
  onEnfileirar,
  onTentar,
}: {
  atendimento: Atendimento
  legado: Legado
  perfil: Perfil
  aviso: boolean
  onEnfileirar: () => void
  onTentar: () => void
}) {
  const mostraLegado = perfil !== 'atendente'
  return (
    <li className="relative flex flex-col gap-1 border-b border-line-soft px-4 py-3 last:border-0">
      <div className="flex items-center gap-2">
        <span className="mono-num body-strong text-accent-strong">
          <a
            href="#"
            onClick={(event) => event.preventDefault()}
            className="underline-offset-2 after:absolute after:inset-0 hover:underline"
          >
            {atendimento.protocolo}
          </a>
        </span>
        <span className="ml-auto flex items-center gap-1.5">
          {atendimento.canal === 'phone' && <PhoneTag />}
          <Badge tone={atendimento.situacao.tone}>{atendimento.situacao.label}</Badge>
        </span>
      </div>
      <p className="body-strong truncate">{atendimento.contato.nome}</p>
      <p className="caption text-ink-faint">
        <span className="mono-num">{formatPhone(atendimento.contato.telefone)}</span>
        {atendimento.orgao && ` · ${atendimento.orgao}`}
      </p>
      <div className="caption flex flex-wrap items-center gap-x-1.5 text-ink-faint">
        <span className="mono-num">{formatClosedAt(atendimento.encerradoEm)}</span>
        {atendimento.responsavel && <span>· {atendimento.responsavel}</span>}
        {perfil === 'admin' && <span>· {atendimento.setor}</span>}
      </div>
      {atendimento.assunto && <p className="body-sm line-clamp-2">{atendimento.assunto}</p>}
      {mostraLegado && (
        <div className="mt-1 flex flex-col gap-2 border-t border-line-soft pt-2">
          <StatusLegado
            atendimento={atendimento}
            legado={legado}
            onEnfileirar={onEnfileirar}
            onTentar={onTentar}
            celular
          />
          {aviso && <AvisoPausa />}
        </div>
      )}
    </li>
  )
}

// --- a tela -----------------------------------------------------------------

const nomesPerfil: Record<Perfil, string> = {
  admin: 'Administrador',
  supervisor: 'Supervisor do setor',
  atendente: 'Atendente',
}

export default function Prototype728() {
  const [tema] = useState<Tema>(temaInicial)
  const [perfil, setPerfil] = useState<Perfil>(perfilInicial)
  const [pausado, setPausado] = useState(pausadoInicial)
  const [list, setList] = useState<{ column: string; direction: 'asc' | 'desc' }>({
    column: 'data',
    direction: 'desc',
  })
  // O estado de cada linha vem "da API": o protótipo só troca o que a ação mudaria.
  const [estados, setEstados] = useState<Record<number, Legado>>(
    () =>
      Object.fromEntries(
        atendimentos.map((atendimento) => [atendimento.id, atendimento.legado]),
      ) as Record<number, Legado>,
  )
  const [avisoEm, setAvisoEm] = useState<number | null>(null)
  const isMobile = useIsMobile()

  useEffect(() => {
    document.documentElement.dataset.theme = tema === 'escuro' ? 'dark' : 'light'
  }, [tema])

  function enfileirar(id: number) {
    setAvisoEm(null)
    setEstados((atual) => ({ ...atual, [id]: { estado: 'na-fila' } }))
  }

  function tentarDeNovo(id: number) {
    if (pausado) {
      // 409 da fila pausada: nada muda e a linha mostra o caminho para retomar.
      setAvisoEm(id)
      return
    }
    setAvisoEm(null)
    setEstados((atual) => ({ ...atual, [id]: { estado: 'na-fila' } }))
  }

  const sortList = {
    ...list,
    toggleSort: (coluna: string) =>
      setList((atual) =>
        atual.column === coluna
          ? { ...atual, direction: atual.direction === 'asc' ? 'desc' : 'asc' }
          : { column: coluna, direction: 'asc' },
      ),
  }

  return (
    <>
      <Shell tema={tema} perfil={perfil}>
        <Topbar
          breadcrumb={perfil === 'admin' ? 'Todos os setores' : 'Suporte Sistemas'}
          title="Atendimentos"
        />
        <div className="flex min-h-0 w-full flex-1 flex-col gap-4 overflow-hidden px-4 py-4 md:px-[30px] md:py-[30px]">
          <Filters perfil={perfil} />
          <Card className="min-h-0 flex-1 gap-0 py-0">
            {isMobile ? (
              <div className="flex min-h-0 flex-1 flex-col">
                <ul aria-label="Atendimentos" className="min-h-0 flex-1 overflow-y-auto">
                  {atendimentos.map((atendimento) => (
                    <TicketCard
                      key={atendimento.id}
                      atendimento={atendimento}
                      legado={estados[atendimento.id]}
                      perfil={perfil}
                      aviso={avisoEm === atendimento.id}
                      onEnfileirar={() => enfileirar(atendimento.id)}
                      onTentar={() => tentarDeNovo(atendimento.id)}
                    />
                  ))}
                </ul>
              </div>
            ) : (
              <Table containerClassName="min-h-0 flex-1 overflow-y-auto">
                <TableHeader className="sticky top-0 z-10">
                  <TableRow>
                    <SortableTableHead label="Protocolo" column="protocolo" list={sortList} />
                    <SortableTableHead label="Data" column="data" list={sortList} />
                    <SortableTableHead label="Contato" column="contato" list={sortList} />
                    <SortableTableHead label="Órgão" column="orgao" list={sortList} />
                    {perfil === 'admin' && (
                      <SortableTableHead label="Setor" column="setor" list={sortList} />
                    )}
                    <SortableTableHead label="Responsável" column="responsavel" list={sortList} />
                    <SortableTableHead label="Assunto" column="assunto" list={sortList} />
                    <TableHead>Módulos</TableHead>
                    <SortableTableHead label="Situação" column="situacao" list={sortList} />
                    {perfil !== 'atendente' && (
                      <TableHead className="w-[150px] whitespace-normal align-bottom">
                        Status no legado
                      </TableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {atendimentos.map((atendimento) => (
                    <TicketRow
                      key={atendimento.id}
                      atendimento={atendimento}
                      legado={estados[atendimento.id]}
                      perfil={perfil}
                      aviso={avisoEm === atendimento.id}
                      onEnfileirar={() => enfileirar(atendimento.id)}
                      onTentar={() => tentarDeNovo(atendimento.id)}
                    />
                  ))}
                </TableBody>
              </Table>
            )}
            <Pagination
              page={1}
              pageSize={20}
              total={312}
              noun={['chamado', 'chamados']}
              onPage={() => undefined}
            />
          </Card>
        </div>
      </Shell>

      {!captura && (
        <div className="fixed bottom-3 left-1/2 z-[80] flex max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-lg border border-line bg-card p-2 text-xs shadow-lg">
          <strong>Protótipo #728 · spec #722</strong>
          <label className="flex items-center gap-1">
            Perfil
            <select
              aria-label="Perfil"
              className="rounded-(--radius-7) border border-line bg-card px-1.5 py-1"
              value={perfil}
              onChange={(event) => {
                setPerfil(event.target.value as Perfil)
                setAvisoEm(null)
              }}
            >
              {(Object.keys(nomesPerfil) as Perfil[]).map((chave) => (
                <option key={chave} value={chave}>
                  {nomesPerfil[chave]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1">
            <input
              type="checkbox"
              checked={pausado}
              onChange={(event) => {
                setPausado(event.target.checked)
                setAvisoEm(null)
              }}
            />
            Fila pausada
          </label>
          <label className="flex items-center gap-1">
            Tema
            <select
              aria-label="Tema"
              className="rounded-(--radius-7) border border-line bg-card px-1.5 py-1"
              value={temaInicial}
              onChange={(event) => trocarParam({ tema: event.target.value })}
            >
              <option value="claro">Claro</option>
              <option value="escuro">Escuro</option>
            </select>
          </label>
          <span className="basis-full text-center text-ink-faint">
            Uma proposta. Passe o mouse, clique ou chegue pelo teclado no “Erro” para ver o motivo.
            Com a fila pausada, “Tentar de novo” mostra o aviso.
          </span>
        </div>
      )}
    </>
  )
}
