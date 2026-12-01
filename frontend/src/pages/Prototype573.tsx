// PROTÓTIPO #573 — descartável, não vai para a main.
// Plano: uma versão do bloco da transcrição abaixo do player, no balão do áudio
// recebido, com os cinco estados da spec na mesma conversa: Transcrever,
// Transcrevendo…, o texto, a falha com Tentar de novo e o áudio longo demais.
// O áudio enviado, a mensagem apagada e a mídia indisponível não mostram nada.
// Telas: ?prototype=573&tela=chamado|encerrado&tema=claro|escuro&captura=1
// Dados fictícios (o repositório é público).
import {
  AudioLines,
  Bell,
  BookUser,
  Boxes,
  Building2,
  ClipboardCheck,
  Landmark,
  LayoutDashboard,
  Loader2,
  Lock,
  MessagesSquare,
  Mic,
  Paperclip,
  QrCode,
  RotateCcw,
  SendHorizontal,
  Smile,
  Tags,
  TimerOff,
  TriangleAlert,
} from 'lucide-react'
import { type CSSProperties, useEffect, useRef, useState } from 'react'
import symbol from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo.svg'
import symbolDark from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo-escuro.svg'
import { AudioPlayer } from '@/components/AudioPlayer'
import { Topbar } from '@/components/Topbar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

// --- dados fictícios -------------------------------------------------------

type Direcao = 'inbound' | 'outbound'
type Estado = 'none' | 'processing' | 'done' | 'failed' | 'too_long'

type Entry = {
  id: string
  at: string
  direction: Direcao
  body?: string
  status?: string
  audio?: { src: string; durationSeconds: number }
  // Estado inicial da transcrição do áudio recebido; ausente = não tem bloco.
  transcription?: Estado
  // Texto que aparece quando a transcrição fica pronta.
  text?: string
  deleted?: boolean
  unavailable?: boolean
}

const textoIptu =
  'Bom dia! O boleto do IPTU deste ano veio com o vencimento em 10 de fevereiro, mas no site de vocês aparece 15 de fevereiro. Eu paguei no dia 12 e agora estou com medo de ter pago depois do prazo e vir multa. Pode confirmar qual é a data certa?'

const textoCadastro =
  'Oi, boa tarde. Preciso atualizar o telefone do meu cadastro, porque o número antigo não existe mais. O novo é este mesmo por onde estou falando. Também queria saber se preciso mandar algum documento.'

const conversa: Entry[] = [
  {
    id: 'texto-1',
    at: '09:40',
    direction: 'inbound',
    body: 'Bom dia! Consegue me ajudar com o IPTU?',
  },
  {
    id: 'texto-2',
    at: '09:40',
    direction: 'outbound',
    body: 'Bom dia, Maria! Claro. Pode me contar o que está acontecendo.',
    status: 'Entregue',
  },
  {
    id: 'estado-transcrever',
    at: '09:41',
    direction: 'inbound',
    audio: { src: '/prototype/audio-32s.ogg', durationSeconds: 32 },
    transcription: 'none',
    text: textoIptu,
  },
  {
    id: 'estado-transcrevendo',
    at: '09:43',
    direction: 'inbound',
    audio: { src: '/prototype/audio-64s.ogg', durationSeconds: 64 },
    transcription: 'processing',
    text: textoCadastro,
  },
  {
    id: 'estado-texto',
    at: '09:45',
    direction: 'inbound',
    audio: { src: '/prototype/audio-48s.ogg', durationSeconds: 48 },
    transcription: 'done',
    text: textoIptu,
  },
  {
    id: 'estado-falha',
    at: '09:47',
    direction: 'inbound',
    audio: { src: '/prototype/audio-21s.ogg', durationSeconds: 21 },
    transcription: 'failed',
    text: textoCadastro,
  },
  {
    id: 'estado-longo',
    at: '09:49',
    direction: 'inbound',
    audio: { src: '/prototype/audio-12min.ogg', durationSeconds: 760 },
    transcription: 'too_long',
  },
  {
    id: 'estado-enviado',
    at: '09:52',
    direction: 'outbound',
    audio: { src: '/prototype/audio-18s.ogg', durationSeconds: 18 },
    status: 'Entregue',
  },
  {
    id: 'estado-apagada',
    at: '09:54',
    direction: 'inbound',
    deleted: true,
  },
  {
    id: 'estado-indisponivel',
    at: '09:56',
    direction: 'inbound',
    unavailable: true,
  },
]

