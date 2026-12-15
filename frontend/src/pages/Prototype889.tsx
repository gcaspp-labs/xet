// PROTÓTIPO #889 — descartável, não vai para a main.
// Fotos no chat de Chamados e na ficha de Atendimentos (#887):
//  · foto ampliada com fechamento claro (botão Voltar, X, Esc, fundo escuro e voltar do aparelho);
//  · fotos consecutivas agrupadas no estilo WhatsApp (2+, até 1 min, legenda quebra, enviando/falha fora);
//  · navegação entre as fotos do chamado exibido (esquerda/direita, teclado e contador);
//  · pílula Baixar na foto ampliada da conversa, acompanhando a seleção; foto de perfil sem Baixar.
// Versão única (ajuste das telas existentes), com cenas. Dados fictícios.
// Parâmetros: ?prototype=889&cena=<id>&tema=claro|escuro&contraste=alto
//             &modo=celular&captura=1&foto=<n>
// Ver: https://github.com/gcaspp-labs/xet/issues/889 (e #890, #891)
import {
  ArrowLeft,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Clock,
  Download,
  ExternalLink,
  Lock,
  Maximize,
  Minus,
  MoreHorizontal,
  Plus,
  Quote,
  RotateCw,
  Send,
  X,
  ZoomIn,
} from 'lucide-react'
import { type PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

// --- parâmetros -------------------------------------------------------------

const params = new URLSearchParams(window.location.search)
const captura = params.get('captura') === '1'
const tema = params.get('tema') === 'escuro' ? 'dark' : 'light'
const contraste = params.get('contraste') === 'alto'
const moldura = params.get('moldura') === 'celular' || params.get('modo') === 'celular'
const phone = moldura || window.innerWidth < 768

if (typeof document !== 'undefined') {
  document.documentElement.dataset.theme = tema
  if (contraste) {
    document.documentElement.dataset.contrast = 'high'
  } else {
    delete document.documentElement.dataset.contrast
  }
}

// --- fotos fictícias (SVG em data URL) --------------------------------------

function svgData(svg: string) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

function photoSvg(
  kind: 'house' | 'meter' | 'street' | 'bill' | 'receipt' | 'doc' | 'plan' | 'avatar',
) {
  const frame = (body: string) =>
    svgData(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">${body}</svg>`,
    )
  switch (kind) {
    case 'house':
      return frame(`
        <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a9cbe8"/><stop offset="1" stop-color="#e9f2f8"/></linearGradient></defs>
        <rect width="800" height="600" fill="url(#sky)"/>
        <circle cx="650" cy="110" r="46" fill="#f6d67a" opacity="0.9"/>
        <rect y="440" width="800" height="160" fill="#8ba36d"/>
        <rect x="170" y="210" width="460" height="260" fill="#e7d6c1"/>
        <polygon points="140,220 400,80 660,220" fill="#9c5f47"/>
        <rect x="360" y="330" width="84" height="140" fill="#6b4a35"/>
        <rect x="220" y="280" width="90" height="78" fill="#7ea7c6" stroke="#f7f2ea" stroke-width="10"/>
        <rect x="490" y="280" width="90" height="78" fill="#7ea7c6" stroke="#f7f2ea" stroke-width="10"/>
        <rect x="350" y="255" width="104" height="46" fill="#c9b39c"/>
        <rect x="110" y="400" width="60" height="70" fill="#7d5c45"/>
        <circle cx="110" cy="360" r="58" fill="#6f8d5a"/>
        <rect x="640" y="410" width="14" height="60" fill="#7d5c45"/>
        <circle cx="650" cy="380" r="54" fill="#6f8d5a"/>
      `)
    case 'meter':
      return frame(`
        <rect width="800" height="600" fill="#c8c2b7"/>
        <rect x="0" y="500" width="800" height="100" fill="#b3aca0"/>
        <rect x="250" y="100" width="300" height="390" rx="22" fill="#8f969c" stroke="#6e747a" stroke-width="8"/>
        <rect x="295" y="145" width="210" height="96" rx="10" fill="#2e3740"/>
        <text x="400" y="212" text-anchor="middle" font-family="monospace" font-size="56" fill="#b9e4f2">01842</text>
        <circle cx="330" cy="330" r="34" fill="#dfe3e6" stroke="#6e747a" stroke-width="6"/>
        <circle cx="470" cy="330" r="34" fill="#dfe3e6" stroke="#6e747a" stroke-width="6"/>
        <rect x="295" y="400" width="210" height="22" rx="6" fill="#d7dbde"/>
        <path d="M330 500 C330 560 250 540 250 600" fill="none" stroke="#9b5d4f" stroke-width="10"/>
        <path d="M470 500 C470 560 540 540 540 600" fill="none" stroke="#4e6f8e" stroke-width="10"/>
      `)
    case 'street':
      return frame(`
        <defs><linearGradient id="sky2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fc4e4"/><stop offset="1" stop-color="#e5f0f7"/></linearGradient></defs>
        <rect width="800" height="600" fill="url(#sky2)"/>
        <rect x="40" y="230" width="180" height="190" fill="#d8c4ac"/>
        <polygon points="30,235 130,160 230,235" fill="#8f5d4a"/>
        <rect x="570" y="190" width="190" height="230" fill="#cfd6da"/>
        <polygon points="560,195 665,130 770,195" fill="#6d7b84"/>
        <rect x="440" y="290" width="30" height="130" fill="#6b4a35"/>
        <circle cx="455" cy="255" r="62" fill="#6c8c58"/>
        <polygon points="0,600 240,430 560,430 800,600" fill="#62676e"/>
        <polygon points="0,430 240,410 240,430 0,470" fill="#c9c5bd"/>
        <polygon points="560,430 800,470 800,440 560,410" fill="#c9c5bd"/>
        <rect x="388" y="470" width="14" height="70" fill="#f4f1d8"/>
        <rect x="404" y="540" width="14" height="50" fill="#f4f1d8"/>
      `)
    case 'bill':
      return frame(`
        <rect width="800" height="600" fill="#b58a5d"/>
        <rect x="0" y="0" width="800" height="600" fill="#000" opacity="0.06"/>
        <g transform="rotate(-3 400 300)">
          <rect x="190" y="55" width="420" height="490" rx="8" fill="#f7f4ee"/>
          <rect x="190" y="55" width="420" height="82" rx="8" fill="#f1c94b"/>
          <text x="230" y="110" font-family="sans-serif" font-size="32" font-weight="700" fill="#4a3c21">CONTA DE LUZ</text>
          <rect x="230" y="175" width="200" height="14" rx="7" fill="#b8b1a5"/>
          <rect x="230" y="212" width="330" height="10" rx="5" fill="#d2cbc0"/>
          <rect x="230" y="238" width="300" height="10" rx="5" fill="#d2cbc0"/>
          <rect x="230" y="264" width="320" height="10" rx="5" fill="#d2cbc0"/>
          <rect x="230" y="312" width="120" height="34" rx="4" fill="#e4ddd2"/>
          <rect x="370" y="312" width="120" height="34" rx="4" fill="#e4ddd2"/>
          <rect x="230" y="390" width="330" height="1" fill="#c9c2b7"/>
          <text x="230" y="445" font-family="monospace" font-size="34" fill="#4a3c21">R$ 184,27</text>
          <rect x="230" y="480" width="220" height="10" rx="5" fill="#d2cbc0"/>
        </g>
      `)
    case 'receipt':
      return frame(`
        <rect width="800" height="600" fill="#8da5ad"/>
        <rect x="0" y="0" width="800" height="600" fill="#22404d" opacity="0.15"/>
        <g transform="rotate(2 400 300)">
          <rect x="205" y="55" width="390" height="490" rx="8" fill="#faf8f3"/>
          <text x="250" y="115" font-family="sans-serif" font-size="28" font-weight="700" fill="#465a5f">COMPROVANTE</text>
          <text x="250" y="145" font-family="sans-serif" font-size="17" fill="#7d8b8f">Residência · 11/2026</text>
          <rect x="250" y="180" width="300" height="10" rx="5" fill="#d4d8d8"/>
          <rect x="250" y="208" width="260" height="10" rx="5" fill="#d4d8d8"/>
          <rect x="250" y="236" width="280" height="10" rx="5" fill="#d4d8d8"/>
          <rect x="250" y="280" width="150" height="10" rx="5" fill="#d4d8d8"/>
          <rect x="250" y="320" width="300" height="90" rx="6" fill="#eef1ef"/>
          <text x="270" y="375" font-family="monospace" font-size="26" fill="#465a5f">2026.000.487</text>
          <circle cx="500" cy="470" r="42" fill="none" stroke="#5b9b72" stroke-width="7"/>
          <text x="500" y="477" text-anchor="middle" font-family="sans-serif" font-size="14" font-weight="700" fill="#5b9b72">PAGO</text>
        </g>
      `)
    case 'doc':
      return frame(`
        <rect width="800" height="600" fill="#4d5a63"/>
        <rect x="120" y="120" width="560" height="360" rx="26" fill="#dfe9ee" stroke="#aebcc4" stroke-width="6"/>
        <rect x="155" y="155" width="160" height="205" rx="10" fill="#b9c7cf"/>
        <circle cx="235" cy="230" r="42" fill="#e5b28c"/>
        <path d="M175 360 C175 300 295 300 295 360 Z" fill="#6d8393"/>
        <text x="350" y="200" font-family="sans-serif" font-size="20" font-weight="700" fill="#4d5a63">REPÚBLICA FEDERATIVA</text>
        <text x="350" y="255" font-family="sans-serif" font-size="26" font-weight="700" fill="#26343d">Maria Oliveira</text>
        <rect x="350" y="285" width="260" height="10" rx="5" fill="#9fb0b9"/>
        <rect x="350" y="310" width="210" height="10" rx="5" fill="#9fb0b9"/>
        <rect x="350" y="360" width="160" height="12" rx="6" fill="#6d8393"/>
        <text x="350" y="420" font-family="monospace" font-size="22" fill="#4d5a63">000.000.000-00</text>
      `)
    case 'plan':
      return frame(`
        <rect width="800" height="600" fill="#1f4d78"/>
        <g stroke="#dcebf7" stroke-width="7" fill="none">
          <rect x="150" y="120" width="500" height="360"/>
          <line x1="380" y1="120" x2="380" y2="480"/>
          <line x1="150" y1="310" x2="380" y2="310"/>
          <line x1="380" y1="220" x2="470" y2="220"/>
          <line x1="470" y1="120" x2="470" y2="480"/>
          <line x1="470" y1="360" x2="650" y2="360"/>
          <path d="M380 390 A40 40 0 0 1 420 430" stroke-width="5"/>
          <path d="M560 120 A40 40 0 0 1 520 160" stroke-width="5"/>
        </g>
        <g stroke="#9cc4e4" stroke-width="3" fill="none">
          <line x1="150" y1="120" x2="650" y2="120"/>
          <line x1="150" y1="480" x2="650" y2="480"/>
        </g>
        <text x="150" y="555" font-family="monospace" font-size="24" fill="#dcebf7">PLANTA · ESC 1:100</text>
      `)
    case 'avatar':
      return frame(`
        <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9c7b6"/><stop offset="1" stop-color="#b9a692"/></linearGradient></defs>
        <rect width="800" height="600" fill="url(#bg)"/>
        <circle cx="400" cy="250" r="128" fill="#4e3a2c"/>
        <path d="M120 600 C140 440 280 390 400 390 C520 390 660 440 680 600 Z" fill="#61788c"/>
        <circle cx="400" cy="268" r="100" fill="#e7b48e"/>
        <path d="M300 245 C305 175 365 150 400 150 C445 150 500 180 500 250 C470 210 435 195 400 195 C365 195 330 210 300 245 Z" fill="#4e3a2c"/>
        <circle cx="365" cy="275" r="8" fill="#3c2e24"/>
        <circle cx="435" cy="275" r="8" fill="#3c2e24"/>
        <path d="M365 320 Q400 345 435 320" fill="none" stroke="#9b5d4f" stroke-width="7" stroke-linecap="round"/>
        <path d="M300 380 C350 430 450 430 500 380" fill="none" stroke="#e7b48e" stroke-width="22" stroke-linecap="round"/>
      `)
  }
}

// --- dados fictícios --------------------------------------------------------

type Delivery = 'pending' | 'sent' | 'delivered' | 'read' | 'failed'

const deliveryLabels: Record<Delivery, string> = {
  pending: 'Enviando',
  sent: 'Enviada',
  delivered: 'Entregue',
  read: 'Lida',
  failed: 'Falhou',
}

type Photo = {
  id: string
  name: string
  label: string
  src: string
  status?: Delivery
  reaction?: { emoji: string; count: number }
  quote?: { author: string; text: string }
}

type TextItem = {
  kind: 'text'
  id: string
  side: 'in' | 'out'
  time: string
  text: string
  status?: Delivery
  tag?: string
}

type SingleItem = {
  kind: 'single'
  id: string
  side: 'in' | 'out'
  time: string
  photo: Photo
  caption?: string
  failedReason?: string
  tag?: string
}

type GroupItem = {
  kind: 'group'
  id: string
  side: 'in' | 'out'
  time: string
  photos: Photo[]
  tag?: string
}

type ChatItem = TextItem | SingleItem | GroupItem

function makePhoto(
  id: string,
  kind: Parameters<typeof photoSvg>[0],
  name: string,
  label: string,
  extra: Partial<Photo> = {},
): Photo {
  return { id, name, label, src: photoSvg(kind), ...extra }
}

const avatarSrc = photoSvg('avatar')

// Conversa do chamado em atendimento (Chat de Chamados).
const conversationItems: ChatItem[] = [
  {
    kind: 'text',
    id: 'c1',
    side: 'in',
    time: '09:39',
    text: 'Bom dia! Vou mandar as fotos do comprovante e da fachada.',
  },
  {
    kind: 'group',
    id: 'c2',
    side: 'in',
    time: '09:41',
    photos: [
      makePhoto('fachada', 'house', 'fachada.jpg', 'Fachada da casa', {
        reaction: { emoji: '👍', count: 2 },
      }),
      makePhoto('medidor', 'meter', 'medidor.jpg', 'Medidor de energia', {
        quote: { author: 'Ana Souza', text: 'Manda a foto do medidor, por favor?' },
      }),
      makePhoto('rua', 'street', 'vista-da-rua.jpg', 'Vista da rua'),
    ],
  },
  {
    kind: 'single',
    id: 'c3',
    side: 'in',
    time: '09:42',
    caption: 'Essa é a conta de luz.',
    photo: makePhoto('conta', 'bill', 'conta-de-luz.jpg', 'Conta de luz'),
  },
  {
    kind: 'text',
    id: 'c4',
    side: 'out',
    time: '09:43',
    status: 'read',
    text: 'Recebi, obrigada. Pode enviar o comprovante de residência?',
  },
  {
    kind: 'group',
    id: 'c5',
    side: 'out',
    time: '09:44',
    photos: [
      makePhoto(
        'comprovante',
        'receipt',
        'comprovante-residencia.jpg',
        'Comprovante de residência',
        {
          status: 'delivered',
        },
      ),
      makePhoto('documento', 'doc', 'documento-com-foto.jpg', 'Documento com foto', {
        status: 'read',
        reaction: { emoji: '❤️', count: 1 },
      }),
    ],
  },
  {
    kind: 'single',
    id: 'c6',
    side: 'out',
    time: '09:45',
    failedReason: 'Sem conexão com o servidor.',
    photo: makePhoto('planta', 'plan', 'planta-do-imovel.jpg', 'Planta do imóvel', {
      status: 'failed',
    }),
  },
  {
    kind: 'text',
    id: 'c7',
    side: 'in',
    time: '09:46',
    text: 'A planta eu já tenho aqui. Obrigada!',
  },
]

// Cenas de forma do grupo: 2, 3, 4 e 6 fotos.
const groupItems: ChatItem[] = [
  {
    kind: 'group',
    id: 'g2',
    side: 'in',
    time: '09:41',
    tag: '2 fotos · lado a lado',
    photos: [
      makePhoto('g2a', 'house', 'fachada-frente.jpg', 'Fachada da frente'),
      makePhoto('g2b', 'street', 'calcada.jpg', 'Calçada'),
    ],
  },
  {
    kind: 'group',
    id: 'g3',
    side: 'out',
    time: '09:44',
    tag: '3 fotos · uma grande à esquerda, duas empilhadas',
    photos: [
      makePhoto('g3a', 'receipt', 'comprovante-1.jpg', 'Comprovante, página 1', {
        status: 'delivered',
      }),
      makePhoto('g3b', 'doc', 'documento.jpg', 'Documento com foto', {
        status: 'delivered',
        reaction: { emoji: '👍', count: 1 },
      }),
      makePhoto('g3c', 'bill', 'conta.jpg', 'Conta de luz', { status: 'read' }),
    ],
  },
  {
    kind: 'group',
    id: 'g4',
    side: 'in',
    time: '09:48',
    tag: '4 fotos · grade 2 × 2',
    photos: [
      makePhoto('g4a', 'house', 'casa-1.jpg', 'Casa, ângulo 1', {
        quote: { author: 'Ana Souza', text: 'Manda a fachada inteira, por favor.' },
      }),
      makePhoto('g4b', 'street', 'rua-1.jpg', 'Rua, ângulo 1'),
      makePhoto('g4c', 'meter', 'medidor-1.jpg', 'Medidor'),
      makePhoto('g4d', 'plan', 'planta-1.jpg', 'Planta'),
    ],
  },
  {
    kind: 'group',
    id: 'g6',
    side: 'out',
    time: '09:52',
    tag: '6 fotos · 4 na grade e +2 na quarta (abre a 4ª; as outras pela navegação)',
    photos: [
      makePhoto('g6a', 'receipt', 'pagina-1.jpg', 'Página 1', { status: 'read' }),
      makePhoto('g6b', 'doc', 'pagina-2.jpg', 'Página 2', { status: 'read' }),
      makePhoto('g6c', 'bill', 'pagina-3.jpg', 'Página 3', { status: 'read' }),
      makePhoto('g6d', 'plan', 'pagina-4.jpg', 'Página 4', { status: 'read' }),
      makePhoto('g6e', 'house', 'pagina-5.jpg', 'Página 5', { status: 'read' }),
      makePhoto('g6f', 'street', 'pagina-6.jpg', 'Página 6', { status: 'read' }),
    ],
  },
]

// Cena de exceção: legenda e intervalo acima de 1 minuto.
const exceptionItems: ChatItem[] = [
  {
    kind: 'single',
    id: 'e1',
    side: 'in',
    time: '09:41',
    tag: 'Foto com legenda fica sozinha',
    caption: 'Documento frente.',
    photo: makePhoto('doc-frente', 'doc', 'documento-frente.jpg', 'Documento, frente'),
  },
  {
    kind: 'group',
    id: 'e2',
    side: 'in',
    time: '09:41',
    tag: 'As duas seguintes, sem legenda, formam grupo',
    photos: [
      makePhoto('doc-verso', 'receipt', 'documento-verso.jpg', 'Documento, verso'),
      makePhoto('doc-anexo', 'bill', 'documento-anexo.jpg', 'Anexo do documento'),
    ],
  },
  {
    kind: 'single',
    id: 'e3',
    side: 'in',
    time: '09:46',
    tag: '09:46 · foto avulsa',
    photo: makePhoto('medidor-2', 'meter', 'medidor.jpg', 'Medidor de energia'),
  },
  {
    kind: 'single',
    id: 'e4',
    side: 'in',
    time: '09:48',
    tag: '09:48 · mais de 1 minuto depois: fica separada',
    photo: makePhoto('rua-2', 'street', 'vista-da-rua.jpg', 'Vista da rua'),
  },
]

// Cena de exceção: enviando e com falha ficam fora do grupo.
const sendingItems: ChatItem[] = [
  {
    kind: 'group',
    id: 's1',
    side: 'out',
    time: '09:44',
    tag: 'Estas duas, entregues, formam grupo',
    photos: [
      makePhoto('s1a', 'receipt', 'comprovante-1.jpg', 'Comprovante, página 1', {
        status: 'delivered',
      }),
      makePhoto('s1b', 'receipt', 'comprovante-2.jpg', 'Comprovante, página 2', {
        status: 'delivered',
      }),
    ],
  },
  {
    kind: 'single',
    id: 's2',
    side: 'out',
    time: '09:45',
    tag: 'Enviando: fora do grupo',
    photo: makePhoto('s2a', 'doc', 'documento.jpg', 'Documento com foto', {
      status: 'pending',
    }),
  },
  {
    kind: 'single',
    id: 's3',
    side: 'out',
    time: '09:46',
    tag: 'Com falha: fora do grupo, com Reenviar',
    failedReason: 'Número do setor desconectado.',
    photo: makePhoto('s3a', 'plan', 'planta.jpg', 'Planta do imóvel', { status: 'failed' }),
  },
]

// --- ícones -----------------------------------------------------------------

function DeliveryGlyph({ status, className }: { status: Delivery; className?: string }) {
  const cls = cn('size-[15px]', className)
  if (status === 'pending') return <Clock strokeWidth={1.7} className={cls} aria-hidden />
  if (status === 'sent') return <Check strokeWidth={1.7} className={cls} aria-hidden />
  if (status === 'delivered' || status === 'read') {
    return <CheckCheck strokeWidth={1.7} className={cls} aria-hidden />
  }
  return <CircleAlert strokeWidth={1.7} className={cls} aria-hidden />
}

function StatusIcon({
  status,
  tone,
  className,
}: {
  status: Delivery
  tone?: string
  className?: string
}) {
  const label = deliveryLabels[status]
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={cn('inline-grid place-items-center', tone, className)}
    >
      <DeliveryGlyph status={status} />
    </span>
  )
}

