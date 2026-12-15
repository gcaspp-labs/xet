// PROTÓTIPO #886 — descartável, não vai para a main.
// Coluna "Status no legado" da lista de Atendimentos: três versões para não empilhar
// etiqueta e botões um embaixo do outro, com o detalhe (nº no legado, data, quem marcou)
// saindo da célula e aparecendo ao passar o mouse / focar / clicar na etiqueta; no celular,
// ao tocar nela. O motivo do Erro continua como hoje.
// Ver: https://github.com/gcaspp-labs/xet/issues/886
//
// Parâmetros: ?prototype=886&variant=A|B|C&modo=celular&tema=claro|escuro&captura=1
// Dados fictícios (o repositório é público).
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Ellipsis,
  Funnel,
  ListPlus,
  RotateCcw,
  Search,
  Undo2,
} from 'lucide-react'
import { type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useIsMobile } from '@/hooks/use-mobile'
import { cn } from '@/lib/utils'

// --- parâmetros -------------------------------------------------------------

type Variant = 'A' | 'B' | 'C'
type Tema = 'claro' | 'escuro'

const params = new URLSearchParams(window.location.search)
const captura = params.get('captura') === '1'
const tema = (params.get('tema') ?? 'claro') as Tema
const modoCelular = params.get('modo') === 'celular'

if (typeof document !== 'undefined') {
  document.documentElement.dataset.theme = tema === 'escuro' ? 'dark' : 'light'
  document.title = 'Protótipo #886 — Status no legado'
}

const variants: Record<Variant, string> = {
  A: 'Etiqueta + menu ⋯',
  B: 'Etiqueta + ícones de ação',
  C: 'Etiqueta + botões lado a lado',
}

// --- dados fictícios --------------------------------------------------------

type State = 'notSent' | 'queued' | 'sending' | 'launched' | 'manual' | 'failed' | 'notApplicable'

const stateMeta: Record<State, { label: string; tone: 'neutral' | 'warning' | 'success' | 'danger' }> = {
  notSent: { label: 'Não enviado', tone: 'neutral' },
  queued: { label: 'Na fila', tone: 'neutral' },
  sending: { label: 'Enviando', tone: 'warning' },
  launched: { label: 'Lançado', tone: 'success' },
  manual: { label: 'Lançado manualmente', tone: 'success' },
  failed: { label: 'Erro', tone: 'danger' },
  notApplicable: { label: 'Não se aplica', tone: 'neutral' },
}

type FakeTicket = {
  id: number
  protocol: string
  closedAt: string
  contact: string
  phone: string
  organization: string
  municipality: string
  sector: string
  assignee: string
  subject: string
  modules: string[]
  situation: 'resolved' | 'cancelled'
  state: State
  legacyNumber?: string
  launchedAt?: string
  markedBy?: string
  markedAt?: string
  errorReason?: string
  canManage?: boolean
  canRetry?: boolean
}

