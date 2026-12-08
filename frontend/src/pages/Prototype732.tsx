// PROTÓTIPO #732 — descartável, não vai para a main.
// Uma proposta (ajuste de tela existente): no cabeçalho do chamado em atendimento, a ação
// "Mesclar em encerrado" sai do lado de Encerrar e passa a ser item do menu ⋯ (Mais ações),
// depois de Retomar chamado e antes de Devolver à fila. A janela de mesclagem não muda.
//   ?prototype=732&situacao=com-retomar|sem-retomar|so-mesclar|sem-permissao
//   &tema=claro|escuro&captura=1
// Dados fictícios (o repositório é público).
import {
  ArrowRightLeft,
  Ban,
  Bell,
  BookUser,
  Boxes,
  Building2,
  Check,
  CircleCheck,
  CirclePause,
  CirclePlay,
  ClipboardCheck,
  Landmark,
  LayoutDashboard,
  Menu,
  Merge,
  MessagesSquare,
  MoreHorizontal,
  QrCode,
  SendHorizontal,
  Tags,
  Undo2,
  UserRoundCog,
} from 'lucide-react'
import { type CSSProperties, type ReactNode, useState } from 'react'
import symbol from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo.svg'
import symbolDark from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo-escuro.svg'
import { Topbar } from '@/components/Topbar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'

// --- parâmetros -------------------------------------------------------------

type Situacao = 'com-retomar' | 'sem-retomar' | 'so-mesclar' | 'sem-permissao'
type Tema = 'claro' | 'escuro'

const params = new URLSearchParams(window.location.search)
const situacaoInicial = (params.get('situacao') ?? 'com-retomar') as Situacao
const temaInicial = (params.get('tema') ?? 'claro') as Tema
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

const contato = 'Maria Oliveira'
const telefone = '(19) 99999-0001'
const organizacao = 'Prefeitura de Hortolândia — Hortolândia'
const setor = 'Suporte Sistemas'
const protocoloNovo = '2026-000402'

type Encerrado = {
  protocolo: string
  encerradoEm: string
  assunto: string
  modulo: string
  responsavel: string
  lancamento: { rotulo: string; tone: 'success' | 'warning' }
}

const encerrados: Encerrado[] = [
  {
    protocolo: '2026-000387',
    encerradoEm: '05/12/2026 18:12',
    assunto: 'Erro ao emitir boleto no portal',
    modulo: 'Protocolo',
    responsavel: 'Ana Paula Souza',
    lancamento: { rotulo: 'A lançar no 4R', tone: 'warning' },
  },
  {
    protocolo: '2026-000362',
    encerradoEm: '02/12/2026 09:40',
    assunto: 'Segunda via de boleto não gerada',
    modulo: 'Financeiro',
    responsavel: 'Carlos Menezes',
    lancamento: { rotulo: 'Lançado nº 004821', tone: 'success' },
  },
]

const conversa = [
  {
    de: 'Maria Oliveira',
    as: '05/12/2026 19:41',
    texto: 'Oi, o boleto do IPTU voltou a dar erro no portal. Podem ver, por favor?',
  },
  {
    de: 'Ana Paula Souza',
    as: '05/12/2026 19:43',
    texto: 'Oi, Maria! Já estou verificando. Pode me confirmar o CPF do titular?',
  },
  {
    de: 'Maria Oliveira',
    as: '05/12/2026 19:44',
    texto: 'É o mesmo de sempre, do meu marido. Obrigada!',
  },
]

// --- moldura ----------------------------------------------------------------

function Sidebar({ tema, usuario }: { tema: Tema; usuario: string }) {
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
      {item('Atendimentos', ClipboardCheck)}
      {item('Chamados', MessagesSquare, true)}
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
          <p className="body-strong truncate">{usuario}</p>
          <p className="caption truncate text-ink-soft">Suporte Sistemas</p>
        </div>
      </div>
    </aside>
  )
}