const minhas = [
  { id: 1, name: 'Maria Oliveira', protocol: '2026-000123', at: '09:40', active: true },
  { id: 2, name: 'José Ferreira', protocol: '2026-000124', at: '09:31', active: false },
  { id: 3, name: 'Ana Paula Souza', protocol: '2026-000125', at: '09:18', active: false },
]

// --- bloco da transcrição --------------------------------------------------

// Abaixo do player, separado por um fio: o estado da transcrição daquele áudio.
// O texto é selecionável e copiável como qualquer texto do balão.
function TranscriptionBlock({
  estado,
  texto,
  onTranscrever,
}: {
  estado: Estado
  texto?: string
  onTranscrever: () => void
}) {
  return (
    <div
      data-slot="audio-transcription"
      className="mt-0.5 flex flex-col gap-1.5 border-t border-line-soft pt-2"
    >
      {estado === 'none' && (
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2.5 self-start text-ink-soft hover:text-foreground"
          onClick={onTranscrever}
        >
          <AudioLines strokeWidth={1.7} aria-hidden />
          Transcrever
        </Button>
      )}
      {estado === 'processing' && (
        <p
          role="status"
          aria-live="polite"
          className="caption flex items-center gap-2 text-ink-soft"
        >
          <Loader2 strokeWidth={1.7} className="size-[15px] shrink-0 animate-spin" aria-hidden />
          Transcrevendo…
        </p>
      )}
      {estado === 'done' && (
        <>
          <p className="caption text-ink-faint">Transcrição</p>
          <p className="cursor-text whitespace-pre-wrap break-words select-text">{texto}</p>
        </>
      )}
      {estado === 'failed' && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <p className="caption flex items-center gap-1.5 text-ink-soft">
            <TriangleAlert
              strokeWidth={1.7}
              className="size-[15px] shrink-0 text-destructive"
              aria-hidden
            />
            Não foi possível transcrever.
          </p>
          <Button variant="outline" size="sm" onClick={onTranscrever}>
            <RotateCcw strokeWidth={1.7} aria-hidden />
            Tentar de novo
          </Button>
        </div>
      )}
      {estado === 'too_long' && (
        <p className="caption flex items-center gap-1.5 text-ink-soft">
          <TimerOff strokeWidth={1.7} className="size-[15px] shrink-0" aria-hidden />
          Áudio longo demais para transcrever
        </p>
      )}
    </div>
  )
}

// --- balão -----------------------------------------------------------------

