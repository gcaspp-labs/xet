// PROTÓTIPO #725 — descartável, não vai para a main.
// Uma proposta (ajuste de tela existente): no balão do chat de Chamados, sai a linha com o
// nome do atendente acima do conteúdo — menos no áudio enviado, que não leva apelido e por isso
// mantém a linha. Fica a identificação que o cliente vê, o apelido no início do texto ("*Ana:*"),
// e não mudam envio, edição, exclusão, citação, reações, horário, status nem as recebidas.
// "Enviada fora do sistema" continua.
//   ?prototype=725&estado=conversa|hoje|midia|hoje-midia&tema=claro|escuro&captura=1
// Dados fictícios (o repositório é público).
import {
  Bell,
  BookUser,
  Boxes,
  Building2,
  CircleCheck,
  ClipboardCheck,
  FileText,
  Landmark,
  LayoutDashboard,
  Menu,
  MessagesSquare,
  Mic,
  MoreHorizontal,
  Paperclip,
  Pause,
  Play,
  QrCode,
  SendHorizontal,
  Smile,
  Tags,
  Undo2,
} from 'lucide-react'
import { type CSSProperties, type ReactNode, useState } from 'react'
import symbol from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo.svg'
import symbolDark from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo-escuro.svg'
import { Topbar } from '@/components/Topbar'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'

// --- parâmetros -------------------------------------------------------------

type Estado = 'conversa' | 'hoje' | 'midia' | 'hoje-midia'
type Tema = 'claro' | 'escuro'

const params = new URLSearchParams(window.location.search)
const estadoInicial = (params.get('estado') ?? 'conversa') as Estado
const temaInicial = (params.get('tema') ?? 'claro') as Tema
const captura = params.get('captura') === '1'

// O protótipo manda no tema, para a captura não depender do tema do sistema.
document.documentElement.dataset.theme = temaInicial === 'escuro' ? 'dark' : 'light'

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
const setor = 'Suporte Sistemas'
const protocolo = '2026-000512'
const atendente = 'Ana Paula Souza'
const apelido = 'Ana'

const comprovante = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300" viewBox="0 0 480 300">
  <rect width="480" height="300" fill="#f2f6f3"/>
  <rect x="70" y="26" width="340" height="248" rx="10" fill="#ffffff" stroke="#cfdcd3"/>
  <circle cx="240" cy="72" r="25" fill="#dff1e5"/>
  <path d="M228 72 l8 8 l16 -17" fill="none" stroke="#2c8a4e" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  <text x="240" y="116" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" font-weight="bold" fill="#1d2733">Protocolo registrado</text>
  <text x="240" y="138" text-anchor="middle" font-family="Arial, sans-serif" font-size="11" fill="#5b6b7b">Chamado 2026-000512 · Suporte Sistemas</text>
  <rect x="100" y="160" width="280" height="1" fill="#e1e8e3"/>
  <text x="100" y="184" font-family="Arial, sans-serif" font-size="10" fill="#5b6b7b">CONTATO</text>
  <text x="100" y="201" font-family="Arial, sans-serif" font-size="12" fill="#1d2733">Maria Oliveira</text>
  <text x="100" y="228" font-family="Arial, sans-serif" font-size="10" fill="#5b6b7b">PRAZO</text>
  <text x="100" y="245" font-family="Arial, sans-serif" font-size="12" fill="#1d2733">até 3 dias úteis</text>
</svg>`)}`

type De = 'contato' | 'agente' | 'fora'

type Mensagem = {
  id: string
  de: De
  hora: string
  texto?: string
  status?: 'Enviando' | 'Entregue' | 'Lida'
  editada?: boolean
  imagem?: { src: string; alt: string }
  documento?: { nome: string; tamanho: string }
  audio?: { duracao: string }
  citacao?: { autor: string; trecho: string }
  reacao?: { emoji: string; quem: string }
}

