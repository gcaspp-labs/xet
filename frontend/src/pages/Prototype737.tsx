// PROTÓTIPO #737 — descartável, não vai para a main.
// Uma proposta (ajuste de tela existente): a ação "Baixar" junto da miniatura da imagem na
// conversa, para imagem recebida e enviada, na tela Chamados e na ficha de Atendimento encerrado
// (só leitura). O visualizador ampliado continua sem Baixar.
//   ?prototype=737&variant=A|B|C&tela=chamados|encerrado&tema=claro|escuro&captura=1
// Dados fictícios (o repositório é público).
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog'
import {
  Bell,
  BookUser,
  Boxes,
  Building2,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Landmark,
  LayoutDashboard,
  Lock,
  Maximize,
  Menu,
  MessagesSquare,
  Minus,
  Plus,
  QrCode,
  SendHorizontal,
  Tags,
  X,
} from 'lucide-react'
import {
  type CSSProperties,
  type ReactNode,
  type WheelEvent,
  useRef,
  useState,
} from 'react'
import symbol from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo.svg'
import symbolDark from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo-escuro.svg'
import { Topbar } from '@/components/Topbar'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogClose } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

// --- parâmetros -------------------------------------------------------------

type Variante = 'A' | 'B' | 'C'
type Tela = 'chamados' | 'encerrado'
type Tema = 'claro' | 'escuro'

const params = new URLSearchParams(window.location.search)
const varianteInicial = (params.get('variant') ?? 'B') as Variante
const telaInicial = (params.get('tela') ?? 'chamados') as Tela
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

const nomeVariante: Record<Variante, string> = {
  A: 'A (abaixo da imagem, com a palavra)',
  B: 'B (sobre a imagem, com a palavra)',
  C: 'C (sobre a imagem, só o ícone)',
}

// --- dados fictícios --------------------------------------------------------

const contato = 'Maria Oliveira'
const telefone = '(19) 99999-0001'
const organizacao = 'Prefeitura de Hortolândia — Hortolândia'
const setor = 'Suporte Sistemas'
const protocolo = '2026-000512'

// Imagens falsas em data URI: a captura não depende de API nem de arquivo real.
function svgUri(svg: string) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

const printErro = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300" viewBox="0 0 480 300">
  <rect width="480" height="300" fill="#eef1f5"/>
  <rect width="480" height="34" fill="#173b6c"/>
  <circle cx="18" cy="17" r="6" fill="#f2b33d"/>
  <text x="32" y="21" font-family="Arial, sans-serif" font-size="11" fill="#ffffff">Portal do Contribuinte · Hortolândia</text>
  <rect x="34" y="58" width="412" height="206" rx="8" fill="#ffffff" stroke="#d7dde6"/>
  <text x="54" y="86" font-family="Arial, sans-serif" font-size="14" font-weight="bold" fill="#1d2733">Emissão de boleto</text>
  <rect x="54" y="104" width="372" height="64" rx="6" fill="#fdecec" stroke="#e7a2a2"/>
  <circle cx="76" cy="126" r="9" fill="#c0392b"/>
  <text x="72" y="130" font-family="Arial, sans-serif" font-size="12" font-weight="bold" fill="#ffffff">!</text>
  <text x="94" y="124" font-family="Arial, sans-serif" font-size="12" font-weight="bold" fill="#a1261a">Não foi possível gerar o boleto</text>
  <text x="94" y="142" font-family="Arial, sans-serif" font-size="11" fill="#7a2a22">Erro 502 na comunicação com a prefeitura.</text>
  <text x="94" y="157" font-family="Arial, sans-serif" font-size="11" fill="#7a2a22">Tente novamente em alguns minutos.</text>
  <rect x="54" y="188" width="250" height="9" rx="4" fill="#dfe4eb"/>
  <rect x="54" y="206" width="310" height="9" rx="4" fill="#e8ecf1"/>
  <rect x="54" y="224" width="180" height="9" rx="4" fill="#e8ecf1"/>
  <rect x="54" y="248" width="94" height="26" rx="5" fill="#173b6c"/>
  <text x="72" y="265" font-family="Arial, sans-serif" font-size="11" fill="#ffffff">Tentar de novo</text>