// --- avatar do contato ------------------------------------------------------

function ProfilePhotoButton({
  size = 40,
  phone: isPhone = false,
  onClick,
}: {
  size?: number
  phone?: boolean
  onClick: () => void
}) {
  const seal = size >= 56 ? 24 : 20
  return (
    <button
      type="button"
      aria-label="Ver foto de Maria Oliveira"
      title="Ver foto"
      onClick={onClick}
      className="relative shrink-0 cursor-zoom-in rounded-full outline-2 outline-offset-2 outline-transparent hover:outline-focus focus-visible:outline-focus"
    >
      <img
        src={avatarSrc}
        alt=""
        style={{ width: size, height: size }}
        className="rounded-full object-cover"
      />
      <span
        aria-hidden
        className="absolute -right-1 -bottom-1 flex items-center justify-center rounded-full border border-line bg-card text-foreground shadow-(--shadow)"
        style={{ width: seal, height: seal }}
      >
        <ZoomIn strokeWidth={1.7} style={{ width: seal * 0.62, height: seal * 0.62 }} />
      </span>
      {isPhone && <span className="sr-only">Toque para ampliar</span>}
    </button>
  )
}

// --- grupos de fotos --------------------------------------------------------

function PhotoTile({
  photo,
  className,
  onOpen,
  onAction,
  isPhone,
  plus,
}: {
  photo: Photo
  className?: string
  onOpen: () => void
  onAction: () => void
  isPhone: boolean
  plus?: number
}) {
  return (
    <div
      data-tile={photo.id}
      className={cn(
        'group/tile relative min-h-0 min-w-0 overflow-hidden rounded-(--radius-6) bg-muted',
        className,
      )}
    >
      <button
        type="button"
        aria-label={`Ampliar imagem: ${photo.label}`}
        onClick={onOpen}
        className="absolute inset-0 block h-full w-full cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-on-overlay"
      >
        <img
          src={photo.src}
          alt=""
          draggable={false}
          className="h-full w-full object-cover"
          loading="lazy"
        />
        {plus !== undefined && (
          <span
            aria-hidden
            className="absolute inset-0 flex items-center justify-center bg-(--overlay)/65 p-2 text-[calc(22px*var(--text-scale))] font-semibold text-on-overlay"
          >
            +{plus}
          </span>
        )}
      </button>
      {photo.quote && (
        <span
          role="img"
          aria-label={`Responde a ${photo.quote.author}: ${photo.quote.text}`}
          title={`Responde a ${photo.quote.author}: ${photo.quote.text}`}
          className="pointer-events-none absolute top-1 left-1 z-10 inline-grid size-6 place-items-center rounded-full bg-(--overlay)/70 text-on-overlay backdrop-blur-sm"
        >
          <Quote strokeWidth={1.7} className="size-[13px]" aria-hidden />
        </span>
      )}
      {photo.status && (
        <StatusIcon
          status={photo.status}
          tone={photo.status === 'read' ? 'text-success-soft' : 'text-on-overlay'}
          className="pointer-events-none absolute right-1 bottom-1 z-10 size-5 rounded-full bg-(--overlay)/65 backdrop-blur-sm"
        />
      )}
      {photo.reaction && (
        <span
          role="img"
          aria-label={`Reação ${photo.reaction.emoji}, ${photo.reaction.count}`}
          title={`Reação ${photo.reaction.emoji} · ${photo.reaction.count}`}
          className="pointer-events-none absolute bottom-1 left-1 z-10 inline-flex items-center gap-0.5 rounded-full border border-line-soft bg-card px-1.5 py-px text-[calc(11.5px*var(--text-scale))] font-medium text-foreground shadow-(--shadow)"
        >
          <span aria-hidden>{photo.reaction.emoji}</span>
          <span className="mono-num">{photo.reaction.count}</span>
        </span>
      )}
      <button
        type="button"
        aria-label={`Ações da foto ${photo.label}`}
        title="Ações da mensagem"
        onClick={(event) => {
          event.stopPropagation()
          onAction()
        }}
        className={cn(
          'absolute top-1 right-1 z-10 grid size-7 place-items-center rounded-full bg-(--overlay)/70 text-on-overlay backdrop-blur-sm hover:bg-(--overlay) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-overlay',
          isPhone
            ? 'opacity-100'
            : 'opacity-0 transition-opacity group-hover/tile:opacity-100 group-focus-within/tile:opacity-100',
        )}
      >
        <MoreHorizontal strokeWidth={1.7} className="size-[15px]" aria-hidden />
      </button>
    </div>
  )
}