const tickets: FakeTicket[] = [
  {
    id: 1,
    protocol: '2026-000512',
    closedAt: 'Hoje 14:10',
    contact: 'Maria Aparecida dos Santos',
    phone: '(11) 99999-0012',
    organization: 'Prefeitura de Campinas',
    municipality: 'Campinas',
    sector: 'IPTU',
    assignee: 'Carla Mendes',
    subject: 'Guia de IPTU 2026',
    modules: ['IPTU'],
    situation: 'resolved',
    state: 'launched',
    legacyNumber: '88231',
    launchedAt: 'Hoje 14:23',
  },
  {
    id: 2,
    protocol: '2026-000511',
    closedAt: 'Hoje 10:58',
    contact: 'João Batista Oliveira',
    phone: '(15) 99999-0011',
    organization: 'Câmara Municipal de Sorocaba',
    municipality: 'Sorocaba',
    sector: 'Atendimento',
    assignee: 'Ana Souza',
    subject: 'Certidão negativa',
    modules: ['Dívida Ativa'],
    situation: 'resolved',
    state: 'manual',
    legacyNumber: '88230',
    markedBy: 'Ana Souza',
    markedAt: 'Hoje 11:07',
    canManage: true,
  },
  {
    id: 3,
    protocol: '2026-000510',
    closedAt: 'Hoje 10:42',
    contact: 'Luciana Ferreira Lima',
    phone: '(11) 99999-0010',
    organization: 'Prefeitura de Jundiaí',
    municipality: 'Jundiaí',
    sector: 'ISS',
    assignee: 'Carla Mendes',
    subject: 'Emissão de nota fiscal',
    modules: [],
    situation: 'cancelled',
    state: 'failed',
    errorReason: 'Sessão do legado expirou antes de confirmar o lançamento.',
    canManage: true,
    canRetry: true,
  },
  {
    id: 4,
    protocol: '2026-000509',
    closedAt: 'Hoje 10:15',
    contact: 'Pedro Henrique Alves',
    phone: '(19) 99999-0009',
    organization: 'Prefeitura de Campinas',
    municipality: 'Campinas',
    sector: 'IPTU',
    assignee: 'Bruno Lima',
    subject: 'Parcelamento de débito',
    modules: [],
    situation: 'resolved',
    state: 'notSent',
    canManage: true,
  },
  {
    id: 5,
    protocol: '2026-000508',
    closedAt: 'Hoje 09:50',
    contact: 'Fernanda Costa Ribeiro',
    phone: '(15) 99999-0008',
    organization: 'Prefeitura de Sorocaba',
    municipality: 'Sorocaba',
    sector: 'Alvará',
    assignee: 'Ana Souza',
    subject: 'Renovação de alvará',
    modules: [],
    situation: 'resolved',
    state: 'queued',
    canManage: true,
  },
  {
    id: 6,
    protocol: '2026-000507',
    closedAt: 'Hoje 09:33',
    contact: 'Marcos Vinícius Souza',
    phone: '(19) 99999-0007',
    organization: 'Câmara Municipal de Campinas',
    municipality: 'Campinas',
    sector: 'RH',
    assignee: 'Bruno Lima',
    subject: 'Cadastro de servidor',
    modules: [],
    situation: 'resolved',
    state: 'sending',
    canManage: true,
  },
  {
    id: 7,
    protocol: '2026-000506',
    closedAt: 'Hoje 09:12',
    contact: 'Juliana Martins',
    phone: '(11) 99999-0006',
    organization: 'Prefeitura de Jundiaí',
    municipality: 'Jundiaí',
    sector: 'Educação',
    assignee: 'Carla Mendes',
    subject: 'Matrícula escolar',
    modules: [],
    situation: 'resolved',
    state: 'notApplicable',
    canManage: true,
  },
  {
    id: 8,
    protocol: '2026-000505',
    closedAt: '12/12/2026 16:40',
    contact: 'Rafael Gomes Pereira',
    phone: '(15) 99999-0005',
    organization: 'Prefeitura de Sorocaba',
    municipality: 'Sorocaba',
    sector: 'IPTU',
    assignee: 'Ana Souza',
    subject: 'Isenção de IPTU',
    modules: ['IPTU'],
    situation: 'resolved',
    state: 'manual',
    markedBy: 'Bruno Lima',
    markedAt: '12/12/2026 16:52',
    canManage: true,
  },
  {
    id: 9,
    protocol: '2026-000504',
    closedAt: '12/12/2026 15:20',
    contact: 'Camila Rodrigues',
    phone: '(19) 99999-0004',
    organization: 'Prefeitura de Campinas',
    municipality: 'Campinas',
    sector: 'Saúde',
    assignee: 'Carla Mendes',
    subject: 'Agendamento de consulta',
    modules: [],
    situation: 'resolved',
    state: 'failed',
    errorReason: 'Protocolo não aceito pelo legado (código 405).',
    canManage: true,
    canRetry: false,
  },
  {
    id: 10,
    protocol: '2026-000503',
    closedAt: '12/12/2026 14:05',
    contact: 'Thiago Nunes',
    phone: '(15) 99999-0003',
    organization: 'Câmara Municipal de Sorocaba',
    municipality: 'Sorocaba',
    sector: 'Compras',
    assignee: 'Bruno Lima',
    subject: 'Dúvida sobre licitação',
    modules: [],
    situation: 'resolved',
    state: 'launched',
    legacyNumber: '88200',
    launchedAt: '12/12/2026 16:40',
  },
  {
    id: 11,
    protocol: '2026-000502',
    closedAt: '11/12/2026 17:02',
    contact: 'Patrícia Almeida',
    phone: '(11) 99999-0002',
    organization: 'Prefeitura de Jundiaí',
    municipality: 'Jundiaí',
    sector: 'Tributos',
    assignee: 'Ana Souza',
    subject: 'Dúvida sobre boleto',
    modules: [],
    situation: 'resolved',
    state: 'notSent',
    canManage: false,
  },
  {
    id: 12,
    protocol: '2026-000501',
    closedAt: '11/12/2026 10:10',
    contact: 'Eduardo Santos',
    phone: '(19) 99999-0001',
    organization: 'Prefeitura de Campinas',
    municipality: 'Campinas',
    sector: 'IPTU',
    assignee: 'Carla Mendes',
    subject: 'Restituição de pagamento',
    modules: [],
    situation: 'resolved',
    state: 'manual',
    legacyNumber: '88180',
    markedBy: 'Carla Mendes',
    markedAt: '11/12/2026 10:22',
    canManage: false,
  },
  {
    id: 13,
    protocol: '2026-000500',
    closedAt: '10/12/2026 16:30',
    contact: 'Roberta Silva',
    phone: '(11) 99999-0013',
    organization: 'Prefeitura de Jundiaí',
    municipality: 'Jundiaí',
    sector: 'Educação',
    assignee: 'Carla Mendes',
    subject: 'Transferência de aluno',
    modules: [],
    situation: 'resolved',
    state: 'launched',
    legacyNumber: '88176',
    launchedAt: '10/12/2026 16:44',
  },
  {
    id: 14,
    protocol: '2026-000499',
    closedAt: '10/12/2026 15:12',
    contact: 'Sérgio Ramos',
    phone: '(15) 99999-0014',
    organization: 'Câmara Municipal de Sorocaba',
    municipality: 'Sorocaba',
    sector: 'Compras',
    assignee: 'Bruno Lima',
    subject: 'Cadastro de fornecedor',
    modules: [],
    situation: 'resolved',
    state: 'notSent',
    canManage: true,
  },
  {
    id: 15,
    protocol: '2026-000498',
    closedAt: '10/12/2026 11:05',
    contact: 'Vanessa Lopes',
    phone: '(19) 99999-0015',
    organization: 'Prefeitura de Campinas',
    municipality: 'Campinas',
    sector: 'ISS',
    assignee: 'Ana Souza',
    subject: 'Dúvida sobre alíquota',
    modules: [],
    situation: 'resolved',
    state: 'failed',
    errorReason: 'Tempo esgotado ao conectar com o legado.',
    canManage: true,
    canRetry: true,
  },
  {
    id: 16,
    protocol: '2026-000497',
    closedAt: '10/12/2026 09:40',
    contact: 'Diego Fernandes',
    phone: '(11) 99999-0016',
    organization: 'Prefeitura de Sorocaba',
    municipality: 'Sorocaba',
    sector: 'IPTU',
    assignee: 'Carla Mendes',
    subject: 'Segunda via de guia',
    modules: ['IPTU'],
    situation: 'resolved',
    state: 'manual',
    legacyNumber: '88160',
    markedBy: 'Ana Souza',
    markedAt: '10/12/2026 09:58',
    canManage: true,
  },
  {
    id: 17,
    protocol: '2026-000496',
    closedAt: '09/12/2026 17:22',
    contact: 'Aline Costa',
    phone: '(19) 99999-0017',
    organization: 'Prefeitura de Campinas',
    municipality: 'Campinas',
    sector: 'Saúde',
    assignee: 'Bruno Lima',
    subject: 'Cartão de vacinação',
    modules: [],
    situation: 'resolved',
    state: 'launched',
    legacyNumber: '88154',
    launchedAt: '09/12/2026 17:35',
  },
  {
    id: 18,
    protocol: '2026-000495',
    closedAt: '09/12/2026 14:48',
    contact: 'Paulo Henrique',
    phone: '(15) 99999-0018',
    organization: 'Câmara Municipal de Sorocaba',
    municipality: 'Sorocaba',
    sector: 'Atendimento',
    assignee: 'Ana Souza',
    subject: 'Reclamação de atendimento',
    modules: [],
    situation: 'cancelled',
    state: 'notApplicable',
    canManage: true,
  },
]