</svg>`)

const comprovante = svgUri(`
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
</svg>`)

const printAjuda = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300" viewBox="0 0 480 300">
  <rect width="480" height="300" fill="#f5f3ee"/>
  <rect width="480" height="30" fill="#2f5d50"/>
  <text x="16" y="20" font-family="Arial, sans-serif" font-size="11" fill="#ffffff">Ajuda · Boleto do IPTU</text>
  <text x="40" y="66" font-family="Arial, sans-serif" font-size="16" font-weight="bold" fill="#1d2733">Como emitir a segunda via</text>
  <rect x="40" y="86" width="400" height="1" fill="#ddd8cc"/>
  <text x="40" y="114" font-family="Arial, sans-serif" font-size="12" fill="#3b4652">1. Entre no Portal do Contribuinte com o CPF do titular.</text>
  <text x="40" y="138" font-family="Arial, sans-serif" font-size="12" fill="#3b4652">2. Abra "IPTU" e escolha o exercício de 2026.</text>
  <text x="40" y="162" font-family="Arial, sans-serif" font-size="12" fill="#3b4652">3. Clique em "Segunda via" e confirme os dados.</text>
  <rect x="40" y="184" width="400" height="72" rx="6" fill="#e8efe9"/>
  <text x="56" y="208" font-family="Arial, sans-serif" font-size="11" font-weight="bold" fill="#2f5d50">Se o erro continuar</text>
  <text x="56" y="226" font-family="Arial, sans-serif" font-size="11" fill="#3b4652">Fale com o Suporte Sistemas pelo WhatsApp.</text>
  <text x="56" y="243" font-family="Arial, sans-serif" font-size="11" fill="#3b4652">Atendimento de segunda a sexta, das 8h às 17h.</text>
</svg>`)

const figurinha = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">
  <rect width="160" height="160" rx="20" fill="#fff6d8"/>
  <circle cx="80" cy="78" r="46" fill="#ffd75e"/>
  <circle cx="64" cy="68" r="6" fill="#3b2e12"/>
  <circle cx="96" cy="68" r="6" fill="#3b2e12"/>
  <path d="M58 96 q22 20 44 0" fill="none" stroke="#3b2e12" stroke-width="7" stroke-linecap="round"/>
  <circle cx="52" cy="88" r="8" fill="#f7b500" opacity=".6"/>
  <circle cx="108" cy="88" r="8" fill="#f7b500" opacity=".6"/>