const conversa: Mensagem[] = [
  {
    id: 'c1',
    de: 'contato',
    hora: '19:41',
    texto: 'Oi! O boleto do IPTU voltou a dar erro no portal. Segue o print.',
  },
  {
    id: 'c3',
    de: 'agente',
    hora: '19:43',
    texto:
      'Oi, Maria! Recebi o print. Abri o protocolo 2026-000512 com o Financeiro e volto assim que tiver a resposta.',
    status: 'Entregue',
    reacao: { emoji: '❤️', quem: 'Cliente' },
  },
  {
    id: 'c4',
    de: 'fora',
    hora: '19:44',
    texto: 'Falei com o Financeiro pelo celular; retornam até amanhã.',
  },
  {
    id: 'c5',
    de: 'agente',
    hora: '19:45',
    texto: 'Pode tentar de novo agora; o portal foi normalizado pelo Financeiro.',
    citacao: { autor: contato, trecho: 'O boleto do IPTU voltou a dar erro no portal.' },
    editada: true,
    status: 'Lida',
  },
  {
    id: 'c6',
    de: 'contato',
    hora: '19:46',
    texto: 'Deu certo, obrigada!',
  },
]

const conversaMidia: Mensagem[] = [
  {
    id: 'm1',
    de: 'contato',
    hora: '10:02',
    texto: 'Bom dia! Segue o comprovante que vocês pediram.',
  },
  {
    id: 'm2',
    de: 'agente',
    hora: '10:03',
    imagem: { src: comprovante, alt: 'Comprovante de abertura do protocolo' },
    texto: 'Recebi o comprovante e anexei ao protocolo 2026-000512.',
    status: 'Entregue',
  },
  {
    id: 'm3',
    de: 'agente',
    hora: '10:05',
    audio: { duracao: '0:18' },
    status: 'Entregue',
  },
  {
    id: 'm4',
    de: 'contato',
    hora: '10:06',
    texto: 'Perfeito, obrigada pelo áudio!',
  },
]

const mensagensPorEstado: Record<Estado, Mensagem[]> = {
  conversa,
  hoje: conversa,
  midia: conversaMidia,
  'hoje-midia': conversaMidia,
}

const chamados = [
  { nome: 'Maria Oliveira', hora: '19:41', protocolo: '2026-000512', ativo: true },
  { nome: 'João Batista Ferreira', hora: '18:12', protocolo: '2026-000509', ativo: false },
  { nome: 'Condomínio Jardim das Flores', hora: '17:03', protocolo: '2026-000501', ativo: false },
]

// --- a bolha ----------------------------------------------------------------

const chipReacao =
  'caption flex items-center gap-1.5 rounded-full border border-line-soft bg-card px-2 py-0.5 text-ink-soft'