// --- ações do protótipo -----------------------------------------------------

type ActionKey = 'queue' | 'retry' | 'manual' | 'undo'

type CellAction = {
  key: ActionKey
  label: string
  icon: typeof ListPlus
  variant?: 'outline' | 'ghost'
}

function actionsFor(ticket: FakeTicket): CellAction[] {
  const canManage = ticket.canManage !== false
  const actions: CellAction[] = []
  if (ticket.state === 'notSent' && canManage) {
    actions.push({ key: 'queue', label: 'Colocar na fila', icon: ListPlus, variant: 'outline' })
  }
  if (ticket.state === 'failed' && ticket.canRetry !== false) {
    actions.push({ key: 'retry', label: 'Tentar de novo', icon: RotateCcw, variant: 'outline' })
  }
  if ((ticket.state === 'notSent' || ticket.state === 'failed') && canManage) {
    actions.push({ key: 'manual', label: 'Lançado manualmente', icon: CircleCheck, variant: 'outline' })
  }
  if (ticket.state === 'manual' && canManage) {
    actions.push({ key: 'undo', label: 'Desfazer', icon: Undo2, variant: 'ghost' })
  }
  return actions
}

function runPrototypeAction(label: string) {
  toast(`Protótipo: "${label}" não é executado aqui.`)
}