function PhotoGrid({
  photos,
  onOpen,
  onAction,
  isPhone,
}: {
  photos: Photo[]
  onOpen: (photo: Photo) => void
  onAction: (photo: Photo) => void
  isPhone: boolean
}) {
  const count = photos.length
  const visible = photos.slice(0, 4)
  const gridClass =
    count === 2
      ? 'grid-cols-2'
      : count === 3
        ? 'grid-cols-[1.6fr_1fr] grid-rows-2'
        : 'grid-cols-2 grid-rows-2'
  return (
    <div
      data-slot="photo-group"
      data-count={count}
      aria-label={`Grupo de ${count} fotos`}
      role="group"
      className={cn('grid aspect-[16/10] w-full gap-1 overflow-hidden', gridClass)}
    >
      {visible.map((photo, index) => (
        <PhotoTile
          key={photo.id}
          photo={photo}
          isPhone={isPhone}
          className={count === 3 && index === 0 ? 'row-span-2' : undefined}
          plus={count > 4 && index === 3 ? count - 4 : undefined}
          onOpen={() => onOpen(photo)}
          onAction={() => onAction(photo)}
        />
      ))}
    </div>
  )
}

// --- balões -----------------------------------------------------------------

function Footer({
  time,
  status,
  failedReason,
  canRetry,
  onRetry,
  onPrimary,
}: {
  time: string
  status?: Delivery
  failedReason?: string
  canRetry?: boolean
  onRetry?: () => void
  onPrimary?: boolean
}) {
  const tone = onPrimary ? 'text-primary-foreground/85' : 'text-ink-soft'
  const failed = status === 'failed'
  return (
    <div className="flex items-center justify-end gap-2">
      {failed && canRetry && onRetry && (
        <button
          type="button"
          aria-label={`Reenviar. ${failedReason ?? 'Não foi possível enviar agora.'}`}
          title={failedReason}
          onClick={onRetry}
          className="-my-1 inline-grid size-7 shrink-0 place-items-center rounded-(--radius-7) text-danger hover:bg-danger/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          <RotateCw strokeWidth={1.7} className="size-[15px]" aria-hidden />
        </button>
      )}
      <span className="inline-flex items-center gap-1">
        <span className={cn('mono-num caption', tone)}>{time}</span>
        {status && (
          <StatusIcon
            status={status}
            tone={
              failed
                ? 'text-danger'
                : status === 'read'
                  ? 'text-success-soft'
                  : onPrimary
                    ? 'text-primary-foreground/75'
                    : 'text-ink-soft'
            }
          />
        )}
      </span>
    </div>
  )
}