</svg>`)

type Mensagem = {
  id: string
  de: 'contato' | 'agente'
  hora: string
  texto?: string
  imagem?: { src: string; nome?: string; estado?: 'entregue' | 'enviando' }
  figurinha?: boolean
  documento?: { nome: string; tamanho: string }
  indisponivel?: boolean
}

const conversaChamados: Mensagem[] = [
  {
    id: 'm1',
    de: 'contato',
    hora: '19:41',
    texto: 'Oi! O boleto do IPTU voltou a dar erro no portal. Segue o print.',
  },
  { id: 'm2', de: 'contato', hora: '19:41', imagem: { src: printErro } },
  {
    id: 'm3',
    de: 'agente',
    hora: '19:43',
    texto:
      'Oi, Maria! Recebi o print. Abri o protocolo 2026-000512 com o Financeiro e volto assim que tiver a resposta.',
  },
  {
    id: 'm4',
    de: 'agente',
    hora: '19:43',
    imagem: { src: comprovante, nome: 'protocolo-2026-000512.png', estado: 'entregue' },
  },
  {
    id: 'm5',
    de: 'agente',
    hora: '19:44',
    imagem: { src: printAjuda, nome: 'print-ajuda.png', estado: 'enviando' },
  },
  { id: 'm6', de: 'contato', hora: '19:45', texto: 'Obrigada!' },
]

const conversaEncerrado: Mensagem[] = [
  ...conversaChamados.filter((mensagem) => mensagem.id !== 'm5'),
  { id: 'm7', de: 'contato', hora: '19:46', figurinha: true },
  {
    id: 'm8',
    de: 'contato',
    hora: '19:47',
    documento: { nome: 'boleto-iptu-novembro.pdf', tamanho: '184 KB' },
  },
  { id: 'm9', de: 'contato', hora: '19:48', indisponivel: true },
  { id: 'm10', de: 'contato', hora: '19:49', texto: 'Melhorou, obrigada pelo retorno!' },
]

// --- a ação Baixar, nas três apresentações ---------------------------------

const baixarFoco =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

function LinkBaixar({
  href,
  nome,
  variante,
  className,
}: {
  href: string
  nome: string
  variante: Variante
  className?: string
}) {
  const comum = {
    href,
    download: nome,
    title: nome,
    'aria-label': `Baixar ${nome}`,
  }
  if (variante === 'A') {
    // Abaixo da miniatura, com a palavra. Não cobre a imagem e não separa a imagem da legenda
    // quando existir; o alvo no celular tem 44 px de altura.
    return (
      <a
        {...comum}
        className={cn(
          buttonVariants({ variant: 'ghost', size: 'sm' }),
          'h-8 self-start px-2 text-ink-soft hover:text-foreground max-md:h-11',
          baixarFoco,
          className,
        )}
      >
        <Download strokeWidth={1.7} aria-hidden />
        Baixar
      </a>
    )
  }
  if (variante === 'B') {
    // Sobre a miniatura, canto inferior direito, sempre visível e com a palavra. O fundo escuro
    // translúcido mantém o contraste sobre qualquer imagem, clara ou escura.
    return (
      <a
        {...comum}
        className={cn(
          'absolute right-2 bottom-2 inline-flex h-8 items-center gap-1.5 rounded-full bg-(--overlay)/80 px-2.5 text-[calc(12.5px*var(--text-scale))] font-medium text-on-overlay shadow-(--shadow) backdrop-blur-sm hover:bg-(--overlay) max-md:h-11 max-md:px-3',
          baixarFoco,
          className,
        )}
      >
        <Download strokeWidth={1.7} className="size-[15px]" aria-hidden />
        Baixar
      </a>
    )
  }
  // Sobre a miniatura, só o ícone (com o nome no title e no nome acessível); a palavra aparece
  // ao passar o mouse ou focar pelo teclado. No celular fica o ícone com alvo de 44 px.
  return (
    <a
      {...comum}
      className={cn(
        'group absolute right-2 bottom-2 inline-flex h-8 items-center gap-1 rounded-full bg-(--overlay)/80 px-2 text-on-overlay shadow-(--shadow) backdrop-blur-sm hover:bg-(--overlay) max-md:size-11 max-md:justify-center max-md:px-0',
        baixarFoco,
        className,
      )}
    >
      <Download strokeWidth={1.7} className="size-[15px]" aria-hidden />
      <span className="max-w-0 overflow-hidden whitespace-nowrap text-[calc(12.5px*var(--text-scale))] font-medium transition-[max-width] duration-150 group-hover:max-w-20 group-focus-visible:max-w-20 max-md:hidden">
        Baixar
      </span>
    </a>
  )
}

// --- visualizador ampliado (o de hoje, sem Baixar) --------------------------

const MIN_ZOOM = 1
const MAX_ZOOM = 5
const BUTTON_STEP = 0.5
const WHEEL_STEP = 0.25
const DOUBLE_CLICK_ZOOM = 2

type View = { scale: number; x: number; y: number }
const initialView: View = { scale: MIN_ZOOM, x: 0, y: 0 }
const barButton = 'text-on-overlay hover:bg-on-overlay/15 hover:text-on-overlay'

function Visualizador({
  src,
  aberto,
  aoFechar,
}: {
  src: string
  aberto: boolean
  aoFechar: () => void
}) {
  const [view, setView] = useState<View>(initialView)
  const [dragging, setDragging] = useState(false)
  const drag = useRef<{ x: number; y: number; originX: number; originY: number } | null>(null)

  const zoomBy = (delta: number) =>
    setView((atual) => zoomTo(atual, atual.scale + delta))
  const fit = () => setView(initialView)
  const fechar = () => {
    drag.current = null
    setDragging(false)
    setView(initialView)
    aoFechar()
  }
  const onWheel = (event: WheelEvent) =>
    zoomBy(event.deltaY < 0 ? WHEEL_STEP : -WHEEL_STEP)

  return (
    <Dialog open={aberto} onOpenChange={(proximo) => !proximo && fechar()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-(--overlay)" />
        <DialogPrimitive.Popup
          aria-label="Imagem ampliada"
          className="fixed inset-0 z-50 flex flex-col outline-none"
        >
          <div className="relative z-10 flex items-center justify-end gap-1 bg-(--overlay) p-3 text-on-overlay">
            <span className="mono-num caption mr-2" aria-label="Zoom atual">
              {Math.round(view.scale * 100)}%
            </span>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Diminuir zoom"
              className={barButton}
              disabled={view.scale <= MIN_ZOOM}
              onClick={() => zoomBy(-BUTTON_STEP)}
            >
              <Minus strokeWidth={1.7} />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Aumentar zoom"
              className={barButton}
              disabled={view.scale >= MAX_ZOOM}
              onClick={() => zoomBy(BUTTON_STEP)}
            >
              <Plus strokeWidth={1.7} />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Ajustar à tela"
              className={barButton}
              onClick={fit}
            >
              <Maximize strokeWidth={1.7} />
            </Button>
            <a
              href={src}
              target="_blank"
              rel="noopener"
              aria-label="Abrir original em nova guia"
              className={cn(buttonVariants({ variant: 'ghost', size: 'icon' }), barButton)}
            >
              <ExternalLink strokeWidth={1.7} />
            </a>
            <DialogClose
              render={
                <Button variant="ghost" size="icon" aria-label="Fechar" className={barButton} />
              }
            >
              <X strokeWidth={1.7} />
            </DialogClose>
          </div>
          <div
            className="flex min-h-0 flex-1 items-center justify-center overflow-hidden p-6"
            onClick={(event) => {
              if (event.target === event.currentTarget) fechar()
            }}
            onWheel={onWheel}
          >
            <img
              src={src}
              alt="Imagem ampliada"
              draggable={false}
              onDoubleClick={() =>
                setView((atual) =>
                  zoomTo(atual, atual.scale === MIN_ZOOM ? DOUBLE_CLICK_ZOOM : MIN_ZOOM),
                )
              }
              onPointerDown={(event) => {
                if (view.scale === MIN_ZOOM) return
                event.currentTarget.setPointerCapture(event.pointerId)
                drag.current = {
                  x: event.clientX,
                  y: event.clientY,
                  originX: view.x,
                  originY: view.y,
                }
                setDragging(true)
              }}
              onPointerMove={(event) => {
                const inicio = drag.current
                if (!inicio) return
                setView((atual) => ({
                  ...atual,
                  x: inicio.originX + event.clientX - inicio.x,
                  y: inicio.originY + event.clientY - inicio.y,
                }))
              }}
              onPointerUp={() => {
                drag.current = null
                setDragging(false)
              }}
              onPointerCancel={() => {
                drag.current = null
                setDragging(false)
              }}
              style={{
                transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
              }}
              className={cn(
                'max-h-full max-w-full object-contain select-none',
                !dragging && 'transition-transform duration-150',
                view.scale > MIN_ZOOM
                  ? 'cursor-grab active:cursor-grabbing'
                  : 'cursor-zoom-in',
              )}
            />
          </div>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </Dialog>
  )
}

// Zoom limitado a 100%-500%; ao voltar a 100% a imagem recentraliza.
function zoomTo(view: View, proximo: number): View {
  const escala = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, proximo))
  return escala === MIN_ZOOM ? initialView : { ...view, scale: escala }
}

// --- a miniatura com a ação ------------------------------------------------

function ImagemComBaixar({
  src,
  nome,
  variante,
  local,
  aoAmpliar,
}: {
  src: string
  nome: string
  variante: Variante
  local?: boolean
  aoAmpliar: () => void
}) {
  // Como no MessageMedia do app: a imagem enviada usa a URL local enquanto não confirmada; a URL
  // de download é a rota autenticada com ?download=1.
  const href = local ? src : `/api/media/987654?download=1`
  return (
    <div
      className={cn(
        'relative flex max-w-full',
        variante === 'A' ? 'flex-col items-start gap-1' : 'inline-flex',
      )}
    >
      <button
        type="button"
        aria-label="Ampliar imagem"
        onClick={aoAmpliar}
        className={cn(
          'block max-w-full cursor-zoom-in rounded-(--radius-8)',
          baixarFoco,
        )}
      >
        <img
          src={src}
          alt="Imagem"
          className="max-h-72 max-w-full rounded-(--radius-8) border border-line-soft bg-muted object-contain"
        />
      </button>
      <LinkBaixar href={href} nome={nome} variante={variante} />
    </div>
  )
}

// --- a conversa -------------------------------------------------------------

function Bolha({
  mensagem,
  variante,
  aoAmpliar,
}: {
  mensagem: Mensagem
  variante: Variante
  aoAmpliar: (src: string) => void
}) {
  const minha = mensagem.de === 'agente'
  // Imagem recebida do WhatsApp não traz nome: imagem.<extensão> a partir do mimeType.
  const nomeImagem = mensagem.imagem
    ? minha
      ? (mensagem.imagem.nome ?? 'imagem.jpg')
      : 'imagem.jpg'
    : null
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
          'flex min-w-0 flex-col gap-1 rounded-(--radius-12) border px-3 py-2',
          minha
            ? 'rounded-br-(--radius-6) border-primary bg-primary text-primary-foreground'
            : 'rounded-bl-(--radius-6) border-line bg-card',
        )}
      >
        {mensagem.imagem && nomeImagem && (
          <ImagemComBaixar
            src={mensagem.imagem.src}
            nome={nomeImagem}
            variante={variante}
            local={mensagem.imagem.estado === 'enviando'}
            aoAmpliar={() => aoAmpliar(mensagem.imagem!.src)}
          />
        )}
        {mensagem.figurinha && (
          <img
            src={figurinha}
            alt="Figurinha"
            className="size-40 max-w-full object-contain"
          />
        )}
        {mensagem.documento && (
          <div className="flex w-[19rem] max-w-full flex-col overflow-hidden rounded-(--radius-7) border border-line-soft bg-card text-foreground">
            <div className="flex items-center gap-2 px-2.5 py-2">
              <FileText strokeWidth={1.7} className="size-[15px] shrink-0" aria-hidden />
              <span className="flex min-w-0 flex-1" title={mensagem.documento.nome}>
                <span className="min-w-0 truncate">
                  {mensagem.documento.nome.replace(/\.pdf$/, '')}
                </span>
                <span className="shrink-0">.pdf</span>
              </span>
              <span className="mono-num caption shrink-0 text-ink-faint">
                {mensagem.documento.tamanho}
              </span>
            </div>
            <div className="flex items-stretch border-t border-line-soft">
              <span className="flex flex-1 items-center justify-center gap-[5px] py-2 text-[calc(12.5px*var(--text-scale))] text-muted-foreground">
                <Eye strokeWidth={1.7} className="size-[15px]" aria-hidden />
                Visualizar
              </span>
              <span className="flex flex-1 items-center justify-center gap-[5px] border-l border-line-soft py-2 text-[calc(12.5px*var(--text-scale))] text-muted-foreground">
                <Download strokeWidth={1.7} className="size-[15px]" aria-hidden />
                Baixar
              </span>
            </div>
          </div>
        )}
        {mensagem.indisponivel && (
          <p className="italic text-ink-soft">Arquivo não pôde ser baixado</p>
        )}
        {mensagem.texto && <p className="break-words whitespace-pre-wrap">{mensagem.texto}</p>}
        <div className="flex flex-wrap items-center justify-end gap-2">
          <span
            className={cn(
              'mono-num caption',
              minha ? 'text-primary-foreground' : 'text-ink-soft',
            )}
          >
            {mensagem.hora}
          </span>
          {minha && mensagem.imagem?.estado === 'entregue' && (
            <span className="caption flex items-center gap-1 font-medium text-primary-foreground">
              <CheckCheck strokeWidth={1.7} className="size-3.5" aria-hidden />· Entregue
            </span>
          )}
          {minha && mensagem.imagem?.estado === 'enviando' && (
            <span className="caption flex items-center gap-1 font-medium text-primary-foreground">
              <Clock3 strokeWidth={1.7} className="size-3.5" aria-hidden />· Enviando
            </span>
          )}
        </div>
      </div>
    </li>
  )
}

function Conversa({
  mensagens,
  variante,
  somenteLeitura,
}: {
  mensagens: Mensagem[]
  variante: Variante
  somenteLeitura: boolean
}) {
  const [ampliada, setAmpliada] = useState<string | null>(null)
  return (
    <Card role="region" aria-label="Conversa" className="flex min-h-0 flex-col">
      <div className="flex-1 overflow-y-auto px-4 py-4">
        <ol className="flex flex-col gap-2">
          {mensagens.map((mensagem) => (
            <Bolha
              key={mensagem.id}
              mensagem={mensagem}
              variante={variante}
              aoAmpliar={setAmpliada}
            />
          ))}
        </ol>
      </div>
      {somenteLeitura ? (
        <div
          role="status"
          aria-label="Só leitura"
          className="caption flex items-center gap-2 border-t border-line-soft bg-muted px-4 py-3 text-ink-soft"
        >
          <Lock strokeWidth={1.7} className="size-[15px] shrink-0" aria-hidden />
          <span>
            <span className="font-medium text-foreground">Só leitura.</span> Encerrado em
            05/12/2026 19:52 por Ana Paula Souza.
          </span>
        </div>
      ) : (
        <div className="flex items-center gap-2 border-t border-line-soft bg-muted px-4 py-3">
          <p className="caption flex-1 text-ink-soft">Escreva uma mensagem…</p>
          <Button size="icon" aria-label="Enviar mensagem" disabled>
            <SendHorizontal strokeWidth={1.7} aria-hidden />
          </Button>
        </div>
      )}
      {ampliada && (
        <Visualizador src={ampliada} aberto aoFechar={() => setAmpliada(null)} />
      )}
    </Card>
  )
}

// --- moldura ----------------------------------------------------------------

function Sidebar({
  tema,
  usuario,
  ativo,
}: {
  tema: Tema
  usuario: string
  ativo: 'atendimentos' | 'chamados'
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
      {item('Atendimentos', ClipboardCheck, ativo === 'atendimentos')}
      {item('Chamados', MessagesSquare, ativo === 'chamados')}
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

function Shell({
  tema,
  usuario,
  ativo,
  children,
}: {
  tema: Tema
  usuario: string
  ativo: 'atendimentos' | 'chamados'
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
        <Sidebar tema={tema} usuario={usuario} ativo={ativo} />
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

function campo(rotulo: string, valor: ReactNode) {
  return (
    <div key={rotulo} className="flex items-start justify-between gap-3">
      <dt className="caption text-ink-soft">{rotulo}</dt>
      <dd className="body min-w-0 text-right break-words">{valor}</dd>
    </div>
  )
}

// --- a tela ----------------------------------------------------------------

export default function Prototype737() {
  const [tema] = useState<Tema>(temaInicial)
  const [tela] = useState<Tela>(telaInicial)
  const [variante] = useState<Variante>(varianteInicial)

  const usuario = 'Ana Paula Souza'
  const encerrado = tela === 'encerrado'
  const mensagens = encerrado ? conversaEncerrado : conversaChamados

  const trocarVariante = (passo: number) => {
    const ordem: Variante[] = ['A', 'B', 'C']
    const atual = ordem.indexOf(variante)
    const proxima = ordem[(atual + passo + ordem.length) % ordem.length]
    trocarParam({ variant: proxima })
  }

  return (
    <Shell tema={tema} usuario={usuario} ativo={encerrado ? 'atendimentos' : 'chamados'}>
      <Topbar
        back={
          encerrado
            ? { to: '/atendimentos', label: 'Voltar aos atendimentos' }
            : { to: '/chamados', label: 'Voltar aos chamados' }
        }
        breadcrumb={
          encerrado
            ? `Atendimentos · ${setor} · 2026-000498`
            : `Chamados · ${setor} · ${protocolo}`
        }
        title={contato}
        subtitle={<p className="caption text-ink-soft">{organizacao}</p>}
        action={
          encerrado ? undefined : (
            <div className="flex items-center gap-2">
              <Button>Encerrar</Button>
            </div>
          )
        }
      />
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,3fr)_minmax(0,2fr)] gap-4 px-4 py-4 md:px-[30px] md:py-[30px] lg:grid-cols-[minmax(0,1fr)_380px] lg:grid-rows-[minmax(0,1fr)]">
        <Conversa mensagens={mensagens} variante={variante} somenteLeitura={encerrado} />
        <Card role="region" aria-labelledby="atendimento-title" className="min-h-0">
          <CardHeader>
            <CardTitle id="atendimento-title">
              {encerrado ? 'Atendimento' : 'Atendimento'}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              {encerrado ? <Badge tone="neutral">Encerrado</Badge> : <Badge tone="success">Em atendimento</Badge>}
              <span className="caption text-ink-faint">
                {encerrado ? '05/12/2026 19:52' : 'Assumido às 19:41'}
              </span>
            </div>
            <dl className="flex flex-col gap-2.5">
              {campo(
                'Protocolo',
                <span className="mono-num">{encerrado ? '2026-000498' : protocolo}</span>,
              )}
              {campo('Contato', `${contato} · ${telefone}`)}
              {campo('Órgão', organizacao)}
              {campo('Setor', setor)}
              {campo('Responsável', usuario)}
              {campo('Canal', 'WhatsApp')}
              {campo('Chegada', <span className="mono-num">05/12/2026 19:40</span>)}
              {encerrado &&
                campo('Encerrado em', <span className="mono-num">05/12/2026 19:52</span>)}
            </dl>
            {encerrado && (
              <div className="rounded-(--radius-9) bg-surface-2 px-3 py-2.5">
                <p className="body-strong">Resolução</p>
                <p className="caption text-ink-soft">
                  Portal do Contribuinte normalizado pelo Financeiro; cliente orientada a emitir a
                  segunda via. Protocolo 2026-000512.
                </p>
              </div>
            )}
            <div className="rounded-(--radius-9) bg-surface-2 px-3 py-2.5">
              <p className="body-strong">Baixar junto da miniatura</p>
              <p className="caption text-ink-soft">
                A ação usa a mesma permissão de ver a imagem e o mesmo link do documento
                (<span className="mono-num">/api/media/{'{id}'}?download=1</span>). Fica só na
                imagem: figurinha, vídeo, áudio, documento, foto de contato e prévia de link não
                mudam. O visualizador ampliado continua sem Baixar.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {captura ? null : (
        <div className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 flex-wrap items-center justify-center gap-1 rounded-(--radius-12) border border-line bg-card px-2 py-1.5 shadow-(--shadow)">
          <span className="caption px-2 text-ink-soft">Protótipo #737</span>
          <Button
            variant="outline"
            size="icon"
            aria-label="Versão anterior"
            onClick={() => trocarVariante(-1)}
          >
            <ChevronLeft strokeWidth={1.7} aria-hidden />
          </Button>
          <span className="body-strong min-w-56 px-1 text-center">{nomeVariante[variante]}</span>
          <Button
            variant="outline"
            size="icon"
            aria-label="Próxima versão"
            onClick={() => trocarVariante(1)}
          >
            <ChevronRight strokeWidth={1.7} aria-hidden />
          </Button>
          <span className="mx-1 h-5 border-l border-line" />
          <Button
            size="sm"
            variant={encerrado ? 'outline' : 'default'}
            onClick={() => trocarParam({ tela: 'chamados' })}
          >
            Chamados
          </Button>
          <Button
            size="sm"
            variant={encerrado ? 'default' : 'outline'}
            onClick={() => trocarParam({ tela: 'encerrado' })}
          >
            Atendimento encerrado
          </Button>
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