// --- detalhe (mesmo cartão do motivo do Erro) -------------------------------

const cardWidth = 320

type Anchor = { top: number; right: number }

function FloatingCard({
  title,
  anchor,
  children,
}: {
  title: string
  anchor: Anchor
  children: ReactNode
}) {
  const width = Math.min(cardWidth, window.innerWidth - 24)
  const left = Math.max(12, Math.min(anchor.right - width, window.innerWidth - width - 12))
  const card = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState<number | null>(null)

  useLayoutEffect(() => {
    if (card.current) {
      setHeight(card.current.offsetHeight)
    }
  }, [children, width])

  const maxHeight = window.innerHeight - 24
  const top =
    height === null
      ? anchor.top + 4
      : Math.max(12, Math.min(anchor.top + 4, window.innerHeight - height - 12))

  return createPortal(
    <div
      ref={card}
      aria-hidden
      data-detail-card
      className="fixed z-[70] flex flex-col gap-1 overflow-y-auto rounded-(--radius-12) border border-line bg-card p-3 shadow-lg"
      style={{ top, left, width, maxHeight }}
    >
      <p className="overline text-ink-faint">{title}</p>
      <div className="flex flex-col gap-0.5 text-[calc(12.5px*var(--text-scale))]">{children}</div>
    </div>,
    document.body,
  )
}

function LaunchDetailBody({ ticket }: { ticket: FakeTicket }) {
  const launched = ticket.state === 'launched'
  const number = launched ? ticket.legacyNumber : ticket.legacyNumber
  const when = launched ? ticket.launchedAt : ticket.markedAt
  return (
    <>
      {number && (
        <p>
          <span className="text-ink-soft">nº</span> <span className="mono-num">{number}</span>
        </p>
      )}
      {!launched && ticket.markedBy && (
        <p>
          Marcado por <span className="font-medium">{ticket.markedBy}</span>
        </p>
      )}
      {when && <p className="mono-num text-ink-soft">{when}</p>}
    </>
  )
}

function detailSrText(ticket: FakeTicket) {
  if (ticket.state === 'launched') {
    return `Lançado no legado. ${ticket.legacyNumber ? `nº ${ticket.legacyNumber}. ` : ''}${ticket.launchedAt}.`
  }
  if (ticket.state === 'manual') {
    return [
      'Lançado manualmente no legado.',
      ticket.legacyNumber && `nº ${ticket.legacyNumber}.`,
      ticket.markedBy && `Marcado por ${ticket.markedBy}.`,
      ticket.markedAt,
    ]
      .filter(Boolean)
      .join(' ')
  }
  return ''
}

function hasDetail(ticket: FakeTicket) {
  return ticket.state === 'launched' || ticket.state === 'manual'
}