function MessageItem({
  item,
  onOpenPhoto,
  onAction,
  onRetryPhoto,
  isPhone,
  readOnly,
}: {
  item: ChatItem
  onOpenPhoto: (photo: Photo) => void
  onAction: (label: string) => void
  onRetryPhoto: (photo: Photo) => void
  isPhone: boolean
  readOnly: boolean
}) {
  const outbound = item.side === 'out'
  const failed = item.kind === 'single' && item.photo.status === 'failed'
  const onPrimary = outbound && !failed
  const bodyTone = onPrimary ? 'text-primary-foreground' : 'text-foreground'
  const softTone = onPrimary ? 'text-primary-foreground/85' : 'text-ink-soft'

  return (
    <li
      className={cn(
        'flex max-w-[calc(var(--msg-max,0.78)*100%)] flex-col gap-1',
        item.kind === 'single' && item.caption ? '[--msg-max:0.78]' : '[--msg-max:0.78]',
        outbound ? 'items-end self-end' : 'items-start self-start',
      )}
    >
      {item.tag && <span className="caption text-ink-faint">{item.tag}</span>}
      {item.kind === 'group' ? (
        <div
          data-slot="message-bubble"
          data-kind="group"
          className={cn(
            'flex min-w-0 w-[21.5rem] max-w-full flex-col rounded-(--radius-12) border p-1',
            outbound ? 'rounded-br-(--radius-6)' : 'rounded-bl-(--radius-6)',
            onPrimary
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-line bg-card text-foreground',
          )}
        >
          <PhotoGrid
            photos={item.photos}
            isPhone={isPhone}
            onOpen={onOpenPhoto}
            onAction={(photo) => onAction(`Abrir ações da foto ${photo.label}`)}
          />
          <div className="flex items-center justify-end px-2 pt-1 pb-0.5">
            <span className={cn('mono-num caption', softTone)}>{item.time}</span>
          </div>
        </div>
      ) : item.kind === 'single' ? (
        <div
          data-slot="message-bubble"
          data-kind="single"
          data-status={outbound ? item.photo.status : undefined}
          className={cn(
            'flex min-w-0 w-[21.5rem] max-w-full flex-col gap-1 rounded-(--radius-12) border px-3 py-2',
            outbound ? 'rounded-br-(--radius-6)' : 'rounded-bl-(--radius-6)',
            outbound
              ? failed
                ? 'border-danger bg-danger-soft text-foreground'
                : 'border-primary bg-primary text-primary-foreground'
              : 'border-line bg-card text-foreground',
          )}
        >
          <div className="relative inline-flex max-w-full self-start">
            <button
              type="button"
              aria-label={`Ampliar imagem: ${item.photo.label}`}
              onClick={() => onOpenPhoto(item.photo)}
              className="block cursor-zoom-in rounded-(--radius-8) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-overlay"
            >
              <img
                src={item.photo.src}
                alt=""
                loading="lazy"
                className="max-h-64 max-w-full rounded-(--radius-8) border border-line-soft bg-muted object-contain"
              />
            </button>
            <a
              href={item.photo.src}
              download={item.photo.name}
              title={item.photo.name}
              aria-label={`Baixar ${item.photo.name}`}
              onClick={(event) => event.stopPropagation()}
              className={cn(
                'absolute right-2 bottom-2 z-10 inline-flex items-center gap-1.5 rounded-full bg-(--overlay)/80 px-2.5 text-[calc(12.5px*var(--text-scale))] font-medium text-on-overlay shadow-(--shadow) backdrop-blur-sm hover:bg-(--overlay) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-overlay',
                isPhone ? 'h-11 px-3' : 'h-8',
              )}
            >
              <Download strokeWidth={1.7} className="size-[15px]" aria-hidden />
              Baixar
            </a>
          </div>
          {item.caption && <p className={cn('break-words', bodyTone)}>{item.caption}</p>}
          <Footer
            time={item.time}
            status={item.photo.status}
            failedReason={item.failedReason}
            canRetry={!readOnly}
            onRetry={() => onRetryPhoto(item.photo)}
            onPrimary={onPrimary}
          />
        </div>
      ) : (
        <div
          data-slot="message-bubble"
          data-kind="text"
          className={cn(
            'flex min-w-0 flex-col gap-1 rounded-(--radius-12) border px-3 py-2',
            outbound ? 'rounded-br-(--radius-6)' : 'rounded-bl-(--radius-6)',
            onPrimary
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-line bg-card text-foreground',
          )}
        >
          <p className={cn('break-words whitespace-pre-wrap', bodyTone)}>{item.text}</p>
          <Footer
            time={item.time}
            status={outbound ? item.status : undefined}
            onPrimary={onPrimary}
          />
        </div>
      )}
    </li>
  )
}

