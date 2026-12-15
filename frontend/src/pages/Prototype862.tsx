// PROTÓTIPO #862 — descartável, não vai para a main.
// Situação de entrega e hora no balão do chat de Chamados como no WhatsApp:
// Enviando = relógio; Enviada = 1 check; Entregue = 2 checks; Lida = 2 checks em outra cor;
// Falhou = ícone de alerta (o balão continua vermelho-claro, com o Reenviar e o motivo).
// Hora e ícone ficam juntos no canto inferior direito do balão; o nome da situação fica
// só no tooltip e no nome acessível. O espaço do Reenviar continua reservado à esquerda do
// conjunto para o balão não crescer na falha. Mensagens recebidas: só a hora, à direita.
// Ver: https://github.com/gcaspp-labs/xet/issues/862
//
// Uma única versão (ajuste do balão existente), com as cenas de cada estado.
// Parâmetros: ?prototype=862&cena=<id>&tema=claro|escuro&contraste=alto&captura=1
// Dados fictícios (o repositório é público).
import {
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Clock,
  FileText,
  History,
  Image as ImageIcon,
  Play,
  RotateCw,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

// --- parâmetros -------------------------------------------------------------

type Tema = 'claro' | 'escuro'

const params = new URLSearchParams(window.location.search)
const captura = params.get('captura') === '1'
const tema = (params.get('tema') ?? 'claro') as Tema
const contraste = params.get('contraste') === 'alto'

if (typeof document !== 'undefined') {
  document.documentElement.dataset.theme = tema === 'escuro' ? 'dark' : 'light'
  if (contraste) {
    document.documentElement.dataset.contrast = 'high'
  } else {
    delete document.documentElement.dataset.contrast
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

// No balão enviado (primary), os três primeiros usam a cor do texto do balão;
// Lida troca a cor; falha usa o vermelho do token danger.
const deliveryTones: Record<Delivery, string> = {
  pending: 'text-primary-foreground/70',
  sent: 'text-primary-foreground/70',
  delivered: 'text-primary-foreground/70',
  read: 'text-success-soft',
  failed: 'text-danger',
}

type MediaKind = 'text' | 'image' | 'document' | 'audio'

type FakeMessage = {
  id: string
  side: 'in' | 'out'
  time: string
  tag?: string
  kind?: MediaKind
  status?: Delivery
  author?: string
  body?: string
  caption?: string
  fileName?: string
  fileSize?: string
  duration?: string
  quote?: { author: string; text: string }
  edited?: boolean
  showChanges?: boolean
  failedReason?: string
  retryable?: boolean
}

type Scene = {
  id: string
  label: string
  desc: string
  messages: FakeMessage[]
}

const wave = [4, 8, 12, 6, 10, 14, 7, 5, 11, 9, 13, 6, 8, 4, 10, 12, 5, 9, 7, 3, 11, 6]

const scenes: Scene[] = [
  {
    id: 'conversa',
    label: 'Conversa · os cinco estados',
    desc: 'Os nomes em cinza fora do balão são só do protótipo. Enviando = relógio; Enviada = 1 check; Entregue = 2 checks; Lida = 2 checks em outra cor; Falhou = alerta. Hora e ícone juntos no canto inferior direito; a mensagem recebida mostra só a hora, à direita.',
    messages: [
      {
        id: 'c1',
        side: 'in',
        time: '09:41',
        body: 'Bom dia! Preciso do comprovante de residência atualizado.',
      },
      {
        id: 'c2',
        side: 'out',
        time: '09:42',
        tag: 'Enviando',
        status: 'pending',
        author: 'Ana Souza:',
        body: 'Bom dia, Maria. Já estou verificando.',
      },
      {
        id: 'c3',
        side: 'out',
        time: '09:43',
        tag: 'Enviada',
        status: 'sent',
        author: 'Ana Souza:',
        body: 'O comprovante está no seu cadastro.',
      },
      {
        id: 'c4',
        side: 'out',
        time: '09:44',
        tag: 'Entregue',
        status: 'delivered',
        author: 'Ana Souza:',
        body: 'Pode enviar uma foto legível, por favor?',
      },
      {
        id: 'c5',
        side: 'out',
        time: '09:45',
        tag: 'Lida',
        status: 'read',
        author: 'Ana Souza:',
        body: 'Assim que chegar, encaminho para o setor responsável.',
      },
      {
        id: 'c6',
        side: 'out',
        time: '09:46',
        tag: 'Falhou',
        status: 'failed',
        author: 'Ana Souza:',
        body: 'Segue o protocolo 2026-000512.',
        failedReason: 'Número do setor desconectado.',
      },
      {
        id: 'c7',
        side: 'in',
        time: '09:47',
        body: 'Certo, obrigada!',
      },
    ],
  },
  {
    id: 'mesmo-balao',
    label: 'O mesmo balão nos cinco estados',
    desc: 'O mesmo texto nos cinco estados: o balão mantém a mesma largura e altura, e a hora e o ícone ficam no mesmo lugar. Só o desenho do ícone e a cor mudam; o nome da situação só aparece no tooltip e no nome acessível.',
    messages: [
      {
        id: 'm1',
        side: 'out',
        time: '19:44',
        tag: 'Enviando',
        status: 'pending',
        author: 'Ana Souza:',
        body: 'Pode deixar, já verifico.',
      },
      {
        id: 'm2',
        side: 'out',
        time: '19:44',
        tag: 'Enviada',
        status: 'sent',
        author: 'Ana Souza:',
        body: 'Pode deixar, já verifico.',
      },
      {
        id: 'm3',
        side: 'out',
        time: '19:44',
        tag: 'Entregue',
        status: 'delivered',
        author: 'Ana Souza:',
        body: 'Pode deixar, já verifico.',
      },
      {
        id: 'm4',
        side: 'out',
        time: '19:44',
        tag: 'Lida',
        status: 'read',
        author: 'Ana Souza:',
        body: 'Pode deixar, já verifico.',
      },
      {
        id: 'm5',
        side: 'out',
        time: '19:44',
        tag: 'Falhou',
        status: 'failed',
        author: 'Ana Souza:',
        body: 'Pode deixar, já verifico.',
        failedReason: 'Sem conexão com o servidor.',
      },
    ],
  },
  {
    id: 'tipos',
    label: 'Imagem, documento, áudio e citação',
    desc: 'Os ícones aparecem no mesmo lugar em todos os tipos de balão. O áudio enviado mantém a linha do atendente (regra 3); a mensagem editada mantém Ver versões e · Editada depois da hora e do ícone.',
    messages: [
      {
        id: 't1',
        side: 'in',
        time: '09:48',
        tag: 'Recebida · imagem',
        kind: 'image',
        caption: 'Segue o comprovante.',
      },
      {
        id: 't2',
        side: 'out',
        time: '09:49',
        tag: 'Enviada · imagem',
        status: 'delivered',
        kind: 'image',
        author: 'Ana Souza:',
        caption: 'Segue o comprovante de residência.',
      },
      {
        id: 't3',
        side: 'out',
        time: '09:50',
        tag: 'Lida · documento',
        status: 'read',
        kind: 'document',
        author: 'Ana Souza:',
        fileName: 'comprovante-residencia.pdf',
        fileSize: '184 KB',
      },
      {
        id: 't4',
        side: 'out',
        time: '09:51',
        tag: 'Entregue · áudio',
        status: 'delivered',
        kind: 'audio',
        author: 'Ana Souza',
        duration: '0:18',
      },
      {
        id: 't5',
        side: 'in',
        time: '09:52',
        tag: 'Recebida · áudio',
        kind: 'audio',
        duration: '0:12',
      },
      {
        id: 't6',
        side: 'out',
        time: '09:53',
        tag: 'Lida · editada',
        status: 'read',
        author: 'Ana Souza:',
        body: 'Claro, acabei de enviar.',
        quote: { author: 'Maria Oliveira', text: 'Pode enviar uma foto legível, por favor?' },
        edited: true,
        showChanges: true,
      },
    ],
  },
  {
    id: 'falha',
    label: 'Falha e Reenviar',
    desc: 'O balão com falha continua vermelho-claro com o Reenviar no rodapé e o motivo no tooltip ao passar o mouse, focar pelo teclado ou tocar. O texto "Falhou" vira o ícone de alerta, com "Falhou" no tooltip e no nome acessível; o balão não cresce.',
    messages: [
      {
        id: 'f1',
        side: 'out',
        time: '09:46',
        tag: 'Falhou',
        status: 'failed',
        author: 'Ana Souza:',
        body: 'Segue o protocolo 2026-000512.',
        failedReason: 'Número do setor desconectado.',
      },
      {
        id: 'f2',
        side: 'out',
        time: '09:47',
        tag: 'Falhou · texto curto',
        status: 'failed',
        author: 'Ana Souza:',
        body: 'Ok',
        failedReason: 'Sem conexão com o servidor.',
      },
      {
        id: 'f3',
        side: 'in',
        time: '09:48',
        body: 'Alguém pode me responder?',
      },
    ],
  },
  {
    id: 'recebidas',
    label: 'Mensagens recebidas · só a hora',
    desc: 'Mensagens recebidas mostram só a hora, alinhada à direita do balão, sem ícone de entrega, em texto, imagem, áudio e citação.',
    messages: [
      {
        id: 'r1',
        side: 'in',
        time: '09:41',
        body: 'Bom dia! Preciso do comprovante de residência atualizado.',
      },
      {
        id: 'r2',
        side: 'in',
        time: '09:42',
        kind: 'image',
        caption: 'Segue o comprovante.',
      },
      {
        id: 'r3',
        side: 'in',
        time: '09:43',
        kind: 'audio',
        duration: '0:12',
      },
      {
        id: 'r4',
        side: 'in',
        time: '09:44',
        body: 'Qual é o protocolo?',
        quote: { author: 'Ana Souza', text: 'Segue o protocolo 2026-000512.' },
      },
    ],
  },
]

// --- ícones e rodapé --------------------------------------------------------

function useTouchTooltip() {
  const [open, setOpen] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.pointerType !== 'touch') return
    setOpen(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setOpen(false), 4000)
  }
  return { open, setOpen, onPointerDown }
}

function DeliveryGlyph({ status }: { status: Delivery }) {
  if (status === 'pending') {
    return <Clock strokeWidth={1.7} className="size-[15px]" aria-hidden />
  }
  if (status === 'sent') {
    return <Check strokeWidth={1.7} className="size-[15px]" aria-hidden />
  }
  if (status === 'delivered' || status === 'read') {
    return <CheckCheck strokeWidth={1.7} className="size-[15px]" aria-hidden />
  }
  return <CircleAlert strokeWidth={1.7} className="size-[15px]" aria-hidden />
}

function StatusMark({ status }: { status: Delivery }) {
  const tooltip = useTouchTooltip()
  const label = deliveryLabels[status]
  return (
    <Tooltip open={tooltip.open} onOpenChange={tooltip.setOpen}>
      <TooltipTrigger
        delay={0}
        closeOnClick={false}
        render={
          <span
            role="img"
            tabIndex={0}
            aria-label={label}
            data-slot="message-status"
            data-status={status}
            onPointerDown={tooltip.onPointerDown}
            className={cn(
              'inline-grid size-[15px] shrink-0 place-items-center leading-none focus-visible:outline-2 focus-visible:outline-offset-2',
              status === 'failed' ? 'outline-focus' : 'outline-primary-foreground',
              deliveryTones[status],
            )}
          />
        }
      >
        <DeliveryGlyph status={status} />
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

function RetryButton({ reason, onRetry }: { reason: string; onRetry: () => void }) {
  const tooltip = useTouchTooltip()
  return (
    <Tooltip open={tooltip.open} onOpenChange={tooltip.setOpen}>
      <TooltipTrigger
        delay={0}
        closeOnClick={false}
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Reenviar. ${reason}`}
            onClick={onRetry}
            onPointerDown={tooltip.onPointerDown}
            className="-my-2 size-8 shrink-0 rounded-(--radius-7) text-danger hover:bg-danger/10"
          >
            <RotateCw strokeWidth={1.7} className="size-[15px]" aria-hidden />
          </Button>
        }
      />
      <TooltipContent>{reason} Toque para reenviar.</TooltipContent>
    </Tooltip>
  )
}

function Footer({ msg, onRetry }: { msg: FakeMessage; onRetry: () => void }) {
  const outbound = msg.side === 'out'
  const failed = outbound && msg.status === 'failed'
  const onPrimary = outbound && !failed
  const timeTone = onPrimary ? 'text-primary-foreground' : 'text-ink-soft'
  const extraTone = onPrimary ? 'text-primary-foreground' : 'text-ink-soft'
  const showRetry = failed && msg.retryable !== false

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {msg.showChanges && (
        <span
          className={cn(
            'inline-flex h-auto items-center gap-1 px-1 py-0 caption font-medium',
            extraTone,
          )}
        >
          <History strokeWidth={1.7} className="size-[15px]" aria-hidden />
          Ver versões
        </span>
      )}
      {outbound &&
        msg.status &&
        (showRetry ? (
          <RetryButton
            reason={msg.failedReason ?? 'Não foi possível enviar agora.'}
            onRetry={onRetry}
          />
        ) : (
          <span aria-hidden className="-my-2 size-8 shrink-0" />
        ))}
      <span className="inline-flex items-center gap-1">
        <span className={cn('mono-num caption', timeTone)}>{msg.time}</span>
        {outbound && msg.status && <StatusMark status={msg.status} />}
      </span>
      {msg.edited && <span className={cn('caption font-medium', extraTone)}>· Editada</span>}
    </div>
  )
}

// --- balão ------------------------------------------------------------------

function Media({ msg, onPrimary }: { msg: FakeMessage; onPrimary: boolean }) {
  const kind = msg.kind ?? 'text'

  if (kind === 'image') {
    return (
      <div
        aria-hidden
        className={cn(
          'flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-(--radius-8) border',
          onPrimary
            ? 'border-primary-foreground/30 bg-primary-foreground/10 text-primary-foreground'
            : 'border-line-soft bg-muted text-ink-faint',
        )}
      >
        <ImageIcon strokeWidth={1.7} className="size-8" />
      </div>
    )
  }

  if (kind === 'document') {
    return (
      <div
        className={cn(
          'flex w-full flex-col overflow-hidden rounded-(--radius-8) border bg-card text-foreground',
          onPrimary ? 'border-primary-foreground/30' : 'border-line-soft',
        )}
      >
        <div className="flex items-center gap-2 px-3 py-2">
          <FileText strokeWidth={1.7} className="size-[17px] shrink-0 text-ink-soft" aria-hidden />
          <span className="body-sm min-w-0 flex-1 truncate">{msg.fileName}</span>
          <span className="caption shrink-0 text-ink-soft">{msg.fileSize}</span>
        </div>
        <div className="flex items-stretch border-t border-line-soft caption text-ink-soft">
          <span className="flex h-8 flex-1 items-center justify-center">Visualizar</span>
          <span aria-hidden className="w-px bg-line-soft" />
          <span className="flex h-8 flex-1 items-center justify-center">Baixar</span>
        </div>
      </div>
    )
  }

  if (kind === 'audio') {
    return (
      <div
        className={cn(
          'flex w-full items-center gap-2 rounded-(--radius-8) border px-2.5 py-2',
          onPrimary
            ? 'border-primary-foreground/25 bg-primary-foreground/10'
            : 'border-line-soft bg-muted/60',
        )}
      >
        <span
          className={cn(
            'grid size-7 shrink-0 place-items-center rounded-full',
            onPrimary ? 'bg-primary-foreground text-primary' : 'bg-card text-ink',
          )}
        >
          <Play strokeWidth={1.7} className="size-[14px]" aria-hidden />
        </span>
        <span aria-hidden className="flex h-5 flex-1 items-center gap-[2px]">
          {wave.map((height, index) => (
            <span
              key={index}
              style={{ height }}
              className={cn(
                'w-[2px] rounded-full',
                onPrimary ? 'bg-primary-foreground/70' : 'bg-ink-faint',
              )}
            />
          ))}
        </span>
        <span
          className={cn(
            'mono-num caption shrink-0',
            onPrimary ? 'text-primary-foreground' : 'text-ink-soft',
          )}
        >
          {msg.duration}
        </span>
      </div>
    )
  }

  return null
}

function MessageItem({ msg, onRetry }: { msg: FakeMessage; onRetry: () => void }) {
  const outbound = msg.side === 'out'
  const failed = outbound && msg.status === 'failed'
  const onPrimary = outbound && !failed
  const kind = msg.kind ?? 'text'
  const wide = kind === 'image' || kind === 'document' || (kind === 'audio' && !outbound)
  const bodyTone = outbound && !failed ? 'text-primary-foreground' : 'text-ink'
  const softTone = onPrimary ? 'text-primary-foreground' : 'text-ink-soft'
  const quoteTone = onPrimary
    ? 'border-primary-foreground/60 bg-primary-foreground/10'
    : 'border-accent bg-muted'

  return (
    <li
      className={cn(
        'flex max-w-[78%] flex-col gap-1',
        outbound ? 'items-end self-end' : 'items-start self-start',
      )}
    >
      {msg.tag && <span className="caption text-ink-faint">{msg.tag}</span>}
      <div
        data-slot="message-bubble"
        data-delivery={outbound ? msg.status : undefined}
        className={cn(
          'flex min-w-0 flex-col gap-1 rounded-(--radius-12) border px-3 py-2',
          wide && 'w-[21.5rem] max-w-full',
          outbound ? 'rounded-br-(--radius-6)' : 'rounded-bl-(--radius-6)',
          outbound
            ? failed
              ? 'border-danger bg-danger-soft text-ink'
              : 'border-primary bg-primary text-primary-foreground'
            : 'border-line bg-card text-ink',
        )}
      >
        {msg.quote && (
          <div
            className={cn(
              'flex flex-col gap-0.5 rounded-(--radius-6) border-l-2 px-2 py-1 caption',
              quoteTone,
            )}
          >
            <span className={cn('font-medium', softTone)}>{msg.quote.author}</span>
            <span
              className={cn(outbound && !failed ? 'text-primary-foreground/85' : 'text-ink-soft')}
            >
              {msg.quote.text}
            </span>
          </div>
        )}
        {kind === 'audio' && outbound && msg.author && (
          <p className={cn('caption font-medium', bodyTone)}>{msg.author}</p>
        )}
        {kind !== 'audio' && kind !== 'text' && <Media msg={msg} onPrimary={outbound && !failed} />}
        {kind === 'audio' && <Media msg={msg} onPrimary={outbound && !failed} />}
        {msg.author && kind !== 'audio' && !msg.caption && (
          <p className={cn('whitespace-pre-wrap break-words', bodyTone)}>
            <strong className="font-semibold">{msg.author}</strong>
            {msg.body && (
              <>
                {'\n'}
                {msg.body}
              </>
            )}
          </p>
        )}
        {msg.author && kind === 'audio' && msg.body && (
          <p className={cn('whitespace-pre-wrap break-words', bodyTone)}>{msg.body}</p>
        )}
        {!msg.author && msg.body && (
          <p className={cn('whitespace-pre-wrap break-words', bodyTone)}>{msg.body}</p>
        )}
        {msg.caption && (
          <p className={cn('whitespace-pre-wrap break-words', bodyTone)}>
            {msg.author ? (
              <>
                <strong className="font-semibold">{msg.author}</strong>
                {'\n'}
              </>
            ) : null}
            {msg.caption}
          </p>
        )}
        <Footer msg={msg} onRetry={onRetry} />
      </div>
    </li>
  )
}

// --- página -----------------------------------------------------------------

function sceneFromUrl() {
  const requested = params.get('cena')
  return scenes.find((item) => item.id === requested) ?? scenes[0]
}

export default function Prototype862() {
  const [scene, setScene] = useState<Scene>(sceneFromUrl)
  const [action, setAction] = useState<string | null>(null)

  const go = (index: number) => {
    const next = scenes[(index + scenes.length) % scenes.length]
    setScene(next)
    setAction(null)
    const url = new URL(window.location.href)
    url.searchParams.set('cena', next.id)
    window.history.replaceState(null, '', url)
  }

  const currentIndex = scenes.findIndex((item) => item.id === scene.id)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return
      }
      if (event.key === 'ArrowLeft') go(currentIndex - 1)
      if (event.key === 'ArrowRight') go(currentIndex + 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <main className="mx-auto flex w-full max-w-[820px] flex-col gap-4 px-4 py-6 pb-24">
        <header className="flex flex-col gap-1">
          <p className="overline text-ink-faint">
            Protótipo #862 · Situação de entrega e hora no balão
          </p>
          <h1 className="title-panel">{scene.label}</h1>
          <p className="body-sm text-ink-soft">{scene.desc}</p>
        </header>
        <section className="overflow-hidden rounded-(--radius-12) border border-line bg-card">
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-2.5">
            <span className="body-strong">Maria Oliveira</span>
            <span className="caption text-ink-soft">Chamados · dados fictícios</span>
          </div>
          <div className="flex flex-col gap-3 border-y border-line-soft bg-background px-4 py-4">
            <ol key={scene.id} className="flex flex-col gap-2">
              {scene.messages.map((msg) => (
                <MessageItem
                  key={msg.id}
                  msg={msg}
                  onRetry={() =>
                    setAction(
                      `Reenviar "${msg.body ?? msg.fileName ?? 'mensagem'}" (mesmo identificador, sem duplicar no WhatsApp)`,
                    )
                  }
                />
              ))}
            </ol>
          </div>
        </section>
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
        <div className="fixed bottom-4 left-1/2 z-[70] flex max-w-[calc(100vw-1rem)] -translate-x-1/2 items-center gap-1 rounded-(--radius-pill) border border-line bg-foreground px-1.5 py-1 text-background shadow-(--shadow)">
          <button
            type="button"
            aria-label="Cena anterior"
            className="flex size-7 shrink-0 items-center justify-center rounded-full text-background transition-colors hover:bg-background/15"
            onClick={() => go(currentIndex - 1)}
          >
            <ChevronLeft strokeWidth={1.7} className="size-[15px]" aria-hidden />
          </button>
          <span className="caption min-w-0 truncate px-1 font-medium whitespace-nowrap">
            Protótipo #862 · {currentIndex + 1}/{scenes.length} · {scene.label}
          </span>
          <button
            type="button"
            aria-label="Próxima cena"
            className="flex size-7 shrink-0 items-center justify-center rounded-full text-background transition-colors hover:bg-background/15"
            onClick={() => go(currentIndex + 1)}
          >
            <ChevronRight strokeWidth={1.7} className="size-[15px]" aria-hidden />
          </button>
        </div>
      )}
    </div>
  )
}