// Abre/fecha o detalhe do mesmo jeito que o motivo do Erro hoje: mouse entra/abre, sai/fecha,
// foco abre, blur para fora fecha, clique abre, clique fora fecha, Esc fecha, rolagem reposiciona.
function useLegacyDetail(ticket: FakeTicket) {
  const [open, setOpen] = useState(false)
  const [anchor, setAnchor] = useState<Anchor | null>(null)
  const cell = useRef<HTMLDivElement>(null)
  const detailId = useId()
  const interactive = hasDetail(ticket) || ticket.state === 'failed'

  function locate() {
    const rect = cell.current?.getBoundingClientRect()
    if (rect) {
      setAnchor({ top: rect.bottom, right: rect.right })
    }
  }

  function show() {
    locate()
    setOpen(true)
  }

  useEffect(() => {
    if (!open) {
      return
    }
    const outside = (event: Event) => {
      if (!cell.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', key)
    window.addEventListener('scroll', locate, true)
    window.addEventListener('resize', locate)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', key)
      window.removeEventListener('scroll', locate, true)
      window.removeEventListener('resize', locate)
    }
  }, [open])

  return { open, setOpen, anchor, cell, detailId, interactive, show }
}

function MobileLabel({ mobile }: { mobile?: boolean }) {
  return mobile ? <span className="caption shrink-0 text-ink-faint">No legado</span> : null
}

function BadgeButton({
  ticket,
  detail,
  open,
  show,
  setOpen,
  mobile,
}: {
  ticket: FakeTicket
  detail: ReturnType<typeof useLegacyDetail>
  open: boolean
  show: () => void
  setOpen: (open: boolean) => void
  mobile?: boolean
}) {
  const meta = stateMeta[ticket.state]
  if (!detail.interactive) {
    return <Badge tone={meta.tone}>{meta.label}</Badge>
  }
  const failed = ticket.state === 'failed'
  const ariaLabel = failed
    ? 'Erro no lançamento no legado, ver motivo'
    : ticket.state === 'manual'
      ? 'Lançado manualmente no legado, ver detalhes'
      : 'Lançado no legado, ver detalhes'
  return (
    <button
      type="button"
      data-badge={ticket.state}
      aria-describedby={detail.detailId}
      aria-expanded={open}
      aria-label={ariaLabel}
      onClick={mobile ? () => (open ? setOpen(false) : show()) : show}
      onMouseEnter={mobile ? undefined : show}
      onMouseLeave={mobile ? undefined : () => setOpen(false)}
      onFocus={mobile ? undefined : show}
      onBlur={
        mobile
          ? undefined
          : (event) => {
              if (!detail.cell.current?.contains(event.relatedTarget as Node | null)) {
                setOpen(false)
              }
            }
      }
      className="cursor-pointer rounded-(--radius-pill) outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <Badge tone={meta.tone}>{meta.label}</Badge>
    </button>
  )
}

function BadgeDetail({
  ticket,
  detail,
  mobile,
}: {
  ticket: FakeTicket
  detail: ReturnType<typeof useLegacyDetail>
  mobile: boolean
}) {
  const { open, anchor, detailId } = detail
  const failed = ticket.state === 'failed'
  if (!detail.interactive) {
    return null
  }
  if (failed) {
    const reason = ticket.errorReason ?? 'O lançamento falhou. Tente de novo.'
    return (
      <>
        <span id={detailId} className="sr-only">
          {reason}
        </span>
        {open && mobile && (
          <div
            aria-hidden
            className="mt-1 flex w-full flex-col gap-0.5 rounded-(--radius-9) bg-danger-soft px-2.5 py-2 text-danger"
          >
            <span className="overline">Motivo do erro</span>
            <span className="text-[calc(12.5px*var(--text-scale))] break-words">{reason}</span>
          </div>
        )}
        {open && !mobile && anchor && (
          <FloatingCard title="Motivo do erro" anchor={anchor}>
            <p className="break-words">{reason}</p>
          </FloatingCard>
        )}
      </>
    )
  }
  return (
    <>
      <span id={detailId} className="sr-only">
        {detailSrText(ticket)}
      </span>
      {open && mobile && (
        <div
          aria-hidden
          data-inline-detail
          className="mt-1 flex w-full flex-col gap-0.5 rounded-(--radius-9) bg-success-soft px-2.5 py-2 text-success"
        >
          <span className="overline">Lançamento no legado</span>
          <div className="flex flex-col gap-0.5 text-[calc(12.5px*var(--text-scale))]">
            <LaunchDetailBody ticket={ticket} />
          </div>
        </div>
      )}
      {open && !mobile && anchor && (
        <FloatingCard title="Lançamento no legado" anchor={anchor}>
          <LaunchDetailBody ticket={ticket} />
        </FloatingCard>
      )}
    </>
  )
}

// --- versão A: etiqueta + menu ⋯ -------------------------------------------

function VariantACell({ ticket, mobile }: { ticket: FakeTicket; mobile?: boolean }) {
  const detail = useLegacyDetail(ticket)
  const actions = actionsFor(ticket)
  return (
    <div ref={detail.cell} className="relative flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-1">
        <MobileLabel mobile={mobile} />
        <BadgeButton
          ticket={ticket}
          detail={detail}
          open={detail.open}
          show={detail.show}
          setOpen={detail.setOpen}
          mobile={mobile}
        />
        {actions.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Ações do status no legado"
                  data-actions-menu
                />
              }
            >
              <Ellipsis strokeWidth={1.7} aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-48">
              {actions.map((action) => (
                <DropdownMenuItem key={action.key} onClick={() => runPrototypeAction(action.label)}>
                  <action.icon strokeWidth={1.7} aria-hidden />
                  {action.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      <BadgeDetail ticket={ticket} detail={detail} mobile={Boolean(mobile)} />
    </div>
  )
}

// --- versão B: etiqueta + ícones de ação ------------------------------------

function VariantBCell({ ticket, mobile }: { ticket: FakeTicket; mobile?: boolean }) {
  const detail = useLegacyDetail(ticket)
  const actions = actionsFor(ticket)
  return (
    <div ref={detail.cell} className="relative flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-1">
        <MobileLabel mobile={mobile} />
        <BadgeButton
          ticket={ticket}
          detail={detail}
          open={detail.open}
          show={detail.show}
          setOpen={detail.setOpen}
          mobile={mobile}
        />
        {actions.map((action) => (
          <Tooltip key={action.key}>
            <TooltipTrigger
              delay={0}
              render={
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={action.label}
                  data-action={action.key}
                  onClick={() => runPrototypeAction(action.label)}
                />
              }
            >
              <action.icon strokeWidth={1.7} aria-hidden />
            </TooltipTrigger>
            <TooltipContent side="top">{action.label}</TooltipContent>
          </Tooltip>
        ))}
      </div>
      <BadgeDetail ticket={ticket} detail={detail} mobile={Boolean(mobile)} />
    </div>
  )
}

// --- versão C: etiqueta em cima, botões de texto lado a lado ----------------

function VariantCCell({ ticket, mobile }: { ticket: FakeTicket; mobile?: boolean }) {
  const detail = useLegacyDetail(ticket)
  const actions = actionsFor(ticket)
  return (
    <div ref={detail.cell} className="relative flex flex-col items-start gap-1.5">
      <div className="flex flex-wrap items-center gap-1">
        <MobileLabel mobile={mobile} />
        <BadgeButton
          ticket={ticket}
          detail={detail}
          open={detail.open}
          show={detail.show}
          setOpen={detail.setOpen}
          mobile={mobile}
        />
      </div>
      {actions.length > 0 && (
        <div className="flex flex-nowrap items-center gap-1.5">
          {actions.map((action) => (
            <Button
              key={action.key}
              size="sm"
              variant={action.variant ?? 'outline'}
              aria-label={action.label}
              data-action={action.key}
              onClick={() => runPrototypeAction(action.label)}
            >
              <action.icon strokeWidth={1.7} aria-hidden />
              {action.label}
            </Button>
          ))}
        </div>
      )}
      <BadgeDetail ticket={ticket} detail={detail} mobile={Boolean(mobile)} />
    </div>
  )
}

function VariantCell({
  variant,
  ticket,
  mobile,
}: {
  variant: Variant
  ticket: FakeTicket
  mobile?: boolean
}) {
  if (variant === 'B') {
    return <VariantBCell ticket={ticket} mobile={mobile} />
  }
  if (variant === 'C') {
    return <VariantCCell ticket={ticket} mobile={mobile} />
  }
  return <VariantACell ticket={ticket} mobile={mobile} />
}

// --- tela -------------------------------------------------------------------

const columnLabels = [
  'Protocolo',
  'Data',
  'Contato',
  'Órgão',
  'Setor',
  'Responsável',
  'Assunto',
  'Módulos',
  'Situação',
  'Status no legado',
]

function FilterHead({ label, align }: { label: string; align?: 'end' }) {
  return (
    <TableHead className={align === 'end' ? 'text-right' : undefined}>
      <span
        className={cn(
          'table-head -ml-2 inline-flex items-center gap-1 rounded-(--radius-7) px-2 py-1 text-ink-soft',
          align === 'end' && 'ml-0 mr-[-8px]',
        )}
      >
        {label}
        <Funnel strokeWidth={1.7} aria-hidden className="size-[13px] text-ink-faint" />
      </span>
    </TableHead>
  )
}

function TicketsTable({ variant }: { variant: Variant }) {
  return (
    <Card className="min-h-0 flex-1 gap-0 py-0">
      <Table containerClassName="min-h-0 flex-1 overflow-y-auto">
        <TableHeader className="sticky top-0 z-10 in-data-[contrast=high]:bg-background">
          <TableRow>
            {columnLabels.map((label) => (
              <FilterHead key={label} label={label} align={label === 'Status no legado' ? 'end' : undefined} />
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {tickets.map((ticket) => (
            <TableRow key={ticket.id} className="relative" data-protocol={ticket.protocol}>
              <TableCell className="mono-num caption whitespace-nowrap">
                <a
                  href="#"
                  onClick={(event) => event.preventDefault()}
                  className="body-strong underline-offset-2 after:absolute after:inset-0 hover:text-accent-strong hover:underline"
                >
                  {ticket.protocol}
                </a>
              </TableCell>
              <TableCell className="mono-num caption whitespace-nowrap">{ticket.closedAt}</TableCell>
              <TableCell className="max-w-[120px]">
                <p className="truncate" title={ticket.contact}>
                  {ticket.contact}
                </p>
                <p className="mono-num caption text-ink-faint">{ticket.phone}</p>
              </TableCell>
              <TableCell className="max-w-[110px] truncate" title={ticket.organization}>
                {ticket.organization}
              </TableCell>
              <TableCell className="max-w-[110px] truncate" title={ticket.sector}>
                {ticket.sector}
              </TableCell>
              <TableCell className="max-w-[100px] truncate" title={ticket.assignee}>
                {ticket.assignee}
              </TableCell>
              <TableCell className="max-w-[110px] truncate" title={ticket.subject}>
                {ticket.subject}
              </TableCell>
              <TableCell>
                {ticket.modules.length > 0 ? (
                  <span className="flex max-w-[105px] flex-col gap-(--space-4)">
                    {ticket.modules.map((module) => (
                      <Badge key={module} variant="tag" className="block max-w-full truncate">
                        {module}
                      </Badge>
                    ))}
                  </span>
                ) : (
                  <span className="text-ink-faint">—</span>
                )}
              </TableCell>
              <TableCell>
                <Badge tone={ticket.situation === 'cancelled' ? 'danger' : 'neutral'}>
                  {ticket.situation === 'cancelled' ? 'Cancelado' : 'Resolvido'}
                </Badge>
              </TableCell>
              <TableCell className="align-top">
                <VariantCell variant={variant} ticket={ticket} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  )
}

function TicketsCards({ variant }: { variant: Variant }) {
  return (
    <Card className="min-h-0 flex-1 gap-0 overflow-y-auto py-0">
      <ul aria-label="Atendimentos">
        {tickets.map((ticket) => (
          <li
            key={ticket.id}
            className="relative flex flex-col gap-1 border-b border-line-soft px-4 py-3 last:border-0"
            data-protocol={ticket.protocol}
          >
            <div className="flex items-center gap-2">
              <a
                href="#"
                onClick={(event) => event.preventDefault()}
                className="mono-num body-strong text-accent-strong underline-offset-2 after:absolute after:inset-0 hover:underline"
              >
                {ticket.protocol}
              </a>
              <span className="ml-auto flex items-center gap-1.5">
                <Badge tone={ticket.situation === 'cancelled' ? 'danger' : 'neutral'}>
                  {ticket.situation === 'cancelled' ? 'Cancelado' : 'Resolvido'}
                </Badge>
              </span>
            </div>
            <p className="body-strong truncate">{ticket.contact}</p>
            <p className="caption text-ink-faint">
              <span className="mono-num">{ticket.phone}</span>
              {` · ${ticket.organization} · ${ticket.municipality}`}
            </p>
            <div className="caption flex flex-wrap items-center gap-x-1.5 text-ink-faint">
              <span className="mono-num">{ticket.closedAt}</span>
              <span>· {ticket.assignee}</span>
              <span>· {ticket.sector}</span>
            </div>
            <p className="body-sm">{ticket.subject}</p>
            <div className="mt-1 flex flex-col gap-2 border-t border-line-soft pt-2">
              <VariantCell variant={variant} ticket={ticket} mobile />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function PrototypeSwitcher({ variant, onChange }: { variant: Variant; onChange: (v: Variant) => void }) {
  if (captura) {
    return null
  }
  const order: Variant[] = ['A', 'B', 'C']
  const index = order.indexOf(variant)
  const cycle = (delta: number) => {
    const next = order[(index + delta + order.length) % order.length]
    onChange(next)
  }
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target?.matches('input, textarea, [contenteditable]')) {
        return
      }
      if (event.key === 'ArrowLeft') {
        onChange(order[(order.indexOf(variant) - 1 + order.length) % order.length])
      }
      if (event.key === 'ArrowRight') {
        onChange(order[(order.indexOf(variant) + 1) % order.length])
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [variant, onChange])
  return (
    <div className="fixed bottom-5 left-1/2 z-[100] flex -translate-x-1/2 items-center gap-1 rounded-full bg-foreground px-1.5 py-1.5 text-background shadow-lg">
      <button
        type="button"
        aria-label="Versão anterior"
        onClick={() => cycle(-1)}
        className="grid size-8 place-items-center rounded-full hover:bg-background/15"
      >
        <ChevronLeft strokeWidth={1.7} className="size-4" />
      </button>
      <span className="min-w-56 px-2 text-center text-xs font-medium">
        {variant} · {variants[variant]}
      </span>
      <button
        type="button"
        aria-label="Próxima versão"
        onClick={() => cycle(1)}
        className="grid size-8 place-items-center rounded-full hover:bg-background/15"
      >
        <ChevronRight strokeWidth={1.7} className="size-4" />
      </button>
    </div>
  )
}

const sidebarItems = ['Atendimentos', 'Chamados', 'Dashboard', 'Contatos', 'Órgãos', 'Módulos', 'Assuntos', 'Setores']

export default function Prototype886() {
  const initial = (params.get('variant')?.toUpperCase() as Variant) || 'A'
  const [variant, setVariant] = useState<Variant>(['A', 'B', 'C'].includes(initial) ? initial : 'A')
  const isMobile = useIsMobile()
  const mobile = isMobile || modoCelular

  function changeVariant(next: Variant) {
    setVariant(next)
    const url = new URL(window.location.href)
    url.searchParams.set('variant', next)
    window.history.replaceState(null, '', url.toString())
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background text-foreground">
      <header className="flex h-(--header-height) shrink-0 items-center gap-3 border-b border-line bg-card px-4">
        <div>
          <p className="label font-semibold">GCASPP</p>
          <p className="caption text-ink-faint">Central de Atendimento</p>
        </div>
      </header>
      <div className="flex min-h-0 flex-1">
        {!mobile && (
          <aside className="flex w-(--sidebar-width) shrink-0 flex-col gap-0.5 border-r border-line bg-sidebar p-2">
            {sidebarItems.map((item) => (
              <span
                key={item}
                className={cn(
                  'rounded-(--radius-7) px-2.5 py-1.5 body-sm',
                  item === 'Atendimentos'
                    ? 'bg-sidebar-accent font-medium text-sidebar-accent-foreground'
                    : 'text-sidebar-foreground',
                )}
              >
                {item}
              </span>
            ))}
          </aside>
        )}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <header className="shrink-0 border-b border-line-soft bg-background">
            <div className="flex flex-wrap items-center gap-3 px-4 py-3 md:px-[30px]">
              <div className="min-w-0 flex-1">
                <h1 className="title-page truncate">Atendimentos</h1>
              </div>
              <Button>
                <CircleCheck strokeWidth={1.7} aria-hidden />
                Novo atendimento
              </Button>
            </div>
          </header>
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden px-4 py-4 md:px-[30px] md:py-[30px]">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full max-w-[260px]">
                <Search
                  strokeWidth={1.7}
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 left-2.5 size-[15px] -translate-y-1/2 text-ink-faint"
                />
                <Input
                  readOnly
                  className="pl-8"
                  placeholder="Protocolo, contato, telefone, órgão ou texto"
                  aria-label="Buscar chamados"
                />
              </div>
              {mobile && (
                <Button variant="outline" size="sm">
                  Filtros
                  <ChevronDown strokeWidth={1.7} aria-hidden />
                </Button>
              )}
            </div>
            {mobile ? <TicketsCards variant={variant} /> : <TicketsTable variant={variant} />}
          </div>
        </div>
      </div>
      <PrototypeSwitcher variant={variant} onChange={changeVariant} />
    </div>
  )
}