// --- visualizador ampliado --------------------------------------------------

function ViewerBackdrop({
  framed,
  onClose,
  children,
}: {
  framed: boolean
  onClose: () => void
  children: React.ReactNode
}) {
  return (
    <div
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      className={cn(
        framed ? 'absolute' : 'fixed',
        'inset-0 z-[80] flex flex-col bg-(--overlay) text-on-overlay backdrop-blur-sm',
      )}
    >
      {/* Duas camadas do véu overlay deixam a área fora da foto mais escura. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-(--overlay)" />
      <div className="relative z-10 flex min-h-0 flex-1 flex-col">{children}</div>
    </div>
  )
}

const overlayButton =
  'inline-flex items-center justify-center border border-transparent bg-transparent text-on-overlay transition-colors hover:bg-on-overlay/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-overlay disabled:pointer-events-none disabled:opacity-35'

function BackButton({
  onClose,
  isPhone,
  autoFocus,
}: {
  onClose: () => void
  isPhone: boolean
  autoFocus?: boolean
}) {
  return (
    <button
      type="button"
      data-autofocus={autoFocus ? 'true' : undefined}
      onClick={onClose}
      aria-label="Voltar"
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full border border-on-overlay/25 bg-on-overlay/10 px-3.5 font-medium text-on-overlay backdrop-blur-sm transition-colors hover:bg-on-overlay/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-overlay',
        isPhone
          ? 'h-11 text-[calc(14px*var(--text-scale))]'
          : 'h-10 text-[calc(13px*var(--text-scale))]',
      )}
    >
      <ArrowLeft strokeWidth={1.7} className="size-[17px]" aria-hidden />
      Voltar
    </button>
  )
}

function CloseButton({ onClose, isPhone }: { onClose: () => void; isPhone: boolean }) {
  return (
    <button
      type="button"
      aria-label="Fechar"
      onClick={onClose}
      className={cn(overlayButton, 'rounded-full', isPhone ? 'size-11' : 'size-9')}
    >
      <X strokeWidth={1.7} className="size-[18px]" aria-hidden />
    </button>
  )
}

type View = { scale: number; x: number; y: number }
const MIN_ZOOM = 1
const MAX_ZOOM = 5
const initialView: View = { scale: MIN_ZOOM, x: 0, y: 0 }

function zoomTo(view: View, next: number): View {
  const scale = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next))
  return scale === MIN_ZOOM ? initialView : { ...view, scale }
}

function PhotoViewer({
  photos,
  index,
  onChangeIndex,
  onClose,
  isPhone,
  framed,
  readOnly,
}: {
  photos: Photo[]
  index: number
  onChangeIndex: (next: number) => void
  onClose: () => void
  isPhone: boolean
  framed: boolean
  readOnly: boolean
}) {
  const photo = photos[index]
  // O zoom é guardado junto com o índice da foto: ao navegar, a foto nova começa em 100%.
  const [zoomState, setZoomState] = useState<{ index: number; view: View }>({
    index,
    view: initialView,
  })
  const view = zoomState.index === index ? zoomState.view : initialView
  const setView = (next: View | ((current: View) => View)) => {
    setZoomState((previous) => {
      const current = previous.index === index ? previous.view : initialView
      const value = typeof next === 'function' ? next(current) : next
      return { index, view: value }
    })
  }
  const [dragging, setDragging] = useState(false)
  const drag = useRef<{ x: number; y: number; originX: number; originY: number } | null>(null)

  const zoomBy = (delta: number) => setView((current) => zoomTo(current, current.scale + delta))
  const fit = () => setView(initialView)
  const hasPrev = index > 0
  const hasNext = index < photos.length - 1

  const onWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    event.preventDefault()
    zoomBy(event.deltaY < 0 ? 0.25 : -0.25)
  }
  const onPointerDown = (event: ReactPointerEvent<HTMLImageElement>) => {
    if (view.scale === MIN_ZOOM) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { x: event.clientX, y: event.clientY, originX: view.x, originY: view.y }
    setDragging(true)
  }
  const onPointerMove = (event: ReactPointerEvent<HTMLImageElement>) => {
    const start = drag.current
    if (!start) return
    setView((current) => ({
      ...current,
      x: start.originX + event.clientX - start.x,
      y: start.originY + event.clientY - start.y,
    }))
  }
  const onPointerUp = () => {
    drag.current = null
    setDragging(false)
  }

  const zoomPercent = `${Math.round(view.scale * 100)}%`
  const counter = `${index + 1} de ${photos.length}`
  const downloadHref = photo.src
  const downloadName = photo.name

  return (
    <ViewerBackdrop framed={framed} onClose={onClose}>
      <div
        aria-label="Imagem ampliada"
        role="dialog"
        aria-modal="true"
        className="flex h-full min-h-0 flex-col"
      >
        {isPhone ? (
          <div
            className="flex flex-col gap-2 border-b border-on-overlay/10 px-3 py-2.5"
            onClick={(event) => {
              if (event.target === event.currentTarget) onClose()
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <BackButton onClose={onClose} isPhone autoFocus />
              <CloseButton onClose={onClose} isPhone />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span
                aria-live="polite"
                aria-label={`Foto ${counter}`}
                className="mono-num caption rounded-full bg-on-overlay/10 px-2.5 py-1"
              >
                {counter}
              </span>
              <div className="flex items-center gap-0.5">
                <span className="mono-num caption mr-1 opacity-85" aria-label="Zoom atual">
                  {zoomPercent}
                </span>
                <button
                  type="button"
                  aria-label="Diminuir zoom"
                  className={cn(overlayButton, 'size-10 rounded-full')}
                  disabled={view.scale <= MIN_ZOOM}
                  onClick={() => zoomBy(-0.5)}
                >
                  <Minus strokeWidth={1.7} className="size-[17px]" aria-hidden />
                </button>
                <button
                  type="button"
                  aria-label="Aumentar zoom"
                  className={cn(overlayButton, 'size-10 rounded-full')}
                  disabled={view.scale >= MAX_ZOOM}
                  onClick={() => zoomBy(0.5)}
                >
                  <Plus strokeWidth={1.7} className="size-[17px]" aria-hidden />
                </button>
                <button
                  type="button"
                  aria-label="Ajustar à tela"
                  className={cn(overlayButton, 'size-10 rounded-full')}
                  onClick={fit}
                >
                  <Maximize strokeWidth={1.7} className="size-[17px]" aria-hidden />
                </button>
                <a
                  href={photo.src}
                  target="_blank"
                  rel="noopener"
                  aria-label="Abrir original em nova guia"
                  className={cn(overlayButton, 'size-10 rounded-full')}
                >
                  <ExternalLink strokeWidth={1.7} className="size-[17px]" aria-hidden />
                </a>
              </div>
            </div>
          </div>
        ) : (
          <div
            className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 py-2.5"
            onClick={(event) => {
              if (event.target === event.currentTarget) onClose()
            }}
          >
            <div className="justify-self-start">
              <BackButton onClose={onClose} isPhone={false} autoFocus />
            </div>
            <span
              aria-live="polite"
              aria-label={`Foto ${counter}`}
              className="mono-num caption justify-self-center rounded-full bg-on-overlay/10 px-2.5 py-1"
            >
              {counter}
            </span>
            <div className="flex items-center gap-0.5 justify-self-end">
              <span className="mono-num caption mr-1.5 opacity-85" aria-label="Zoom atual">
                {zoomPercent}
              </span>
              <button
                type="button"
                aria-label="Diminuir zoom"
                className={cn(overlayButton, 'size-9 rounded-full')}
                disabled={view.scale <= MIN_ZOOM}
                onClick={() => zoomBy(-0.5)}
              >
                <Minus strokeWidth={1.7} className="size-[17px]" aria-hidden />
              </button>
              <button
                type="button"
                aria-label="Aumentar zoom"
                className={cn(overlayButton, 'size-9 rounded-full')}
                disabled={view.scale >= MAX_ZOOM}
                onClick={() => zoomBy(0.5)}
              >
                <Plus strokeWidth={1.7} className="size-[17px]" aria-hidden />
              </button>
              <button
                type="button"
                aria-label="Ajustar à tela"
                className={cn(overlayButton, 'size-9 rounded-full')}
                onClick={fit}
              >
                <Maximize strokeWidth={1.7} className="size-[17px]" aria-hidden />
              </button>
              <a
                href={photo.src}
                target="_blank"
                rel="noopener"
                aria-label="Abrir original em nova guia"
                className={cn(overlayButton, 'size-9 rounded-full')}
              >
                <ExternalLink strokeWidth={1.7} className="size-[17px]" aria-hidden />
              </a>
              <CloseButton onClose={onClose} isPhone={false} />
            </div>
          </div>
        )}

        <div
          data-testid="viewer-backdrop"
          className={cn(
            'relative flex min-h-0 flex-1 items-center justify-center overflow-hidden',
            isPhone ? 'px-4 pt-3 pb-20' : 'px-20 pt-4 pb-20',
          )}
          onClick={(event) => {
            if (event.target === event.currentTarget) onClose()
          }}
          onWheel={onWheel}
        >
          <button
            type="button"
            aria-label="Foto anterior"
            disabled={!hasPrev}
            onClick={() => onChangeIndex(index - 1)}
            className={cn(
              overlayButton,
              'absolute top-1/2 left-3 z-10 size-11 -translate-y-1/2 rounded-full border border-on-overlay/25 bg-(--overlay)/60 backdrop-blur-sm hover:bg-on-overlay/20',
              isPhone && 'left-1.5',
            )}
          >
            <ChevronLeft strokeWidth={1.7} className="size-[22px]" aria-hidden />
          </button>
          <button
            type="button"
            aria-label="Próxima foto"
            disabled={!hasNext}
            onClick={() => onChangeIndex(index + 1)}
            className={cn(
              overlayButton,
              'absolute top-1/2 right-3 z-10 size-11 -translate-y-1/2 rounded-full border border-on-overlay/25 bg-(--overlay)/60 backdrop-blur-sm hover:bg-on-overlay/20',
              isPhone && 'right-1.5',
            )}
          >
            <ChevronRight strokeWidth={1.7} className="size-[22px]" aria-hidden />
          </button>

          <img
            src={photo.src}
            alt={photo.label}
            draggable={false}
            onDoubleClick={() =>
              setView((current) => zoomTo(current, current.scale === MIN_ZOOM ? 2 : MIN_ZOOM))
            }
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
            className={cn(
              'max-h-full max-w-full object-contain select-none',
              !dragging && 'transition-transform duration-150',
              view.scale > MIN_ZOOM ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in',
            )}
          />

          <a
            href={downloadHref}
            download={downloadName}
            title={downloadName}
            aria-label={`Baixar ${downloadName}`}
            className={cn(
              'absolute bottom-4 left-1/2 z-10 inline-flex -translate-x-1/2 items-center gap-2 rounded-full border border-line bg-card px-4 font-medium text-foreground shadow-(--shadow) transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-overlay',
              isPhone
                ? 'h-11 text-[calc(13px*var(--text-scale))] bottom-5'
                : 'h-10 text-[calc(13px*var(--text-scale))]',
            )}
          >
            <Download
              strokeWidth={1.7}
              className={cn(isPhone ? 'size-[17px]' : 'size-[15px]')}
              aria-hidden
            />
            Baixar
          </a>
        </div>
        {readOnly && (
          <span className="sr-only">Modo só leitura. Baixar a imagem selecionada é permitido.</span>
        )}
      </div>
    </ViewerBackdrop>
  )
}

function ProfileViewer({
  onClose,
  isPhone,
  framed,
}: {
  onClose: () => void
  isPhone: boolean
  framed: boolean
}) {
  return (
    <ViewerBackdrop framed={framed} onClose={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Foto de Maria Oliveira"
        className="flex h-full min-h-0 flex-col"
      >
        <div
          className="flex items-center justify-between gap-2 p-3"
          onClick={(event) => {
            if (event.target === event.currentTarget) onClose()
          }}
        >
          <BackButton onClose={onClose} isPhone={isPhone} autoFocus />
          <CloseButton onClose={onClose} isPhone={isPhone} />
        </div>
        <div
          data-testid="profile-backdrop"
          className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 overflow-hidden px-6 pb-10"
          onClick={(event) => {
            if (event.target === event.currentTarget) onClose()
          }}
        >
          <img
            src={avatarSrc}
            alt="Foto de Maria Oliveira"
            className={cn(
              'aspect-square max-w-full rounded-(--radius-12) object-cover',
              isPhone ? 'h-[52vh]' : 'h-[62vh] max-h-[520px]',
            )}
          />
          <div className="text-center text-on-overlay">
            <p className="body-strong">Maria Oliveira</p>
            <p className="mono-num caption opacity-80">(11) 99876-5432</p>
          </div>
        </div>
      </div>
    </ViewerBackdrop>
  )
}

// --- conversa / ficha -------------------------------------------------------

function ChatCard({
  items,
  mode,
  isPhone,
  onOpenPhoto,
  onOpenProfile,
  onAction,
  onRetryPhoto,
}: {
  items: ChatItem[]
  mode: 'chamados' | 'ficha' | 'contato'
  isPhone: boolean
  onOpenPhoto: (photo: Photo) => void
  onOpenProfile: () => void
  onAction: (label: string) => void
  onRetryPhoto: (photo: Photo) => void
}) {
  const readOnly = mode === 'ficha'
  const title = readOnly ? 'Atendimento 2026-000487' : 'Maria Oliveira'
  const subtitle = readOnly
    ? 'Encerrado em 14/12/2026 · Protocolo 2026-000487'
    : '(11) 99876-5432 · Chamado 2026-000512'
  return (
    <section className="overflow-hidden rounded-(--radius-12) border border-line bg-card">
      <div className="flex items-center gap-3 border-b border-line px-4 py-2.5">
        <ProfilePhotoButton size={isPhone ? 36 : 40} phone={isPhone} onClick={onOpenProfile} />
        <div className="min-w-0 flex-1">
          <p className="body-strong truncate">{title}</p>
          <p className="caption truncate text-ink-soft">{subtitle}</p>
        </div>
        <span
          className={cn(
            'shrink-0 rounded-full px-2.5 py-1 text-[calc(12px*var(--text-scale))] font-medium',
            readOnly ? 'bg-muted text-ink-soft' : 'bg-accent-soft text-accent-strong',
          )}
        >
          {readOnly ? 'Encerrado' : 'Em atendimento'}
        </span>
      </div>
      {readOnly && (
        <div className="flex items-center gap-2 border-b border-line-soft bg-muted/50 px-4 py-2 caption text-ink-soft">
          <Lock strokeWidth={1.7} className="size-[15px] shrink-0" aria-hidden />
          <span>
            <span className="font-medium text-foreground">Só leitura.</span> Este atendimento está
            encerrado. Quem só lê pode ampliar e baixar as imagens que já vê.
          </span>
        </div>
      )}
      <div className="flex flex-col gap-3 border-y border-line-soft bg-background px-4 py-4">
        <ol key={mode} className="flex flex-col gap-2">
          {items.map((item) => (
            <MessageItem
              key={item.id}
              item={item}
              isPhone={isPhone}
              readOnly={readOnly}
              onOpenPhoto={onOpenPhoto}
              onAction={onAction}
              onRetryPhoto={onRetryPhoto}
            />
          ))}
        </ol>
      </div>
      {readOnly ? (
        <div className="flex items-center justify-end px-4 py-2.5 caption text-ink-faint">
          Fim do atendimento
        </div>
      ) : (
        <div className="flex items-end gap-2 p-3">
          <textarea
            rows={1}
            aria-label="Mensagem"
            placeholder="Escreva uma mensagem…"
            className="min-h-10 flex-1 resize-none rounded-(--radius-7) border border-line bg-card px-3 py-2 text-foreground outline-none placeholder:text-ink-faint focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          />
          <Button size="icon" aria-label="Enviar" className="size-10 rounded-(--radius-8)">
            <Send strokeWidth={1.7} />
          </Button>
        </div>
      )}
    </section>
  )
}

function ContactCard({ isPhone, onOpenProfile }: { isPhone: boolean; onOpenProfile: () => void }) {
  return (
    <section className="mx-auto flex w-full max-w-[460px] flex-col overflow-hidden rounded-(--radius-12) border border-line bg-card">
      <div className="border-b border-line px-4 py-2.5">
        <p className="body-strong">Ficha do contato</p>
        <p className="caption text-ink-soft">Maria Oliveira · dados fictícios</p>
      </div>
      <div className="flex items-center gap-4 px-4 py-5">
        <ProfilePhotoButton size={72} phone={isPhone} onClick={onOpenProfile} />
        <div className="min-w-0 flex-1">
          <p className="body-strong">Maria Oliveira</p>
          <p className="mono-num caption text-ink-soft">(11) 99876-5432</p>
          <p className="caption mt-1 text-ink-faint">Sem órgão vinculado</p>
        </div>
      </div>
      <div className="border-t border-line-soft px-4 py-2.5 caption text-ink-soft">
        A mesma foto ampliada abre pelo cabeçalho do chamado e pela ficha do contato. Sem Baixar.
      </div>
    </section>
  )
}

// --- cenas ------------------------------------------------------------------

type Scene = {
  id: string
  label: string
  desc: string
  mode: 'chamados' | 'ficha' | 'contato'
  items: ChatItem[]
  autoPhoto?: number
  autoProfile?: boolean
}

const scenes: Scene[] = [
  {
    id: 'conversa',
    label: 'Chamados · fotos agrupadas',
    desc: 'Fotos consecutivas com até 1 minuto viram um grupo estilo WhatsApp: 3 recebidas, 2 enviadas. A foto com legenda fica sozinha; a que falhou fica fora do grupo. Clique em qualquer foto para abrir o visualizador e navegue pelas 7 fotos do chamado.',
    mode: 'chamados',
    items: conversationItems,
  },
  {
    id: 'grupos',
    label: 'Formatos do grupo',
    desc: 'Duas fotos lado a lado; três com uma grande à esquerda e duas empilhadas; quatro em grade 2 × 2; seis na grade com +2 na quarta. Cada foto guarda sua reação, citação, situação de envio e o botão ⋯ de ações (aparece ao passar o mouse ou focar; no celular fica sempre visível).',
    mode: 'chamados',
    items: groupItems,
  },
  {
    id: 'excecoes',
    label: 'O que quebra o grupo',
    desc: 'Legenda quebra o grupo: a foto com legenda fica sozinha e as duas seguintes formam grupo. Mais de 1 minuto entre fotos consecutivas também separa: 09:46 e 09:48 ficam avulsas.',
    mode: 'chamados',
    items: exceptionItems,
  },
  {
    id: 'envio',
    label: 'Enviando e com falha ficam fora do grupo',
    desc: 'As duas entregues formam grupo; a foto ainda enviando e a que falhou ficam em balões próprios, para acompanhar e tratar o envio. A com falha mantém o Reenviar e o motivo.',
    mode: 'chamados',
    items: sendingItems,
  },
  {
    id: 'visualizador',
    label: 'Foto ampliada · fechar, navegar e baixar',
    desc: 'Voltar no canto superior esquerdo, X no direito, Esc, clique na área escura e o voltar do aparelho fecham e mantêm a tela de origem. Setas nas laterais e do teclado navegam entre as fotos do chamado; o contador fica no topo. A pílula Baixar acompanha a foto selecionada. Zoom, arrastar e abrir o original continuam.',
    mode: 'chamados',
    items: conversationItems,
    autoPhoto: 1,
  },
  {
    id: 'perfil',
    label: 'Foto de perfil ampliada',
    desc: 'O mesmo fechamento: Voltar visível, X, Esc, fundo escuro e voltar do aparelho. Mantém nome e telefone. Não tem Baixar nem navegação.',
    mode: 'contato',
    items: [],
    autoProfile: true,
  },
  {
    id: 'ficha',
    label: 'Ficha de Atendimentos · mesmo grupo e visualizador',
    desc: 'A ficha só de leitura usa o mesmo agrupamento e a mesma navegação, com o recorte do atendimento consultado. Abrir uma foto mostra o visualizador igual, com Baixar para quem já pode ver a imagem.',
    mode: 'ficha',
    items: conversationItems,
  },
]

function sceneFromUrl() {
  const requested = params.get('cena')
  return scenes.find((item) => item.id === requested) ?? scenes[0]
}

// --- página -----------------------------------------------------------------

type ViewerState = { kind: 'photo'; index: number } | { kind: 'profile' }

export default function Prototype889() {
  const [scene, setScene] = useState<Scene>(sceneFromUrl)
  const [action, setAction] = useState<string | null>(null)
  const [viewer, setViewer] = useState<ViewerState | null>(null)
  const viewerRef = useRef<ViewerState | null>(null)
  const lastFocus = useRef<HTMLElement | null>(null)
  const openedInitial = useRef(false)

  const photos = useMemo(
    () =>
      scene.items.flatMap((item) =>
        item.kind === 'group' ? item.photos : item.kind === 'single' ? [item.photo] : [],
      ),
    [scene],
  )

  useEffect(() => {
    viewerRef.current = viewer
  }, [viewer])

  // Voltar do aparelho fecha o visualizador; cada abertura empilha um estado no histórico.
  useEffect(() => {
    const onPop = () => {
      if (viewerRef.current) setViewer(null)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const closeViewer = () => {
    if (window.history.state?.prototype889Viewer) {
      window.history.back()
    } else {
      setViewer(null)
    }
  }

  const openViewer = (next: ViewerState, trigger?: HTMLElement | null) => {
    lastFocus.current = trigger ?? (document.activeElement as HTMLElement | null)
    setViewer(next)
    window.history.pushState({ prototype889Viewer: true }, '')
  }

  const openPhoto = (photo: Photo, trigger?: HTMLElement | null) => {
    const index = photos.findIndex((item) => item.id === photo.id)
    if (index < 0) return
    openViewer({ kind: 'photo', index }, trigger)
  }

  const openProfile = (trigger?: HTMLElement | null) => openViewer({ kind: 'profile' }, trigger)

  // Abre já na cena pedida (visualizador/perfil) ou em &foto=<n> (1-based).
  useEffect(() => {
    if (openedInitial.current) return
    openedInitial.current = true
    const fotoParam = Number(params.get('foto'))
    if (Number.isFinite(fotoParam) && fotoParam > 0 && photos.length > 0) {
      openViewer({ kind: 'photo', index: Math.min(fotoParam - 1, photos.length - 1) })
      return
    }
    if (scene.autoPhoto !== undefined && photos.length > 0) {
      openViewer({ kind: 'photo', index: Math.min(scene.autoPhoto, photos.length - 1) })
      return
    }
    if (scene.autoProfile) openViewer({ kind: 'profile' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Trava a rolagem da página enquanto o visualizador está aberto.
  const viewerOpen = viewer !== null
  useEffect(() => {
    if (!viewerOpen) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [viewerOpen])

  // Foco ao abrir: primeiro controle do visualizador; ao fechar, volta para quem abriu.
  const wasOpen = useRef(false)
  useEffect(() => {
    const open = viewer !== null
    if (open && !wasOpen.current) {
      window.requestAnimationFrame(() => {
        const target = document.querySelector<HTMLElement>('[data-autofocus="true"]')
        target?.focus({ preventScroll: true })
      })
    }
    if (!open && wasOpen.current) {
      lastFocus.current?.focus({ preventScroll: true })
      lastFocus.current = null
    }
    wasOpen.current = open
  }, [viewer])

  // Trava o Tab dentro do visualizador.
  useEffect(() => {
    if (!viewer) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return
      const root = document.querySelector<HTMLElement>('[role="dialog"][aria-modal="true"]')
      if (!root) return
      const focusables = Array.from(
        root.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], textarea, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null)
      if (focusables.length === 0) return
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [viewer])

  const goPhoto = (step: number) => {
    if (!viewer || viewer.kind !== 'photo') return
    const next = viewer.index + step
    if (next < 0 || next >= photos.length) return
    setViewer({ kind: 'photo', index: next })
  }

  const goScene = (index: number) => {
    if (viewer) return
    const next = scenes[(index + scenes.length) % scenes.length]
    setScene(next)
    setAction(null)
    const url = new URL(window.location.href)
    url.searchParams.set('cena', next.id)
    url.searchParams.delete('foto')
    window.history.replaceState(null, '', url)
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const typing =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      if (viewer) {
        if (event.key === 'Escape') {
          event.preventDefault()
          closeViewer()
        }
        if (typing) return
        if (event.key === 'ArrowLeft') {
          event.preventDefault()
          goPhoto(-1)
        }
        if (event.key === 'ArrowRight') {
          event.preventDefault()
          goPhoto(1)
        }
        return
      }
      if (typing) return
      if (event.key === 'ArrowLeft') goScene(scenes.findIndex((item) => item.id === scene.id) - 1)
      if (event.key === 'ArrowRight') goScene(scenes.findIndex((item) => item.id === scene.id) + 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const currentIndex = scenes.findIndex((item) => item.id === scene.id)

  const content = (
    <div
      className={cn('flex min-h-dvh flex-col bg-background text-foreground', moldura && 'min-h-0')}
    >
      <main
        className={cn(
          'mx-auto flex w-full flex-col gap-4',
          moldura ? 'w-[390px] px-3 py-4' : 'max-w-[820px] px-4 py-6 pb-24',
        )}
      >
        {!moldura && (
          <header className="flex flex-col gap-1">
            <p className="overline text-ink-faint">
              Protótipo #889 · Fotos: fechar, agrupar e navegar
            </p>
            <h1 className="title-panel">{scene.label}</h1>
            <p className="body-sm text-ink-soft">{scene.desc}</p>
          </header>
        )}
        {moldura && <p className="caption text-ink-faint">Prévia no celular · 390 px</p>}
        <div className={cn(moldura && 'h-[760px] overflow-hidden')}>
          {scene.mode === 'contato' ? (
            <ContactCard
              isPhone={phone}
              onOpenProfile={() => openProfile(document.activeElement as HTMLElement | null)}
            />
          ) : (
            <ChatCard
              items={scene.items}
              mode={scene.mode}
              isPhone={phone}
              onOpenPhoto={(photo) =>
                openPhoto(photo, document.activeElement as HTMLElement | null)
              }
              onOpenProfile={() => openProfile(document.activeElement as HTMLElement | null)}
              onAction={setAction}
              onRetryPhoto={(photo) => setAction(`Reenviar a foto ${photo.name}`)}
            />
          )}
        </div>
        {action && (
          <p
            data-testid="prototype-action"
            className="rounded-(--radius-8) border border-line-soft bg-card px-3 py-2 caption text-ink-soft"
          >
            Ação simulada: {action}
          </p>
        )}
      </main>
      {!captura && (
        <div className="fixed bottom-4 left-1/2 z-[70] flex max-w-[calc(100vw-1rem)] -translate-x-1/2 items-center gap-1 rounded-full border border-line bg-foreground px-1.5 py-1 text-background shadow-(--shadow)">
          <button
            type="button"
            aria-label="Cena anterior"
            className="flex size-7 shrink-0 items-center justify-center rounded-full text-background transition-colors hover:bg-background/15"
            onClick={() => goScene(currentIndex - 1)}
          >
            <ChevronLeft strokeWidth={1.7} className="size-[15px]" aria-hidden />
          </button>
          <span className="caption min-w-0 truncate px-1 font-medium whitespace-nowrap">
            Protótipo #889 · {currentIndex + 1}/{scenes.length} · {scene.label}
          </span>
          <button
            type="button"
            aria-label="Próxima cena"
            className="flex size-7 shrink-0 items-center justify-center rounded-full text-background transition-colors hover:bg-background/15"
            onClick={() => goScene(currentIndex + 1)}
          >
            <ChevronRight strokeWidth={1.7} className="size-[15px]" aria-hidden />
          </button>
        </div>
      )}
      {viewer?.kind === 'photo' && photos[viewer.index] && (
        <PhotoViewer
          photos={photos}
          index={viewer.index}
          onChangeIndex={(next) => setViewer({ kind: 'photo', index: next })}
          onClose={closeViewer}
          isPhone={phone}
          framed={moldura}
          readOnly={scene.mode === 'ficha'}
        />
      )}
      {viewer?.kind === 'profile' && (
        <ProfileViewer onClose={closeViewer} isPhone={phone} framed={moldura} />
      )}
    </div>
  )

  if (moldura) {
    return (
      <div className="flex min-h-dvh items-start justify-center bg-muted py-6">
        <div className="relative w-[390px] overflow-hidden rounded-[28px] border border-line bg-background shadow-(--shadow)">
          {content}
        </div>
      </div>
    )
  }

  return content
}