function Shell({ tema, usuario, children }: { tema: Tema; usuario: string; children: ReactNode }) {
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
        <Sidebar tema={tema} usuario={usuario} />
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

function Conversa() {
  return (
    <Card role="region" aria-label="Conversa" className="flex min-h-0 flex-col">
      <div className="flex-1 overflow-y-auto px-4 py-4">
        <ol className="flex flex-col gap-2">
          {conversa.map((entrada) => {
            const minha = entrada.de !== contato
            return (
              <li
                key={entrada.as}
                aria-label={minha ? 'Mensagem enviada' : 'Mensagem recebida'}
                className={cn(
                  'flex max-w-[calc(var(--msg-max)*100%)] flex-col gap-1 [--msg-max:0.78]',
                  minha ? 'items-end self-end' : 'items-start self-start',
                )}
              >
                <div
                  className={cn(
                    'flex min-w-0 flex-col gap-1 rounded-(--radius-12) border px-3 py-2',
                    minha
                      ? 'rounded-br-(--radius-6) border-primary bg-primary text-primary-foreground'
                      : 'rounded-bl-(--radius-6) border-line bg-card',
                  )}
                >
                  <p className="break-words whitespace-pre-wrap">{entrada.texto}</p>
                  <span
                    className={cn(
                      'mono-num caption self-end',
                      minha ? 'text-primary-foreground' : 'text-ink-soft',
                    )}
                  >
                    {entrada.as}
                  </span>
                </div>
              </li>
            )
          })}
        </ol>
      </div>
      <div className="flex items-center gap-2 border-t border-line-soft bg-muted px-4 py-3">
        <p className="caption flex-1 text-ink-soft">Escreva uma mensagem…</p>
        <Button size="icon" aria-label="Enviar mensagem" disabled>
          <SendHorizontal strokeWidth={1.7} aria-hidden />
        </Button>
      </div>
    </Card>
  )
}

function campo(rotulo: string, valor: ReactNode) {
  return (
    <div key={rotulo} className="flex items-start justify-between gap-3">
      <dt className="caption text-ink-soft">{rotulo}</dt>
      <dd className="body min-w-0 text-right break-words">{valor}</dd>
    </div>
  )
}

// --- o menu ⋯ com a nova ordem ---------------------------------------------

type AcaoMenu = {
  id: string
  label: string
  icon: typeof MessagesSquare
  variant?: 'destructive'
}

function TicketActions({
  situacao,
  aoAbrirJanela,
}: {
  situacao: Situacao
  aoAbrirJanela: () => void
}) {
  // Ação principal visível (Encerrar, só para o responsável) e o resto no menu ⋯.
  const responsavel = situacao !== 'sem-permissao'
  // "Retomar chamado" só para o responsável com pendentes do contato (spec #332, premissa).
  const resumePending = situacao === 'com-retomar'
  const hasMergeTarget = situacao !== 'sem-permissao'
  const apenasMesclar = situacao === 'so-mesclar'

  const main: AcaoMenu[] = apenasMesclar
    ? []
    : [
        { id: 'return', label: 'Devolver à fila', icon: Undo2 },
        ...(responsavel
          ? [
              { id: 'pending', label: 'Colocar como pendente', icon: CirclePause },
              { id: 'transfer', label: 'Transferir', icon: UserRoundCog },
              { id: 'sector', label: 'Outro setor', icon: ArrowRightLeft },
            ]
          : [{ id: 'transfer', label: 'Transferir', icon: UserRoundCog }]),
      ]

  const cancel = true
  // A presença do ⋯ agora considera também Mesclar em encerrado.
  const hasMenu = main.length > 0 || cancel || resumePending || hasMergeTarget

  return (
    <div className="flex items-center gap-2">
      {responsavel && (
        <Button>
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
                <DropdownMenuItem onClick={() => undefined}>
                  <CirclePlay strokeWidth={1.7} aria-hidden />
                  Retomar chamado
                </DropdownMenuItem>
                <DropdownMenuSeparator />
              </>
            )}
            {hasMergeTarget && (
              <DropdownMenuItem onClick={aoAbrirJanela}>
                <Merge strokeWidth={1.7} aria-hidden />
                Mesclar em encerrado
              </DropdownMenuItem>
            )}
            {main.map((item) => (
              <DropdownMenuItem key={item.id} onClick={() => undefined}>
                <item.icon strokeWidth={1.7} aria-hidden />
                {item.label}
              </DropdownMenuItem>
            ))}
            {cancel && (main.length > 0 || hasMergeTarget) && <DropdownMenuSeparator />}
            <DropdownMenuItem variant="destructive" onClick={() => undefined}>
              <Ban strokeWidth={1.7} aria-hidden />
              Cancelar chamado
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  )
}

// --- a janela de mesclagem (não muda) --------------------------------------

function LinhaDestino({
  item,
  escolhido,
  ultimo,
  onEscolher,
}: {
  item: Encerrado
  escolhido: boolean
  ultimo: boolean
  onEscolher: () => void
}) {
  return (
    <label
      className={cn(
        'flex cursor-pointer items-start gap-2.5 rounded-(--radius-9) border px-3 py-2.5',
        escolhido ? 'border-primary bg-accent-soft/40' : 'border-line bg-card',
      )}
    >
      <input
        type="radio"
        name="destino"
        className="mt-1 size-4 shrink-0 accent-(--accent)"
        checked={escolhido}
        onChange={onEscolher}
      />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="mono-num body-strong">{item.protocolo}</span>
          {ultimo && <Badge variant="tag">Último encerrado</Badge>}
          <span className="mono-num caption ml-auto text-ink-soft">{item.encerradoEm}</span>
        </span>
        <span className="body break-words">{item.assunto}</span>
        <span className="flex flex-wrap items-center gap-1.5">
          <Badge variant="tag">{item.modulo}</Badge>
          <Badge tone={item.lancamento.tone}>{item.lancamento.rotulo}</Badge>
          <span className="caption text-ink-faint">{item.responsavel}</span>
        </span>
      </span>
    </label>
  )
}

function JanelaMesclar({ aberta, aoFechar }: { aberta: boolean; aoFechar: () => void }) {
  const [etapa, setEtapa] = useState<'destino' | 'pergunta'>('destino')
  const [escolhido, setEscolhido] = useState(encerrados[0].protocolo)
  const selecionado = encerrados.find((item) => item.protocolo === escolhido) ?? encerrados[0]

  const fechar = () => {
    setEtapa('destino')
    aoFechar()
  }

  return (
    <Dialog
      open={aberta}
      onOpenChange={(proximo) => {
        if (!proximo) fechar()
      }}
    >
      <DialogContent showCloseButton={false} className="w-[640px]">
        {etapa === 'destino' ? (
          <>
            <DialogHeader>
              <DialogTitle>Mesclar com atendimento encerrado</DialogTitle>
              <DialogDescription>
                Só o responsável pelo chamado pode mesclar. O atendimento escolhido continua
                encerrado, e a conversa deste chamado passa para ele.
              </DialogDescription>
            </DialogHeader>
            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 py-[18px]">
              <p className="caption text-ink-soft">
                Atendimentos encerrados de {contato} neste setor e com a mesma origem (WhatsApp). O
                último encerrado vem marcado. Atendimentos avulsos não entram.
              </p>
              <fieldset className="flex flex-col gap-2">
                <legend className="label mb-1 text-ink-soft">Atendimento de destino</legend>
                {encerrados.map((item, indice) => (
                  <LinhaDestino
                    key={item.protocolo}
                    item={item}
                    escolhido={item.protocolo === escolhido}
                    ultimo={indice === 0}
                    onEscolher={() => setEscolhido(item.protocolo)}
                  />
                ))}
              </fieldset>
              <div className="flex flex-col gap-1 rounded-(--radius-9) bg-surface-2 px-3 py-2.5">
                <p className="caption text-ink-soft">
                  O último segue a ordem de encerramento. Corrigir horários depois não muda essa
                  escolha, e não há limite de tempo para o destino.
                </p>
                <p className="caption text-ink-faint">
                  A mesclagem não cria outro atendimento e não pode ser desfeita.
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={fechar}>
                Cancelar
              </Button>
              <Button onClick={() => setEtapa('pergunta')}>Continuar</Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Editar a resolução?</DialogTitle>
              <DialogDescription>
                O atendimento {selecionado.protocolo} continua encerrado, com a resolução atual.
                Você pode editar essa resolução antes de mesclar; nada mais no atendimento muda.
              </DialogDescription>
            </DialogHeader>
            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 py-[18px]">
              <div className="flex items-start gap-2.5 rounded-(--radius-9) border border-line bg-card px-3 py-2.5">
                <div className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-strong">
                  <MessagesSquare strokeWidth={1.7} className="size-[17px]" aria-hidden />
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="mono-num body-strong">{selecionado.protocolo}</span>
                    <Badge variant="tag">Último encerrado</Badge>
                  </div>
                  <p className="caption text-ink-soft">
                    Encerrado em <span className="mono-num">{selecionado.encerradoEm}</span> · por{' '}
                    {selecionado.responsavel}
                  </p>
                  <p className="body break-words">{selecionado.assunto}</p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="tag">{selecionado.modulo}</Badge>
                    <Badge tone={selecionado.lancamento.tone}>{selecionado.lancamento.rotulo}</Badge>
                  </div>
                </div>
              </div>
              <div className="flex flex-col gap-1.5 rounded-(--radius-9) bg-surface-2 px-3 py-2.5">
                <p className="body-strong">O que a edição muda</p>
                <p className="caption text-ink-soft">
                  Só a resolução. Assunto, módulos, órgão e horários ficam como estão.
                </p>
                <p className="caption text-ink-soft">
                  Você pode editar mesmo sem ter sido o responsável pelo atendimento anterior. A
                  auditoria registra quem alterou, quando e o valor anterior.
                </p>
                <p className="caption text-ink-faint">
                  Nada é reenviado ao 4R e o cliente não recebe mensagem.
                </p>
              </div>
            </div>
            <DialogFooter className="flex-wrap">
              <Button variant="ghost" onClick={() => setEtapa('destino')}>
                Voltar
              </Button>
              <span className="flex-1" />
              <Button variant="outline" onClick={fechar}>
                <Check strokeWidth={1.7} aria-hidden />
                Mesclar sem editar
              </Button>
              <Button onClick={fechar}>
                <Check strokeWidth={1.7} aria-hidden />
                Mesclar e editar a resolução
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

// --- a tela ----------------------------------------------------------------

export default function Prototype732() {
  const [tema] = useState<Tema>(temaInicial)
  const [situacao] = useState<Situacao>(situacaoInicial)
  const [janelaAberta, setJanelaAberta] = useState(false)
  const usuario = situacao === 'sem-permissao' ? 'Carlos Menezes' : 'Ana Paula Souza'

  return (
    <Shell tema={tema} usuario={usuario}>
      <Topbar
        back={{ to: '/chamados', label: 'Voltar aos chamados' }}
        breadcrumb={`Chamados · ${setor} · ${protocoloNovo}`}
        title={contato}
        subtitle={<p className="caption text-ink-soft">{organizacao}</p>}
        action={<TicketActions situacao={situacao} aoAbrirJanela={() => setJanelaAberta(true)} />}
      />
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,3fr)_minmax(0,2fr)] gap-4 px-4 py-4 md:px-[30px] md:py-[30px] lg:grid-cols-[minmax(0,1fr)_380px] lg:grid-rows-[minmax(0,1fr)]">
        <Conversa />
        <Card role="region" aria-labelledby="atendimento-title" className="min-h-0">
          <CardHeader>
            <CardTitle id="atendimento-title">Atendimento</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <Badge tone="success">Em atendimento</Badge>
              <span className="caption text-ink-faint">Assumido às 19:41</span>
            </div>
            <dl className="flex flex-col gap-2.5">
              {campo('Protocolo', <span className="mono-num">{protocoloNovo}</span>)}
              {campo('Contato', `${contato} · ${telefone}`)}
              {campo('Órgão', organizacao)}
              {campo('Setor', setor)}
              {campo('Responsável', usuario)}
              {campo('Canal', 'WhatsApp')}
              {campo('Chegada', <span className="mono-num">05/12/2026 19:40</span>)}
            </dl>
            <div className="rounded-(--radius-9) bg-surface-2 px-3 py-2.5">
              <p className="body-strong">Mesclar em encerrado</p>
              <p className="caption text-ink-soft">
                Só o responsável pelo chamado pode mesclar. O destino é um atendimento encerrado do
                mesmo contato, setor e origem. A conversa deste chamado é incorporada a ele.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <JanelaMesclar aberta={janelaAberta} aoFechar={() => setJanelaAberta(false)} />

      {captura ? null : (
        <div className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-(--radius-12) border border-line bg-card px-2 py-1.5 shadow-(--shadow)">
          <span className="caption px-2 text-ink-soft">Protótipo #732</span>
          {(
            [
              ['com-retomar', 'Menu com Retomar'],
              ['sem-retomar', 'Menu sem Retomar'],
              ['so-mesclar', 'Só Mesclar'],
              ['sem-permissao', 'Sem permissão'],
            ] as const
          ).map(([valor, texto]) => (
            <Button
              key={valor}
              size="sm"
              variant={valor === situacao ? 'default' : 'outline'}
              onClick={() => trocarParam({ situacao: valor })}
            >
              {texto}
            </Button>
          ))}
        </div>
      )}
    </Shell>
  )
}
