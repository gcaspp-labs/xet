import { useQueries, useQueryClient } from '@tanstack/react-query'
import {
  ArrowRightLeft,
  Ban,
  CircleAlert,
  CircleCheck,
  CirclePause,
  CirclePlay,
  Inbox,
  Merge,
  MoreHorizontal,
  Plus,
  MessagesSquare,
  Undo2,
  UserCheck,
  UserRoundCog,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { NavLink, useLocation, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { CancelSheet } from '@/components/CancelSheet'
import { ClosingSheet } from '@/components/ClosingSheet'
import { ContactAvatar } from '@/components/ContactAvatar'
import { ContactHistoryTab } from '@/components/ContactHistoryTab'
import { ContactPhotoButton } from '@/components/ContactPhoto'
import { RegisterContactSheet } from '@/components/ContactSheet'
import { MergeIntoClosedSheet } from '@/components/MergeIntoClosedSheet'
import { PhoneCopy } from '@/components/PhoneCopy'
import { NewConversationSheet } from '@/components/NewConversationSheet'
import { PendingSheet } from '@/components/PendingSheet'
import { CancelQueueButton, CancelQueueConfirm } from '@/components/QueueCancel'
import { useCancelFromQueue } from '@/lib/cancel-from-queue'
import { ResumePendingSheet } from '@/components/ResumePendingSheet'
import { ReturnSheet } from '@/components/ReturnSheet'
import { Topbar } from '@/components/Topbar'
import NotFoundPage from '@/pages/NotFoundPage'
import { SectorTransferSheet } from '@/components/SectorTransferSheet'
import { TransferSheet } from '@/components/TransferSheet'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyMedia } from '@/components/ui/empty'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'
import { type Sector, useSectors } from '@/lib/admin'
import { isNotFound } from '@/lib/api'
import { useCurrentUser } from '@/lib/auth'
import { ticketKey, useAssignTicket, useResumeTicket, useTicket } from '@/lib/conversation'
import { useMergeTargets } from '@/lib/merge-closed'
import {
  contactHeading,
  formatDateTime,
  formatElapsed,
  formatMessageTime,
  organizationLabel,
} from '@/lib/format'
import { setOpenTicket } from '@/lib/notifications'
import {
  lastMessagePreview,
  parseTicketId,
  pendingTicketsQuery,
  ticketsQuery,
  useMarkTicketRead,
  type PendingTicket,
  type TicketSummary,
} from '@/lib/tickets'
import { useQueryState, positiveId } from '@/lib/paging'
import { useDocumentVisible } from '@/lib/visibility'
import { SubjectsTab } from '@/pages/ticket/SubjectsTab'
import {
  canCancel,
  canCancelFromQueue,
  canClose,
  canMarkPending,
  canResume,
  canResumePending,
  canReturn,
  canTransfer,
} from '@/lib/permissions'
import { ConversationCard } from '@/pages/ticket/TicketPage'
import { useConversasSearch } from '@/pages/ticket/useTicketView'

import type { TicketDetail } from '@/lib/conversation'
import type { User } from '@/lib/auth'
import type { HistoryReturnState } from '@/lib/history-return'

type Action =
  | 'cancel'
  | 'return'
  | 'pending'
  | 'transfer'
  | 'sector'
  | 'close'
  | 'resume-pending'
  | 'merge-closed'

// Ação principal visível (Assumir na fila, Encerrar em atendimento, Retomar no pendente) e o resto no
// menu "Mais ações" (⋯), com Cancelar chamado no fim, depois de um divisor. Cada item aparece só para
// quem pode.
function TicketActions({
  ticket,
  user,
  canSubjects,
  onAction,
  onAssign,
  assigning,
  onResume,
  resuming,
}: {
  ticket: TicketDetail
  user: User
  canSubjects: boolean
  onAction: (action: Action) => void
  onAssign: () => void
  assigning: boolean
  onResume: () => void
  resuming: boolean
}) {
  // O responsável pelo chamado em atendimento mescla num atendimento já encerrado do contato; a
  // ação só aparece quando há destino elegível, e a mesma leitura alimenta a janela (#684, spec
  // #681).
  const canMergeIntoClosed = canClose(ticket, user)
  const mergeTargets = useMergeTargets(ticket.id, canMergeIntoClosed)
  const hasMergeTarget = canMergeIntoClosed && (mergeTargets.data?.length ?? 0) > 0
  // O pendente é só leitura: no topo só o Retomar, e só para quem é do setor (spec #332).
  if (ticket.status === 'pending') {
    if (!canResume(ticket, user)) return null
    return (
      <Button disabled={resuming} onClick={onResume}>
        <CirclePlay strokeWidth={1.7} aria-hidden />
        Retomar
      </Button>
    )
  }
  const main = [
    canReturn(ticket, user) && { id: 'return' as const, label: 'Devolver à fila', icon: Undo2 },
    canMarkPending(ticket, user) && {
      id: 'pending' as const,
      label: 'Colocar como pendente',
      icon: CirclePause,
    },
    canTransfer(ticket, user) && {
      id: 'transfer' as const,
      label: 'Transferir',
      icon: UserRoundCog,
    },
    canSubjects && { id: 'sector' as const, label: 'Outro setor', icon: ArrowRightLeft },
  ].filter((item) => !!item)
  // Retomar chamado abre o menu, antes de Devolver à fila, e só o responsável pelo chamado em
  // atendimento com pendentes do contato o vê (spec #332).
  const resumePending = canResumePending(ticket, user)
  const cancel = canCancel(ticket, user)
  const hasMenu = main.length > 0 || cancel || resumePending
  return (
    <div className="flex items-center gap-2">
      {ticket.status === 'queued' && (
        <Button disabled={assigning} onClick={onAssign}>
          <UserCheck strokeWidth={1.7} aria-hidden />
          Assumir
        </Button>
      )}
      {hasMergeTarget && (
        <Button variant="outline" onClick={() => onAction('merge-closed')}>
          <Merge strokeWidth={1.7} aria-hidden />
          Mesclar em encerrado
        </Button>
      )}
      {canSubjects && (
        <Button onClick={() => onAction('close')}>
          <CircleCheck strokeWidth={1.7} aria-hidden />
          Encerrar
        </Button>
      )}
      {hasMenu && (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button variant="outline" size="icon" aria-label="Mais ações" title="Mais ações" />
            }
          >
            <MoreHorizontal strokeWidth={1.7} aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-48">
            {resumePending && (
              <>
                <DropdownMenuItem onClick={() => onAction('resume-pending')}>
                  <CirclePlay strokeWidth={1.7} aria-hidden />
                  Retomar chamado
                </DropdownMenuItem>
                <DropdownMenuSeparator />
              </>
            )}
            {main.map((item) => (
              <DropdownMenuItem key={item.id} onClick={() => onAction(item.id)}>
                <item.icon strokeWidth={1.7} aria-hidden />
                {item.label}
              </DropdownMenuItem>
            ))}
            {cancel && main.length > 0 && <DropdownMenuSeparator />}
            {cancel && (
              <DropdownMenuItem variant="destructive" onClick={() => onAction('cancel')}>
                <Ban strokeWidth={1.7} aria-hidden />
                Cancelar chamado
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  )
}

// O que, aberto por cima da tela, usa o Esc antes dela: janela, seletor, menu, barra de reações,
// seletor de emojis e visualizador de imagem. As janelas com bloqueio não fecham nem com Esc
// (regra 4 de interface.md), e o chamado continua aberto em todos esses casos.
const openLayers = [
  '[data-slot="dialog-content"]',
  '[data-slot="sheet-content"]',
  '[data-slot="popover-content"]',
  '[data-slot="dropdown-menu-content"]',
  '[data-slot="select-content"]',
  '[data-slot="combobox-content"]',
  '[data-slot="autocomplete-content"]',
  '[role="dialog"]',
  '[role="menu"]',
  '[role="listbox"]',
].join(', ')

type SectorTicket = TicketSummary & { sectorId: number }
// Abaixo de xl só um bloco aparece por vez; a partir de xl, os três ficam lado a lado.
type Panel = 'mine' | 'conversation' | 'queue' | 'pending'

// Contador de não lidas do item, junto do horário: a pílula do sino, "99+" acima de 99. O número
// visível fica fora da leitura do leitor de tela, que recebe o texto com a quantidade real.
function UnreadCount({ count }: { count: number }) {
  return (
    <span className="mono-num flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-[calc(10.5px*var(--text-scale))] leading-none font-medium text-primary-foreground">
      <span data-testid="unread-count" aria-hidden>
        {count > 99 ? '99+' : count}
      </span>
      <span className="sr-only">
        {count} {count === 1 ? 'mensagem não lida' : 'mensagens não lidas'}
      </span>
    </span>
  )
}

// `hideUnread` esconde o contador do chamado aberto com a aba visível, que a tela já marcou como
// lido; o negrito acompanha o contador.
function TicketLine({
  ticket,
  hideUnread = false,
}: {
  ticket: TicketSummary
  hideUnread?: boolean
}) {
  const unread = hideUnread ? 0 : ticket.unreadCount
  const hasUnread = unread > 0
  return (
    <div className="flex items-center gap-2.5">
      <ContactAvatar contact={ticket.contact} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex items-center gap-2">
          <span
            className={cn(
              'body-strong min-w-0 flex-1 truncate',
              hasUnread && 'font-semibold text-ink',
            )}
          >
            {ticket.contact.name}
          </span>
          {hasUnread && <UnreadCount count={unread} />}
          {ticket.lastMessage && (
            <span className="mono-num caption text-ink-soft">
              {formatMessageTime(ticket.lastMessage.sentAt)}
            </span>
          )}
        </span>
        <span
          className={cn('caption truncate', hasUnread ? 'font-semibold text-ink' : 'text-ink-soft')}
        >
          {lastMessagePreview(ticket)}
        </span>
        <span className="mono-num caption text-ink-faint">{ticket.protocol}</span>
      </div>
    </div>
  )
}

// Linha da aba Pendentes: contato, órgão, protocolo, motivo em duas linhas, quem marcou, há quanto
// tempo e o Retomar (spec #332). Para o administrador, o setor ao lado do protocolo.
function PendingLine({
  ticket,
  admin,
  onOpen,
  onResume,
  resuming,
}: {
  ticket: PendingTicket
  admin: boolean
  onOpen: () => void
  onResume: () => void
  resuming: boolean
}) {
  const organization = ticket.organizationName
    ? organizationLabel(ticket.organizationName, ticket.municipalityName)
    : 'Não cadastrado'
  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex flex-col gap-0.5">
        <span className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpen}
            title={`Abrir ${ticket.protocol}`}
            className="body-strong min-w-0 flex-1 truncate text-left hover:underline"
          >
            {ticket.contact.name}
          </button>
          {ticket.pendingAt && (
            <span className="mono-num caption shrink-0 text-ink-soft">
              {formatElapsed(ticket.pendingAt)}
            </span>
          )}
        </span>
        <span className="caption min-w-0 truncate text-ink-soft">{organization}</span>
        <span className="flex min-w-0 items-center gap-2">
          <span className="mono-num caption text-ink-faint">{ticket.protocol}</span>
          {admin && (
            <Badge
              variant="tag"
              className="ml-auto max-w-[130px] truncate"
              title={ticket.sector.name}
            >
              {ticket.sector.name}
            </Badge>
          )}
        </span>
      </div>
      <div className="flex items-start gap-1.5 rounded-(--radius-7) bg-muted px-2.5 py-1.5">
        <CirclePause
          strokeWidth={1.7}
          aria-hidden
          className="mt-px size-[15px] shrink-0 text-ink-soft"
        />
        <p className="caption line-clamp-2 text-ink">{ticket.reason}</p>
      </div>
      <div className="flex items-center gap-2">
        <span className="caption min-w-0 flex-1 truncate text-ink-faint">
          por {ticket.pendingBy?.name ?? 'Sistema'}
        </span>
        <Button
          variant="outline"
          size="sm"
          disabled={resuming}
          aria-label={`Retomar chamado de ${ticket.contact.name}`}
          onClick={onResume}
        >
          <CirclePlay strokeWidth={1.7} aria-hidden />
          Retomar
        </Button>
      </div>
    </li>
  )
}

// Setor do "+" Novo chamado do administrador: vale o setor ativo escolhido no filtro; em Todos os
// setores, ou com um setor desativado no filtro, a janela pede um dos ativos.
function startSectorOf(sectors: Sector[], filterSectorId: number | undefined) {
  const sector = sectors.find((item) => item.id === filterSectorId)
  return sector?.active ? sector.id : undefined
}

export default function ConversasPage() {
  const { ticketId: param } = useParams()
  // Sem id é a tela sem seleção; com id que não é número, Não encontrado (sem chamar a API).
  const invalidId = param !== undefined && parseTicketId(param) === null
  const ticketId = parseTicketId(param) ?? undefined
  const { data: user } = useCurrentUser()
  const { data: sectors = [], isPending: sectorsPending } = useSectors()
  const visible = sectors.filter((sector) => user?.role === 'admin' || sector.id === user?.sectorId)
  const results = useQueries({ queries: visible.map((sector) => ticketsQuery(sector.id)) })
  const pendingResults = useQueries({
    queries: visible.map((sector) => pendingTicketsQuery(sector.id)),
  })
  const { data: ticket, error: ticketError } = useTicket(ticketId ?? 0, !!ticketId)
  const queryClient = useQueryClient()
  const assign = useAssignTicket()
  const resume = useResumeTicket()
  // O item da Fila com a confirmação do X aberta (#395). O X não cancela na hora.
  const [confirming, setConfirming] = useState<number | null>(null)
  const { cancel, cancelFromQueue } = useCancelFromQueue(() => setConfirming(null))
  const navigate = useNavigate()
  const location = useLocation()
  // O chamado aberto pelo histórico (aba Histórico, da ficha ou de Contatos) oferece a seta
  // de voltar para a tela de onde saiu, inclusive quando o chamado é ativo (#582).
  const origin = location.state as Partial<HistoryReturnState> | null
  const back = origin?.historyReturn
    ? { to: origin.historyReturn, label: 'Voltar ao histórico', state: origin.historyBefore }
    : undefined
  // Abrir a tela já na aba Pendentes (o "Ver todos" do Dashboard): /chamados?aba=pendentes.
  // A aba padrão continua Fila, e o parâmetro não é reaplicado ao trocar de chamado.
  const [tab, setTab] = useState(() =>
    new URLSearchParams(location.search).get('aba') === 'pendentes' ? 'pending' : 'queue',
  )
  // Bloco visível abaixo de xl: com chamado aberto começa em Conversa; sem chamado, em Meus.
  const [panel, setPanel] = useState<Panel>(ticketId ? 'conversation' : 'mine')
  const [previousTicketId, setPreviousTicketId] = useState(ticketId)
  if (previousTicketId !== ticketId) {
    setPreviousTicketId(ticketId)
    setTab('queue')
    setPanel(ticketId ? 'conversation' : 'mine')
  }
  const [starting, setStarting] = useState(false)
  // O seletor "Setor:" do administrador filtra a página inteira (#610): Fila, Pendentes, Meus
  // chamados, os números das abas e o Novo chamado. "Todos os setores" é a ausência da escolha, e
  // a tela abre nela. A escolha fica no endereço (?setor=), como em Atendimentos e Contatos; o
  // estado guarda a escolha enquanto o chamado aberto por um link sem o parâmetro (sino, Dashboard)
  // muda só o caminho.
  const { update } = useQueryState()
  const isAdmin = user?.role === 'admin'
  // A escolha do seletor: o número do setor, ou null para Todos os setores. Ela nasce do endereço
  // (?setor=) e volta a ele a cada troca.
  const [filterChoice, setFilterChoice] = useState<number | null>(
    () => positiveId(new URLSearchParams(location.search).get('setor')) ?? null,
  )
  // Sem o parâmetro, com um setor que não existe, ou antes de os setores chegarem, a página fica em
  // Todos os setores.
  const filter =
    isAdmin && filterChoice !== null && sectors.some((item) => item.id === filterChoice)
      ? filterChoice
      : null
  const filterSectorId = filter ?? undefined
  // Para onde voltar ao fechar o chamado: o mesmo setor escolhido, sem o ?aba.
  const returnTo =
    isAdmin && filterSectorId !== undefined ? `/chamados?setor=${filterSectorId}` : '/chamados'
  const ticketLink = (id: number) =>
    `/chamados/${id}${isAdmin && filterSectorId !== undefined ? `?setor=${filterSectorId}` : ''}`
  const activeSectorIds = new Set(sectors.filter((item) => item.active).map((item) => item.id))
  const startSectorId = isAdmin
    ? startSectorOf(sectors, filterSectorId)
    : (user?.sectorId ?? undefined)
  const showNew = isAdmin || startSectorId !== undefined
  // Enquanto a lista de setores não chega, o administrador não abre o "+" já com um setor no
  // endereço: sem saber se ele está ativo, a janela pediria um setor à toa. O botão espera a lista.
  const waitingSectors = isAdmin && filterChoice !== null && sectorsPending
  const sectorItems = [
    { value: 'all', label: 'Todos os setores' },
    ...sectors.map((item) => ({ value: item.id.toString(), label: item.name })),
  ]
  // O chamado aberto define o filtro uma vez: abrir um chamado de outro setor troca o seletor para o
  // setor dele, e em Todos os setores nada muda. Trocar o seletor com o chamado aberto vale só para
  // as listas em volta, sem fechar o chamado nem mudar o setor dele.
  const [filteredTicket, setFilteredTicket] = useState<number | null>(null)
  if (
    isAdmin &&
    sectors.length > 0 &&
    ticket &&
    ticket.id === ticketId &&
    filteredTicket !== ticket.id
  ) {
    setFilteredTicket(ticket.id)
    if (filter !== null && ticket.sector.id !== filter) {
      setFilterChoice(ticket.sector.id)
    }
  }
  // Voltar e avançar no histórico trazem a escolha do endereço de novo.
  useEffect(() => {
    const onPopState = () => {
      setFilterChoice(positiveId(new URLSearchParams(window.location.search).get('setor')) ?? null)
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])
  // A escolha fica no endereço (?setor=<id>); o parâmetro inválido ou de setor que não existe sai
  // dele, e a página fica em Todos os setores.
  useEffect(() => {
    if (!isAdmin || sectors.length === 0) {
      return
    }
    const want = filter === null ? null : String(filter)
    if (new URLSearchParams(location.search).get('setor') !== want) {
      update({ setor: want }, true)
    }
  }, [isAdmin, sectors, filter, location.search, update])
  const chooseSector = (value: string | null) => {
    const next = value === null || value === 'all' ? null : Number(value)
    setFilterChoice(next)
    update({ setor: next === null ? null : String(next) })
  }
  const [query, setQuery] = useConversasSearch(ticketId ?? 0)
  const [action, setAction] = useState('')
  const [closingKey, setClosingKey] = useState(0)
  // O sino sabe qual chamado está aberto para não alertar mensagem nova com a aba visível
  // (spec #310): a conversa aberta já é o aviso.
  useEffect(() => {
    setOpenTicket(ticketId ?? null)
    return () => setOpenTicket(null)
  }, [ticketId])
  const tickets: SectorTicket[] = visible.flatMap((sector, i) =>
    (results[i]?.data ?? []).map((item) => ({ ...item, sectorId: sector.id })),
  )
  // Com um setor escolhido, as listas da página inteira mostram só ele (#610).
  const scopedTickets =
    filterSectorId === undefined
      ? tickets
      : tickets.filter((item) => item.sectorId === filterSectorId)
  // O chamado aberto com a aba visível é marcado como lido: ao abrir, ao voltar à aba e ao chegar
  // mensagem nova. O servidor ignora quem não é o responsável (spec #310).
  const tabVisible = useDocumentVisible()
  const { mutate: markRead } = useMarkTicketRead()
  const openUnread = tickets.find((item) => item.id === ticketId)?.unreadCount ?? 0
  const readOpened = useRef<number | null>(null)
  useEffect(() => {
    if (ticketId === undefined || !tabVisible || ticket?.id !== ticketId) return
    if (readOpened.current === ticketId && openUnread === 0) return
    readOpened.current = ticketId
    markRead(ticketId)
  }, [ticketId, tabVisible, ticket?.id, openUnread, markRead])
  const mine = scopedTickets
    .filter((item) => item.status === 'in_progress' && item.assignee?.id === user?.id)
    .sort(
      (a, b) =>
        new Date(b.lastMessage?.sentAt ?? b.arrivedAt).getTime() -
        new Date(a.lastMessage?.sentAt ?? a.arrivedAt).getTime(),
    )
  // A fila do administrador em Todos os setores só tem os setores ativos, como o sino; com um setor
  // escolhido, mostra o que espera naquele setor, como quem trabalha nele. Atendente e supervisor
  // seguem com o próprio setor.
  const queue = scopedTickets.filter(
    (item) =>
      item.status === 'queued' &&
      (user?.role !== 'admin' ||
        filterSectorId !== undefined ||
        activeSectorIds.has(item.sectorId)),
  )
  // Os pendentes de todos os setores que a pessoa vê (o administrador, os ativos), mais antigos
  // primeiro, como a lista do servidor em cada setor.
  const pendings: (PendingTicket & { sectorId: number })[] = visible
    .flatMap((sector, i) =>
      (pendingResults[i]?.data ?? []).map((item) => ({ ...item, sectorId: sector.id })),
    )
    .filter((item) => filterSectorId === undefined || item.sectorId === filterSectorId)
    .filter(
      (item) =>
        user?.role !== 'admin' ||
        filterSectorId !== undefined ||
        activeSectorIds.has(item.sectorId),
    )
    .sort((a, b) => Date.parse(a.pendingAt ?? '') - Date.parse(b.pendingAt ?? ''))
  const showSubjects = !!ticket && !!user && canClose(ticket, user)
  // A aba Histórico só existe com um chamado aberto: sem chamado não há contato.
  const showHistory = !!ticket
  // A aba Assuntos some quando o chamado aberto não pode ser encerrado, e a Histórico sem
  // chamado; Fila e Pendentes ficam.
  const currentTab =
    (tab === 'subjects' && !showSubjects) || (tab === 'history' && !showHistory) ? 'queue' : tab
  const leave = () => void navigate(returnTo)
  const show = (which: Panel) => (panel === which ? undefined : 'max-xl:hidden')
  // A coluna da direita é uma só: Fila, Pendentes e Assuntos são abas dela, e cada uma ocupa o bloco
  // inteiro abaixo de xl.
  const rightPanel = panel === 'queue' || panel === 'pending'
  const resumeFromList = (item: PendingTicket & { sectorId: number }) =>
    resume.mutate(
      { ticketId: item.id, sectorId: item.sectorId },
      {
        onSuccess: () => {
          toast.success('Chamado retomado')
          setTab('pending')
          setPanel('conversation')
          void navigate(ticketLink(item.id))
        },
        // O erro do Retomar aparece uma vez só, no aviso, pelo mesmo caminho da lista e do chamado
        // aberto; a aba Pendentes não repete o alerta.
        onError: (err) => toast.error(err.message),
      },
    )
  const resumeOpen = (item: TicketDetail) =>
    resume.mutate(
      { ticketId: item.id, sectorId: item.sector.id },
      {
        onSuccess: () => toast.success('Chamado retomado'),
        onError: (err) => toast.error(err.message),
      },
    )
  // Chamado encerrado (cancelado e transferido incluídos) não é desta tela: vai para Atendimentos,
  // substituindo o endereço no histórico. Vale para link antigo e para quem está com o chamado aberto
  // quando outra pessoa o encerra. Mas quem encerra, cancela ou transfere pela própria tela volta a
  // /chamados, e isso prevalece: não redireciona com um formulário aberto (a consulta já veio
  // encerrada antes de o formulário fechar) nem se a navegação da própria pessoa já foi pedida (o
  // endereço do navegador muda na hora, a tela do roteador depois).
  const closed = ticket?.status === 'closed' && ticket.id === ticketId
  useEffect(() => {
    if (closed && action === '' && window.location.pathname === location.pathname) {
      void navigate(`/atendimentos/${ticketId}`, { replace: true })
    }
  }, [closed, action, ticketId, location.pathname, navigate])
  // Com um chamado aberto e nada por cima, a tecla Esc volta para Chamados sem chamado aberto
  // (regra 38 de queue.md). O texto digitado não se perde: o rascunho é guardado ao digitar
  // (regra 43 de conversation.md). O que abriu por cima trata o Esc primeiro, e o que já o tratou
  // marca o evento como tratado.
  useEffect(() => {
    if (ticketId === undefined) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return
      if (document.querySelector(openLayers)) return
      void navigate(returnTo)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [ticketId, navigate, returnTo])
  // O erro de uma retomada é só da tentativa anterior: trocar de chamado o apaga.
  const { reset: resetResume } = resume
  useEffect(() => resetResume(), [location.pathname, resetResume])
  if (invalidId || isNotFound(ticketError)) return <NotFoundPage />
  if (!user || (closed && action === '')) return null

  return (
    <div className="flex h-[calc(100dvh-var(--header-height)-var(--realtime-note-height,0px))] flex-col overflow-clip [&>header]:shrink-0">
      <Topbar
        back={back}
        wrapTitle
        breadcrumb={ticket ? `Chamados · ${ticket.sector.name} · ${ticket.protocol}` : 'Helpdesk'}
        title={ticket ? contactHeading(ticket.contact.name, ticket.organization) : 'Chamados'}
        avatar={ticket ? <ContactPhotoButton contact={ticket.contact} /> : undefined}
        subtitle={ticket && <PhoneCopy phone={ticket.contact.phone} />}
        action={
          <div className="flex flex-wrap items-center justify-end gap-2">
            {user.role === 'admin' && sectors.length > 0 && (
              <Select
                items={sectorItems}
                value={filterSectorId?.toString() ?? 'all'}
                onValueChange={chooseSector}
              >
                <SelectTrigger aria-label="Setor" className="w-[240px]">
                  <span className="text-muted-foreground">Setor:</span>
                  <SelectValue className="truncate" />
                </SelectTrigger>
                <SelectContent>
                  {sectorItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {ticket && (
              <TicketActions
                ticket={ticket}
                user={user}
                onAction={(next) => {
                  if (next === 'close' || next === 'sector') setClosingKey((n) => n + 1)
                  setAction(next)
                }}
                canSubjects={showSubjects}
                onAssign={() =>
                  assign.mutate(
                    { ticketId: ticket.id, sectorId: ticket.sector.id },
                    { onSuccess: () => toast.success('Chamado assumido') },
                  )
                }
                assigning={assign.isPending}
                onResume={() => resumeOpen(ticket)}
                resuming={resume.isPending && resume.variables?.ticketId === ticket.id}
              />
            )}
          </div>
        }
      />
      {ticket?.status === 'pending' && ticket.pending && (
        // A faixa é do chamado inteiro: fica na largura toda, logo abaixo do topo (spec #332).
        <div className="flex shrink-0 items-start gap-2 border-b border-warning/40 bg-warning-soft px-4 py-2 text-warning-ink md:px-[30px]">
          <CirclePause strokeWidth={1.7} aria-hidden className="mt-0.5 size-[15px] shrink-0" />
          <p className="caption">
            <strong className="font-semibold">Pendente:</strong> {ticket.pending.reason}, por{' '}
            {ticket.pending.by.name}, desde {formatDateTime(ticket.pending.at)}.
          </p>
        </div>
      )}
      {showNew && (
        <NewConversationSheet
          key={`${startSectorId ?? 'all'}-${starting}`}
          sectorId={startSectorId}
          open={starting}
          onOpenChange={setStarting}
        />
      )}
      {ticket && (
        <>
          <CancelSheet
            ticket={ticket}
            open={action === 'cancel'}
            onOpenChange={(open) => !open && setAction('')}
            successTo={returnTo}
          />
          <ReturnSheet
            ticket={ticket}
            open={action === 'return'}
            onOpenChange={(open) => !open && setAction('')}
            successTo={returnTo}
          />
          <PendingSheet
            ticket={ticket}
            open={action === 'pending'}
            onOpenChange={(open) => !open && setAction('')}
            successTo={returnTo}
          />
          <ResumePendingSheet
            ticket={ticket}
            open={action === 'resume-pending'}
            onOpenChange={(open) => !open && setAction('')}
          />
          <ClosingSheet
            key={closingKey}
            ticket={ticket}
            open={action === 'close'}
            onOpenChange={(open) => !open && setAction('')}
            successTo={returnTo}
          />
          <MergeIntoClosedSheet
            ticket={ticket}
            open={action === 'merge-closed'}
            onOpenChange={(open) => !open && setAction('')}
          />
          <SectorTransferSheet
            ticket={ticket}
            open={action === 'sector'}
            onOpenChange={(open) => !open && setAction('')}
            onSuccess={leave}
          />
          <TransferSheet
            ticket={ticket}
            open={action === 'transfer'}
            onOpenChange={(open) => !open && setAction('')}
            onSuccess={leave}
          />
          {action === 'register' && (
            <RegisterContactSheet
              contactId={ticket.contact.id}
              organizationOptional
              onOpenChange={() => setAction('')}
              onSaved={() => queryClient.invalidateQueries({ queryKey: ticketKey(ticket.id) })}
            />
          )}
        </>
      )}
      <div className="flex min-h-0 w-full flex-1 flex-col gap-3 px-4 py-3 md:px-[30px] md:py-[30px]">
        <Tabs
          value={panel}
          onValueChange={(value) => {
            const next = value as Panel
            setPanel(next)
            // Abaixo de xl, Fila e Pendentes abrem a aba certa na coluna da direita, sem trocar
            // Assuntos por Fila quando a pessoa só quer voltar ao bloco.
            if (next === 'pending') setTab('pending')
            if (next === 'queue' && tab === 'pending') setTab('queue')
          }}
          className="shrink-0 xl:hidden"
        >
          <TabsList aria-label="Mostrar" className="w-full">
            <TabsTrigger value="mine" className="flex-1">
              Meus <span className="mono-num ml-1">({mine.length})</span>
            </TabsTrigger>
            <TabsTrigger value="conversation" className="flex-1">
              Conversa
            </TabsTrigger>
            <TabsTrigger value="queue" className="flex-1">
              Fila <span className="mono-num ml-1">({queue.length})</span>
            </TabsTrigger>
            <TabsTrigger value="pending" className="flex-1">
              Pendentes <span className="mono-num ml-1">({pendings.length})</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] gap-4 xl:grid-cols-[260px_minmax(0,1fr)_320px]">
          <Card
            role="region"
            aria-labelledby="my-conversations-title"
            className={cn('min-h-0', show('mine'))}
          >
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle id="my-conversations-title">Meus chamados ({mine.length})</CardTitle>
              {showNew && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Novo chamado"
                  title="Novo chamado"
                  disabled={waitingSectors}
                  onClick={() => setStarting(true)}
                >
                  <Plus strokeWidth={1.7} aria-hidden />
                </Button>
              )}
            </CardHeader>
            {mine.length ? (
              <nav aria-label="Meus chamados" className="flex-1 overflow-y-auto">
                <ul className="flex flex-col divide-y divide-line-soft border-t border-line-soft">
                  {mine.map((item) => (
                    <li key={item.id}>
                      <NavLink
                        to={ticketLink(item.id)}
                        onClick={() => setPanel('conversation')}
                        className="flex flex-col gap-1 border-l-3 border-transparent px-4 py-2.5 hover:bg-muted aria-[current=page]:border-primary aria-[current=page]:bg-accent-soft"
                      >
                        <TicketLine ticket={item} hideUnread={item.id === ticketId && tabVisible} />
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </nav>
            ) : (
              <p className="caption border-t border-line-soft px-4 py-3 text-ink-soft">
                Você não tem atendimentos ativos.
              </p>
            )}
          </Card>
          {ticketError ? (
            <Alert variant="warning" className={cn('self-start', show('conversation'))}>
              <CircleAlert strokeWidth={1.7} aria-hidden />
              <AlertDescription>{ticketError.message}</AlertDescription>
            </Alert>
          ) : ticket ? (
            <ConversationCard
              ticket={ticket}
              user={user}
              modern
              className={cn('h-full min-h-0 lg:h-full', show('conversation'))}
              onRegister={() => setAction('register')}
              onResumePending={() => setAction('resume-pending')}
            />
          ) : (
            <Card className={cn('min-h-0 justify-center', show('conversation'))}>
              <Empty>
                <EmptyMedia>
                  <MessagesSquare strokeWidth={1.7} aria-hidden />
                </EmptyMedia>
                <EmptyDescription>
                  <span className="body-strong block text-ink">
                    {mine.length ? 'Selecione um atendimento' : 'Sem atendimentos disponíveis'}
                  </span>
                  {mine.length
                    ? 'Escolha um chamado em Meus chamados para continuar.'
                    : 'Assuma um chamado na Fila.'}
                </EmptyDescription>
              </Empty>
            </Card>
          )}
          <Card
            role="region"
            aria-label="Fila, pendentes, assuntos e histórico"
            className={cn('min-h-0', rightPanel ? undefined : 'max-xl:hidden')}
          >
            <Tabs
              value={currentTab}
              onValueChange={(value) => {
                const next = String(value)
                setTab(next)
                // Abaixo de xl, a coluna da direita acompanha a aba escolhida.
                if (next === 'queue' || next === 'pending') setPanel(next)
              }}
              className="min-h-0 flex-1 p-5"
            >
              {/* Quatro abas em 320px: o espaço entre elas é 12px e o contador fica sem
                  margem extra, porque o gap do próprio botão já separa. */}
              <TabsList className="gap-3">
                <TabsTrigger
                  value="queue"
                  className="gap-1"
                  aria-label={queue.length ? `Fila, ${queue.length} a assumir` : 'Fila'}
                >
                  Fila
                  {currentTab !== 'queue' && queue.length > 0 && (
                    <span
                      aria-hidden
                      className="mono-num flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[calc(10px*var(--text-scale))] leading-none font-medium text-primary-foreground"
                    >
                      {queue.length}
                    </span>
                  )}
                </TabsTrigger>
                <TabsTrigger
                  value="pending"
                  className="gap-1"
                  aria-label={
                    pendings.length ? `Pendentes, ${pendings.length} para retomar` : 'Pendentes'
                  }
                >
                  Pendentes
                  {currentTab !== 'pending' && pendings.length > 0 && (
                    <span
                      aria-hidden
                      className="mono-num flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[calc(10px*var(--text-scale))] leading-none font-medium text-primary-foreground"
                    >
                      {pendings.length}
                    </span>
                  )}
                </TabsTrigger>
                {showSubjects && <TabsTrigger value="subjects">Assuntos</TabsTrigger>}
                {showHistory && <TabsTrigger value="history">Histórico</TabsTrigger>}
              </TabsList>
              <TabsContent value="queue" className="min-h-0 overflow-y-auto">
                {assign.error && (
                  <Alert variant="warning">
                    <CircleAlert strokeWidth={1.7} aria-hidden />
                    <AlertDescription>{assign.error.message}</AlertDescription>
                  </Alert>
                )}
                {queue.length === 0 ? (
                  <Empty>
                    <EmptyMedia>
                      <Inbox strokeWidth={1.7} aria-hidden />
                    </EmptyMedia>
                    <EmptyDescription>Nenhum chamado esperando.</EmptyDescription>
                  </Empty>
                ) : (
                  <ul className="flex flex-col divide-y divide-line-soft border-t border-line-soft">
                    {queue.map((item) => (
                      <li key={item.id} className="flex flex-col gap-2 py-3">
                        <TicketLine ticket={item} />
                        {item.organizationName && (
                          <span className="caption truncate text-ink-faint">
                            {organizationLabel(item.organizationName, item.municipalityName)}
                          </span>
                        )}
                        {confirming === item.id ? (
                          <CancelQueueConfirm
                            contactName={item.contact.name}
                            pending={cancel.isPending && cancel.variables?.ticketId === item.id}
                            onBack={() => setConfirming(null)}
                            onCancel={() => cancelFromQueue(item.id, item.sectorId)}
                          />
                        ) : (
                          <div className="flex items-center gap-2">
                            <Button
                              disabled={assign.isPending}
                              aria-label={`Assumir chamado de ${item.contact.name}`}
                              onClick={() =>
                                assign.mutate(
                                  { ticketId: item.id, sectorId: item.sectorId },
                                  {
                                    onSuccess: () => {
                                      setTab('queue')
                                      setPanel('conversation')
                                      void navigate(ticketLink(item.id))
                                    },
                                  },
                                )
                              }
                            >
                              <UserCheck strokeWidth={1.7} aria-hidden />
                              Assumir
                            </Button>
                            <span className="flex-1" />
                            {user && canCancelFromQueue(item.sectorId, user) && (
                              <CancelQueueButton
                                contactName={item.contact.name}
                                onClick={() => setConfirming(item.id)}
                              />
                            )}
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </TabsContent>
              <TabsContent value="pending" className="min-h-0 overflow-y-auto">
                {pendings.length === 0 ? (
                  <Empty className="border-0">
                    <EmptyMedia>
                      <CirclePause strokeWidth={1.7} aria-hidden />
                    </EmptyMedia>
                    <EmptyDescription>
                      <span className="body-strong block text-ink">Nenhum chamado pendente</span>
                      Chamados que dependem de algo externo aparecem aqui, para qualquer um do setor
                      retomar.
                    </EmptyDescription>
                  </Empty>
                ) : (
                  <ul className="flex flex-col divide-y divide-line-soft border-t border-line-soft">
                    {pendings.map((item) => (
                      <PendingLine
                        key={item.id}
                        ticket={item}
                        admin={user?.role === 'admin'}
                        onOpen={() => {
                          setTab('pending')
                          setPanel('conversation')
                          void navigate(ticketLink(item.id))
                        }}
                        onResume={() => resumeFromList(item)}
                        resuming={resume.isPending && resume.variables?.ticketId === item.id}
                      />
                    ))}
                  </ul>
                )}
              </TabsContent>
              {showSubjects && (
                <TabsContent value="subjects" className="flex min-h-0 flex-col overflow-y-auto">
                  <SubjectsTab
                    key={ticket.id}
                    ticketId={ticket.id}
                    query={query}
                    onQueryChange={setQuery}
                  />
                </TabsContent>
              )}
              {showHistory && (
                <TabsContent value="history" className="flex min-h-0 flex-col">
                  {/* A chave no chamado limpa a busca ao trocar de chamado. */}
                  <ContactHistoryTab key={ticket.id} ticket={ticket} />
                </TabsContent>
              )}
            </Tabs>
          </Card>
        </div>
      </div>
    </div>
  )
}