function Bolha({ mensagem, comAutor }: { mensagem: Mensagem; comAutor: boolean }) {
  const minha = mensagem.de !== 'contato'
  // Antes: linha com o nome do atendente em todo balão enviado. Depois: a linha sai, menos no
  // áudio (que não leva apelido no conteúdo e ficaria sem identificação). "Enviada fora do
  // sistema" continua: não é identificação do atendente.
  const rotulo =
    mensagem.de === 'fora'
      ? 'Enviada fora do sistema'
      : minha && (comAutor || Boolean(mensagem.audio))
        ? atendente
        : null
  const larga = Boolean(mensagem.imagem || mensagem.documento || mensagem.audio)

  return (
    <li
      aria-label={minha ? 'Mensagem enviada' : 'Mensagem recebida'}
      className={cn(
        'group/msg flex max-w-[calc(var(--msg-max)*100%)] flex-col gap-1 [--msg-max:0.78]',
        minha ? 'items-end self-end' : 'items-start self-start',
      )}
    >
      <div
        className={cn(
          'flex min-w-0 max-w-[calc(100%/var(--msg-max))] flex-col gap-1 rounded-(--radius-12) border px-3 py-2',
          larga ? 'w-[21.5rem]' : null,
          minha
            ? 'rounded-br-(--radius-6) border-primary bg-primary text-primary-foreground'
            : 'rounded-bl-(--radius-6) border-line bg-card text-foreground',
        )}
      >
        {rotulo && (
          <p
            className={cn(
              'caption font-medium',
              minha ? 'text-primary-foreground' : 'text-ink-soft',
            )}
          >
            {rotulo}
          </p>
        )}
        {mensagem.citacao && (
          <div
            className={cn(
              'caption flex flex-col gap-0.5 rounded-(--radius-6) border-l-4 px-2 py-1.5 text-left',
              minha
                ? 'border-primary-foreground bg-primary-foreground/10 text-primary-foreground'
                : 'border-primary bg-muted text-ink-soft',
            )}
          >
            <span className="font-medium">{mensagem.citacao.autor}</span>
            <span className="line-clamp-2 break-words">{mensagem.citacao.trecho}</span>
          </div>
        )}
        {mensagem.imagem && (
          <img
            src={mensagem.imagem.src}
            alt={mensagem.imagem.alt}
            className="max-w-full rounded-(--radius-8) border border-line-soft bg-card"
          />
        )}
        {mensagem.documento && (
          <div className="flex flex-col overflow-hidden rounded-(--radius-7) border border-line-soft bg-card text-foreground">
            <div className="flex items-center gap-2 px-2.5 py-2">
              <FileText strokeWidth={1.7} className="size-[15px] shrink-0" aria-hidden />
              <span className="min-w-0 flex-1 truncate">{mensagem.documento.nome}</span>
              <span className="mono-num caption shrink-0 text-ink-faint">
                {mensagem.documento.tamanho}
              </span>
            </div>
            <div className="flex items-stretch border-t border-line-soft">
              <span className="flex flex-1 items-center justify-center gap-[5px] border-r border-line-soft py-2 text-[calc(12.5px*var(--text-scale))] text-muted-foreground">
                Visualizar
              </span>
              <span className="flex flex-1 items-center justify-center py-2 text-[calc(12.5px*var(--text-scale))] text-muted-foreground">
                Baixar
              </span>
            </div>
          </div>
        )}
        {mensagem.audio && (
          <div className="flex items-center gap-2 rounded-(--radius-7) bg-primary-foreground/10 px-2 py-1.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-foreground text-primary">
              <Play strokeWidth={1.7} className="size-4" aria-hidden />
            </span>
            <span className="flex h-6 flex-1 items-center gap-[3px]" aria-hidden>
              {[6, 10, 8, 14, 9, 12, 7, 15, 10, 6, 12, 8, 14, 9, 5, 11, 7, 13, 8, 6, 10, 7, 12].map(
                (altura, indice) => (
                  <span
                    key={indice}
                    className="w-[3px] rounded-full bg-primary-foreground/70"
                    style={{ height: `${altura}px` }}
                  />
                ),
              )}
            </span>
            <span className="mono-num caption shrink-0">{mensagem.audio.duracao}</span>
          </div>
        )}
        {mensagem.texto && (
          <p className="break-words whitespace-pre-wrap">
            {mensagem.de === 'agente' ? (
              <>
                <strong>{apelido}:</strong>
                {'\n'}
                {mensagem.texto}
              </>
            ) : (
              mensagem.texto
            )}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-end gap-2">
          <span
            className={cn('mono-num caption', minha ? 'text-primary-foreground' : 'text-ink-soft')}
          >
            {mensagem.hora}
          </span>
          {mensagem.editada && (
            <span
              className={cn(
                'caption font-medium',
                minha ? 'text-primary-foreground' : 'text-ink-soft',
              )}
            >
              · Editada
            </span>
          )}
          {mensagem.status && (
            <span className="caption font-medium text-primary-foreground">· {mensagem.status}</span>
          )}
        </div>
      </div>
      {mensagem.reacao && (
        <ul aria-label="Reações" className="-mt-1 flex flex-wrap justify-end gap-1.5">
          <li
            className={chipReacao}
            aria-label={`${mensagem.reacao.quem} reagiu com ${mensagem.reacao.emoji}`}
          >
            <span className="text-sm" aria-hidden>
              {mensagem.reacao.emoji}
            </span>
            <span aria-hidden>{mensagem.reacao.quem}</span>
          </li>
        </ul>
      )}
    </li>
  )
}

// --- a conversa -------------------------------------------------------------

function Conversa({
  mensagens,
  comAutor,
  nota,
}: {
  mensagens: Mensagem[]
  comAutor: boolean
  nota?: string
}) {
  return (
    <Card role="region" aria-label="Conversa" className="flex min-h-0 flex-col">
      {comAutor && (
        <div className="caption flex shrink-0 items-center gap-2 border-b border-dashed border-line bg-muted px-4 py-2 text-ink-soft">
          Referência: como está hoje, antes da mudança — o nome do atendente aparece uma segunda
          vez, acima do texto.
        </div>
      )}
      {nota && (
        <div className="caption flex shrink-0 items-center gap-2 border-b border-dashed border-line bg-muted px-4 py-2 text-ink-soft">
          {nota}
        </div>
      )}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        <ol className="flex flex-col gap-2">
          {mensagens.map((mensagem) => (
            <Bolha key={mensagem.id} mensagem={mensagem} comAutor={comAutor} />
          ))}
        </ol>
      </div>
      <div className="flex items-end gap-2 border-t border-line-soft p-3">
        <Button variant="ghost" size="icon" aria-label="Anexar arquivo">
          <Paperclip strokeWidth={1.7} aria-hidden />
        </Button>
        <Button variant="ghost" size="icon" aria-label="Emoji">
          <Smile strokeWidth={1.7} aria-hidden />
        </Button>
        <p className="body flex min-h-9 flex-1 items-center rounded-(--radius-7) border border-line bg-card px-3 text-ink-faint">
          Escreva a mensagem
        </p>
        <Button variant="ghost" size="icon" aria-label="Gravar áudio">
          <Mic strokeWidth={1.7} aria-hidden />
        </Button>
        <Button size="icon" aria-label="Enviar mensagem" disabled>
          <SendHorizontal strokeWidth={1.7} aria-hidden />
        </Button>
      </div>
    </Card>
  )
}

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

function listaChamados() {
  return (
    <Card role="region" aria-labelledby="meus-chamados-title" className="min-h-0">
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle id="meus-chamados-title">Meus chamados (3)</CardTitle>
      </CardHeader>
      <nav aria-label="Meus chamados" className="flex-1 overflow-y-auto">
        <ul className="flex flex-col divide-y divide-line-soft border-t border-line-soft">
          {chamados.map((item) => (
            <li key={item.protocolo}>
              <p
                className={cn(
                  'flex flex-col gap-1 border-l-3 border-transparent px-4 py-2.5',
                  item.ativo && 'border-primary bg-accent-soft',
                )}
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="body-strong truncate">{item.nome}</span>
                  <span className="caption shrink-0 text-ink-soft">{item.hora}</span>
                </span>
                <span className="caption flex items-center justify-between gap-2 text-ink-soft">
                  <span className="truncate">Suporte Sistemas</span>
                  <span className="mono-num shrink-0 text-ink-faint">{item.protocolo}</span>
                </span>
              </p>
            </li>
          ))}
        </ul>
      </nav>
    </Card>
  )
}

function PainelDireita() {
  return (
    <Card
      role="region"
      aria-label="Fila, pendentes, assuntos e histórico"
      className="min-h-0 max-lg:hidden"
    >
      <Tabs defaultValue="fila" className="min-h-0 flex-1 px-5 pb-5">
        <TabsList>
          <TabsTrigger value="fila">Fila</TabsTrigger>
          <TabsTrigger value="pendentes">Pendentes</TabsTrigger>
          <TabsTrigger value="assuntos">Assuntos</TabsTrigger>
          <TabsTrigger value="historico">Histórico</TabsTrigger>
        </TabsList>
        <TabsContent value="fila" className="min-h-0 overflow-y-auto">
          <ul className="flex flex-col gap-2 pt-2">
            {[
              ['Cláudia Menezes', 'Segunda via do IPTU', '19:38'],
              ['Carlos Eduardo Lima', 'Erro no cadastro do imóvel', '19:31'],
              ['Marina Alves', 'Boleto do ISS em atraso', '19:22'],
            ].map(([nome, assunto, hora]) => (
              <li
                key={nome}
                className="flex flex-col gap-1 rounded-(--radius-9) border border-line-soft px-3 py-2"
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="body-strong truncate">{nome}</span>
                  <span className="caption shrink-0 text-ink-faint">{hora}</span>
                </span>
                <span className="caption truncate text-ink-soft">{assunto}</span>
              </li>
            ))}
          </ul>
        </TabsContent>
        <TabsContent value="pendentes" className="min-h-0 overflow-y-auto">
          <p className="caption px-1 py-4 text-ink-soft">Nenhum chamado pendente no momento.</p>
        </TabsContent>
        <TabsContent value="assuntos" className="min-h-0 overflow-y-auto">
          <p className="caption px-1 py-4 text-ink-soft">Nenhum assunto em acompanhamento.</p>
        </TabsContent>
        <TabsContent value="historico" className="min-h-0 overflow-y-auto">
          <p className="caption px-1 py-4 text-ink-soft">
            Os atendimentos encerrados do contato aparecem aqui.
          </p>
        </TabsContent>
      </Tabs>
    </Card>
  )
}

// --- a tela ----------------------------------------------------------------

export default function Prototype725() {
  const [tema] = useState<Tema>(temaInicial)
  const [estado] = useState<Estado>(estadoInicial)
  const comAutor = estado === 'hoje' || estado === 'hoje-midia'
  const usuario = atendente

  return (
    <Shell tema={tema} usuario={usuario}>
      <Topbar
        wrapTitle
        breadcrumb={`Chamados · ${setor} · ${protocolo}`}
        title={contato}
        subtitle={<p className="caption text-ink-soft">{telefone}</p>}
        action={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button>
              <CircleCheck strokeWidth={1.7} aria-hidden />
              Encerrar
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="Mais ações"
                    title="Mais ações"
                  />
                }
              >
                <MoreHorizontal strokeWidth={1.7} aria-hidden />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-48">
                <DropdownMenuItem onClick={() => undefined}>
                  <Undo2 strokeWidth={1.7} aria-hidden />
                  Devolver à fila
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => undefined}>
                  <Pause strokeWidth={1.7} aria-hidden />
                  Colocar como pendente
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onClick={() => undefined}>
                  Cancelar chamado
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        }
      />
      <div className="flex min-h-0 w-full flex-1 flex-col gap-3 px-4 py-3 md:px-[30px] md:py-[30px]">
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] gap-4 xl:grid-cols-[260px_minmax(0,1fr)_320px]">
          {listaChamados()}
          <Conversa
            mensagens={mensagensPorEstado[estado]}
            comAutor={comAutor}
            nota={
              estado === 'midia'
                ? 'Proposta: no áudio, a linha com o nome do atendente permanece — o áudio não leva apelido, então seria o único balão enviado sem identificação.'
                : undefined
            }
          />
          <PainelDireita />
        </div>
      </div>

      {captura ? null : (
        <div className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 flex-wrap items-center justify-center gap-1 rounded-(--radius-12) border border-line bg-card px-2 py-1.5 shadow-(--shadow)">
          <span className="body-strong px-2">Protótipo #725 · nome do atendente no balão</span>
          <span className="mx-1 h-5 border-l border-line" />
          {(
            [
              ['conversa', 'Proposta'],
              ['hoje', 'Como está hoje'],
              ['midia', 'Proposta · mídia'],
              ['hoje-midia', 'Hoje · mídia'],
            ] as const
          ).map(([valor, texto]) => (
            <Button
              key={valor}
              size="sm"
              variant={valor === estado ? 'default' : 'outline'}
              onClick={() => trocarParam({ estado: valor })}
            >
              {texto}
            </Button>
          ))}
          <span className="mx-1 h-5 border-l border-line" />
          <Button
            size="sm"
            variant="ghost"
            onClick={() => trocarParam({ tema: tema === 'escuro' ? 'claro' : 'escuro' })}
          >
            {tema === 'escuro' ? 'Tema claro' : 'Tema escuro'}
          </Button>
        </div>
      )}
    </Shell>
  )
}