function Bubble({
  entry,
  estado,
  modern,
  onTranscrever,
}: {
  entry: Entry
  estado: Estado
  modern: boolean
  onTranscrever: () => void
}) {
  const outbound = entry.direction === 'outbound'
  const tom = modern && outbound ? 'text-primary-foreground' : 'text-ink-soft'
  return (
    <li
      id={entry.id}
      aria-label={outbound ? 'Mensagem enviada' : 'Mensagem recebida'}
      data-slot="message-bubble-row"
      className={cn(
        'flex max-w-[78%] flex-col gap-1',
        outbound ? 'items-end self-end' : 'items-start self-start',
      )}
    >
      <div
        data-slot="message-bubble"
        className={cn(
          'flex min-w-0 flex-col gap-1 rounded-(--radius-12) border px-3 py-2',
          // O áudio recebido usa a largura do cartão da prévia (21,5 rem), para o texto da
          // transcrição ter linha de leitura; o player ocupa a largura toda. O áudio enviado
          // continua na largura do player (18 rem).
          !outbound && entry.audio && 'w-[21.5rem] max-w-full',
          modern
            ? outbound
              ? 'rounded-br-(--radius-6) border-primary bg-primary text-primary-foreground'
              : 'rounded-bl-(--radius-6) border-line bg-card'
            : outbound
              ? 'border-accent-soft bg-accent-soft'
              : 'border-line-soft bg-card',
        )}
      >
        {entry.deleted ? (
          <p className="italic text-ink-soft">Mensagem excluída no XET</p>
        ) : entry.unavailable ? (
          <p className="italic text-ink-soft">Arquivo não pôde ser baixado</p>
        ) : entry.body ? (
          <p className="whitespace-pre-wrap break-words">{entry.body}</p>
        ) : entry.audio ? (
          <>
            <AudioPlayer
              src={entry.audio.src}
              label="Áudio"
              durationSeconds={entry.audio.durationSeconds}
              className={outbound ? 'w-72 max-w-full' : 'w-full'}
            />
            {entry.transcription && (
              <TranscriptionBlock
                estado={estado}
                texto={entry.text}
                onTranscrever={onTranscrever}
              />
            )}
          </>
        ) : null}
        <div className="flex flex-wrap items-center justify-end gap-2">
          <span className={cn('mono-num caption', tom)}>{entry.at}</span>
          {entry.status && <span className={cn('caption font-medium', tom)}>· {entry.status}</span>}
        </div>
      </div>
    </li>
  )
}

// --- partes da tela --------------------------------------------------------

function Sidebar({ tema }: { tema: Tema }) {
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
    <aside className="flex w-(--sidebar-width) shrink-0 flex-col gap-1 border-r border-line bg-sidebar px-2 py-3">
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
          <p className="body-strong truncate">Thiago</p>
          <p className="caption truncate text-ink-soft">Atendente</p>
        </div>
      </div>
    </aside>
  )
}

function Shell({ tema, children }: { tema: Tema; children: React.ReactNode }) {
  return (
    <div
      className="flex h-dvh flex-col bg-background text-foreground"
      style={{ '--header-height': '3.5rem' } as CSSProperties}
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
        <Sidebar tema={tema} />
        {/* O main zera --header-height: a Topbar é sticky dentro dele, e o cabeçalho do app
            fica fora da rolagem. */}
        <main
          className="flex min-h-0 min-w-0 flex-1 flex-col"
          style={{ '--header-height': '0px' } as CSSProperties}
        >
          {children}
        </main>
      </div>
    </div>
  )
}

function Composer() {
  return (
    <div className="flex items-end gap-2 border-t border-line-soft px-4 py-3">
      <Button variant="ghost" size="icon" aria-label="Anexar arquivo">
        <Paperclip strokeWidth={1.7} aria-hidden />
      </Button>
      <Button variant="ghost" size="icon" aria-label="Escolher emoji">
        <Smile strokeWidth={1.7} aria-hidden />
      </Button>
      <Textarea
        aria-label="Mensagem"
        placeholder="Escreva a mensagem"
        rows={1}
        className="max-h-40 min-h-9"
      />
      <Button variant="ghost" size="icon" aria-label="Gravar áudio">
        <Mic strokeWidth={1.7} aria-hidden />
      </Button>
      <Button size="icon" aria-label="Enviar mensagem">
        <SendHorizontal strokeWidth={1.7} aria-hidden />
      </Button>
    </div>
  )
}

function ListaMeusChamados() {
  return (
    <Card className="flex min-h-0 flex-col">
      <CardHeader>
        <CardTitle>Meus chamados (3)</CardTitle>
      </CardHeader>
      <div className="min-h-0 flex-1 overflow-y-auto py-2">
        {minhas.map((item) => (
          <div
            key={item.id}
            className={cn(
              'flex cursor-pointer flex-col gap-0.5 border-l-2 px-4 py-2.5',
              item.active ? 'border-primary bg-accent-soft' : 'border-transparent hover:bg-muted',
            )}
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="body-strong truncate">{item.name}</span>
              <span className="mono-num caption shrink-0 text-ink-faint">{item.at}</span>
            </div>
            <span className="caption truncate text-ink-soft">
              <span className="mono-num">{item.protocol}</span> · Suporte Sistemas
            </span>
          </div>
        ))}
      </div>
    </Card>
  )
}

function Ficha({ encerrado }: { encerrado: boolean }) {
  const campo = (rotulo: string, valor: string) => (
    <div className="flex flex-col gap-0.5">
      <span className="label text-ink-soft">{rotulo}</span>
      <span className="break-words">{valor}</span>
    </div>
  )
  return (
    <Card role="region" aria-labelledby="atendimento-title" className="min-h-0">
      <CardHeader>
        <CardTitle id="atendimento-title">Atendimento</CardTitle>
      </CardHeader>
      <Tabs defaultValue="details" className="min-h-0 flex-1 px-5 pb-5">
        <TabsList>
          <TabsTrigger value="details">Detalhes</TabsTrigger>
          <TabsTrigger value="history">Histórico</TabsTrigger>
        </TabsList>
        <TabsContent value="details" className="flex flex-col gap-3 pt-3 text-sm">
          <div className="flex flex-col gap-0.5">
            <span className="label text-ink-soft">Protocolo</span>
            <span className="mono-num">2026-000123</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="label text-ink-soft">Situação</span>
            {encerrado ? (
              <Badge tone="neutral">Encerrado</Badge>
            ) : (
              <Badge tone="success">Em atendimento</Badge>
            )}
          </div>
          {campo('Canal', 'WhatsApp')}
          {campo('Setor', 'Suporte Sistemas')}
          {campo('Contato', 'Maria Oliveira')}
          {campo('Telefone', '(19) 99999-0001')}
          {campo('Órgão', 'Prefeitura de Hortolândia — Hortolândia')}
          {campo('Responsável', 'Você')}
          {campo('Chegada', '01/12/2026 09:38')}
          {encerrado && campo('Encerrado em', '01/12/2026 09:58')}
          {encerrado && campo('Assunto', 'Dúvida sobre o IPTU 2027')}
          {encerrado && campo('Resolução', 'Data de vencimento confirmada: 10/02/2027.')}
          <div className="flex flex-col gap-1">
            <span className="label text-ink-soft">Módulos</span>
            <span className="flex flex-wrap gap-1">
              <Badge variant="tag">Protocolo</Badge>
            </span>
          </div>
        </TabsContent>
      </Tabs>
    </Card>
  )
}

// --- tela ------------------------------------------------------------------

type Tema = 'claro' | 'escuro'
type Tela = 'chamado' | 'encerrado'

const params = new URLSearchParams(window.location.search)
const temaParam = (params.get('tema') ?? 'claro') as Tema
const telaParam = (params.get('tela') ?? 'chamado') as Tela
const captura = params.get('captura') === '1'

const telas: { id: Tela; titulo: string }[] = [
  { id: 'chamado', titulo: 'Chamados (chamado aberto)' },
  { id: 'encerrado', titulo: 'Atendimento encerrado' },
]

export default function Prototype573() {
  const [tema, setTema] = useState<Tema>(temaParam)
  const [tela, setTela] = useState<Tela>(telaParam)
  // O estado de cada áudio que a pessoa transcreve aqui; o resto vem do dado fictício.
  const [estados, setEstados] = useState<Record<string, Estado>>({})
  const lista = useRef<HTMLDivElement>(null)
  const timers = useRef<number[]>([])

  useEffect(() => {
    document.documentElement.dataset.theme = tema === 'escuro' ? 'dark' : 'light'
  }, [tema])

  // Como a tela real: abre no começo da conversa, para os estados aparecerem na ordem.
  useEffect(() => {
    lista.current?.scrollTo({ top: 0 })
  }, [])

  // Troca de tela e tema pela URL, para o endereço ser compartilhável.
  useEffect(() => {
    const url = new URL(window.location.href)
    url.searchParams.set('tela', tela)
    url.searchParams.set('tema', tema)
    window.history.replaceState(null, '', url)
  }, [tela, tema])

  useEffect(
    () => () => {
      for (const timer of timers.current) window.clearTimeout(timer)
    },
    [],
  )

  const estadoDe = (entry: Entry): Estado => estados[entry.id] ?? entry.transcription ?? 'none'

  // O clique mostra Transcrevendo… na hora e o texto aparece sozinho quando fica pronto,
  // como o aviso em tempo real fará na tela real.
  const transcrever = (id: string) => {
    setEstados((atual) => ({ ...atual, [id]: 'processing' }))
    timers.current.push(
      window.setTimeout(() => {
        setEstados((atual) => ({ ...atual, [id]: 'done' }))
      }, 1800),
    )
  }

  const conversaCard = (
    <Card role="region" aria-label="Conversa" className="flex min-h-0 flex-col">
      <div ref={lista} data-slot="message-list" className="flex-1 overflow-y-auto px-4 py-4">
        <ol className="flex flex-col gap-2">
          {conversa.map((entry) => (
            <Bubble
              key={entry.id}
              entry={entry}
              estado={estadoDe(entry)}
              modern={tela === 'chamado'}
              onTranscrever={() => transcrever(entry.id)}
            />
          ))}
        </ol>
      </div>
      {tela === 'encerrado' ? (
        <div
          aria-label="Só leitura"
          className="caption flex items-center gap-2 border-t border-line-soft bg-muted px-4 py-3 text-ink-soft"
        >
          <Lock strokeWidth={1.7} className="size-[15px] shrink-0" aria-hidden />
          <span>
            <span className="font-medium text-foreground">Só leitura.</span> Encerrado em{' '}
            <span className="mono-num">01/12/2026 09:58</span> por você.
          </span>
        </div>
      ) : (
        <Composer />
      )}
    </Card>
  )

  return (
    <Shell tema={tema}>
      {tela === 'chamado' ? (
        <>
          <Topbar
            back={{ to: '/chamados', label: 'Voltar à lista' }}
            breadcrumb="Suporte Sistemas · 2026-000123"
            title="Maria Oliveira"
            subtitle={<p className="caption text-ink-soft">(19) 99999-0001</p>}
            action={
              <div className="flex items-center gap-2">
                <Button variant="ghost">Transferir</Button>
                <Button variant="outline">Encerrar</Button>
              </div>
            }
          />
          <div className="grid min-h-0 flex-1 grid-cols-[260px_minmax(0,1fr)_320px] gap-4 px-4 py-4 md:px-[30px] md:py-[30px]">
            <ListaMeusChamados />
            {conversaCard}
            <Ficha encerrado={false} />
          </div>
        </>
      ) : (
        <>
          <Topbar
            back={{ to: '/atendimentos', label: 'Voltar à lista' }}
            breadcrumb="Suporte Sistemas · 2026-000123"
            title="Maria Oliveira"
            subtitle={<p className="caption text-ink-soft">(19) 99999-0001</p>}
            action={<Button variant="outline">Corrigir</Button>}
          />
          <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_380px] gap-4 px-4 py-4 md:px-[30px] md:py-[30px]">
            {conversaCard}
            <Ficha encerrado />
          </div>
        </>
      )}

      {!captura && (
        <div className="fixed bottom-3 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-lg border border-line bg-card p-2 text-xs shadow-lg">
          <span className="min-w-44 pl-2 text-center font-medium">
            Versão única · bloco abaixo do áudio
          </span>
          <label className="flex items-center gap-1">
            Tela
            <select
              aria-label="Tela"
              className="rounded-(--radius-7) border border-line bg-card px-1.5 py-1"
              value={tela}
              onChange={(event) => setTela(event.target.value as Tela)}
            >
              {telas.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.titulo}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1">
            Tema
            <select
              aria-label="Tema"
              className="rounded-(--radius-7) border border-line bg-card px-1.5 py-1"
              value={tema}
              onChange={(event) => setTema(event.target.value as Tema)}
            >
              <option value="claro">Claro</option>
              <option value="escuro">Escuro</option>
            </select>
          </label>
          <Button variant="outline" size="sm" onClick={() => setEstados({})}>
            Reiniciar estados
          </Button>
        </div>
      )}
    </Shell>
  )
}
