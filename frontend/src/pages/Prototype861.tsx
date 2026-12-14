// PROTÓTIPO #861 — descartável, não vai para a main.
// Cartão de contato na conversa no estilo do WhatsApp: foto à esquerda, nome em destaque
// com só o ícone de copiar número ao lado (tooltip "Copiar número"), órgão e telefone em
// texto pequeno embaixo do nome; rodapé com Conversar e Salvar contato. Vale igual no
// balão recebido e no enviado. Ver: https://github.com/gcaspp-labs/xet/issues/861
//
// Uma única versão (ajuste de componente existente), com as cenas de cada estado.
// Parâmetros: ?prototype=861&cena=nao-salvo&tema=claro|escuro&captura=1
// Dados fictícios (o repositório é público).
import { ChevronLeft, ChevronRight, Copy, UserRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { copyPhone } from '@/components/PhoneCopy'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/components/ui/popover'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { formatPhone } from '@/lib/format'
import { cn } from '@/lib/utils'

// --- parâmetros -------------------------------------------------------------

type Tema = 'claro' | 'escuro'

const params = new URLSearchParams(window.location.search)
const captura = params.get('captura') === '1'
const tema = (params.get('tema') ?? 'claro') as Tema

if (typeof document !== 'undefined') {
  document.documentElement.dataset.theme = tema === 'escuro' ? 'dark' : 'light'
}

// --- dados fictícios --------------------------------------------------------

type PhoneItem = { phone: string; saved: boolean }

type CardSpec = {
  name: string
  organization: string | null
  phones: PhoneItem[]
  photo?: string | null
  phoneName?: boolean
}

type Scene = {
  id: string
  label: string
  desc: string
  canStart: boolean
  received: CardSpec
  sent: CardSpec
  contexts?: boolean
}

function photoSvg(bg: string, skin: string, shirt: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="${bg}"/><circle cx="48" cy="37" r="16" fill="${skin}"/><path d="M15 96c3-20 16-30 33-30s30 10 33 30z" fill="${shirt}"/></svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

const photoA = photoSvg('#cfe3ef', '#8aa9bd', '#6d8fa6')
const photoB = photoSvg('#f1dfd2', '#b98f7a', '#a07a68')

const maria = (saved: boolean, photo: string | null = null): CardSpec => ({
  name: 'Maria Aparecida de Souza',
  organization: 'Prefeitura Municipal de Itupeva — Secretaria de Educação',
  phones: [{ phone: '5511988887777', saved }],
  photo,
})

const joao = (saved: boolean, photo: string | null = null): CardSpec => ({
  name: 'João Batista Ferreira',
  organization: 'Prefeitura Municipal de Itupeva — Secretaria de Obras',
  phones: [{ phone: '5511977776666', saved }],
  photo,
})

const anaPaula = (saved: boolean, photo: string | null = null): CardSpec => ({
  name: 'Ana Paula Ribeiro',
  organization: 'Câmara Municipal de Itupeva — Administração',
  phones: [
    { phone: '5511966665555', saved },
    { phone: '5511966664444', saved },
    { phone: '5511966663333', saved },
  ],
  photo,
})

const rafael = (saved: boolean, photo: string | null = null): CardSpec => ({
  name: 'Rafael dos Santos Lima',
  organization: 'Câmara Municipal de Itupeva — Finanças',
  phones: [
    { phone: '5511955554444', saved },
    { phone: '5511955553333', saved },
  ],
  photo,
})

const scenes: Scene[] = [
  {
    id: 'nao-salvo',
    label: 'Não salvo · 1 número',
    desc: 'Contato que ainda não está salvo: rodapé com Conversar e Salvar contato. O mesmo cartão no balão recebido e no enviado.',
    canStart: true,
    received: maria(false),
    sent: joao(false),
  },
  {
    id: 'salvo-foto',
    label: 'Já salvo · com foto',
    desc: 'Contato salvo com foto no cadastro: a foto aparece no lugar das iniciais e o rodapé inteiro fica só com Conversar.',
    canStart: true,
    received: maria(true, photoA),
    sent: joao(true, photoB),
  },
  {
    id: 'sem-permissao-nao-salvo',
    label: 'Sem permissão · não salvo',
    desc: 'Quem não pode abrir chamado só pode salvar o contato: o rodapé fica só com Salvar contato.',
    canStart: false,
    received: maria(false),
    sent: joao(false),
  },
  {
    id: 'sem-permissao-salvo',
    label: 'Sem permissão · já salvo',
    desc: 'Sem permissão para abrir chamado e contato já salvo: o cartão fica sem rodapé.',
    canStart: false,
    received: maria(true, photoA),
    sent: joao(true),
  },
  {
    id: 'varios',
    label: 'Vários números · não salvo',
    desc: 'Um cartão só. O ícone de copiar e os botões Conversar e Salvar contato abrem a lista de números para escolher.',
    canStart: true,
    received: anaPaula(false),
    sent: rafael(false),
  },
  {
    id: 'varios-salvos',
    label: 'Vários números · todos salvos',
    desc: 'Com todos os números salvos, o rodapé fica só com Conversar. Copiar continua abrindo a lista de números.',
    canStart: true,
    received: anaPaula(true, photoA),
    sent: rafael(true, photoB),
  },
  {
    id: 'previa-historico',
    label: 'Prévia e histórico',
    desc: 'Na prévia de Enviar contato e no histórico de alterações o cartão aparece igual, com o rodapé sem ação.',
    canStart: true,
    received: maria(false, photoA),
    sent: joao(false, photoB),
    contexts: true,
  },
]

// --- cartão -----------------------------------------------------------------

function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean)
  return ((words[0]?.[0] ?? '') + (words[1]?.[0] ?? '')).toUpperCase()
}

function CardAvatar({ spec }: { spec: CardSpec }) {
  if (spec.photo) {
    return (
      <img
        src={spec.photo}
        alt={`Foto de ${spec.name}`}
        className="size-12 shrink-0 rounded-full border border-line-soft object-cover"
      />
    )
  }
  if (spec.phoneName) {
    return (
      <span
        aria-hidden
        className="flex size-12 shrink-0 items-center justify-center rounded-full border border-line-soft bg-muted text-ink-soft"
      >
        <UserRound strokeWidth={1.7} className="size-[26px]" />
      </span>
    )
  }
  return (
    <span
      aria-hidden
      className="flex size-12 shrink-0 items-center justify-center rounded-full border border-line-soft bg-accent-soft text-[calc(17px*var(--text-scale))] font-semibold text-accent-strong select-none"
    >
      {initials(spec.name)}
    </span>
  )
}

type OpenMode = 'copy' | 'conversar' | 'salvar'

function NumberList({
  mode,
  phones,
  onCopy,
  onChoose,
}: {
  mode: OpenMode
  phones: PhoneItem[]
  onCopy: (phone: string) => void
  onChoose: (phone: string) => void
}) {
  const title =
    mode === 'copy' ? 'Copiar número' : mode === 'salvar' ? 'Salvar contato' : 'Conversar'
  return (
    <PopoverContent
      align="start"
      side="bottom"
      sideOffset={6}
      className="w-72 max-w-(--available-width) gap-0 overflow-hidden p-0"
    >
      <div className="border-b border-line-soft px-3 py-2">
        <PopoverTitle className="label text-ink-soft">{title}</PopoverTitle>
      </div>
      <ul className="flex flex-col">
        {phones.map((item) => {
          const label = formatPhone(item.phone)
          if (mode === 'copy') {
            return (
              <li key={item.phone} className="border-b border-line-soft last:border-b-0">
                <div className="flex items-center justify-between gap-2 py-1 pr-1.5 pl-3">
                  <span className="mono-num">{label}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Copiar ${label}`}
                    title="Copiar número"
                    className="size-8 text-ink-soft hover:text-foreground"
                    onClick={() => onCopy(item.phone)}
                  >
                    <Copy strokeWidth={1.7} className="size-[15px]" aria-hidden />
                  </Button>
                </div>
              </li>
            )
          }
          const disabled = mode === 'salvar' && item.saved
          return (
            <li key={item.phone} className="border-b border-line-soft last:border-b-0">
              {disabled ? (
                <div className="flex items-center justify-between gap-2 px-3 py-2">
                  <span className="mono-num text-ink-faint">{label}</span>
                  <span className="caption text-ink-faint">Salvo</span>
                </div>
              ) : (
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus"
                  onClick={() => onChoose(item.phone)}
                >
                  <span className="mono-num">{label}</span>
                  {item.saved && <span className="caption text-ink-soft">Salvo</span>}
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </PopoverContent>
  )
}

const footerButtonClass =
  'flex h-10 min-w-0 flex-1 items-center justify-center px-3 body-strong text-primary transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus'

function PrototypeCard({
  spec,
  canStart,
  interactive = true,
  onAction,
}: {
  spec: CardSpec
  canStart: boolean
  interactive?: boolean
  onAction?: (text: string) => void
}) {
  const [saved, setSaved] = useState(spec.phones.map((item) => item.saved))
  const [open, setOpen] = useState<OpenMode | null>(null)
  const phones = spec.phones.map((item, index) => ({ phone: item.phone, saved: saved[index] }))
  const multiple = phones.length > 1
  const allSaved = saved.every(Boolean)
  const canConversar = canStart
  const canSalvar = !allSaved
  const hasFooter = canConversar || canSalvar
  const label =
    phones.length > 0
      ? `Contato: ${spec.name}, ${phones.map((item) => formatPhone(item.phone)).join(', ')}`
      : `Contato: ${spec.name}`

  const report = (text: string) => onAction?.(text)

  const copyOne = (phone: string) => {
    void copyPhone(phone)
    setOpen(null)
    report(`Copiar número → ${formatPhone(phone)}`)
  }

  const doCopy = () => {
    if (!multiple) {
      copyOne(phones[0].phone)
      return
    }
    setOpen('copy')
  }

  const converse = (phone: string) => {
    const isSaved = phones.find((item) => item.phone === phone)?.saved ?? false
    setOpen(null)
    report(
      isSaved
        ? `Conversar → abriria o Novo chamado para ${formatPhone(phone)}`
        : `Conversar → abriria o cadastro de contato e depois o Novo chamado para ${formatPhone(phone)}`,
    )
  }

  const doConversar = () => {
    if (!multiple) {
      converse(phones[0].phone)
      return
    }
    setOpen('conversar')
  }

  const save = (index: number) => {
    setOpen(null)
    setSaved((prev) => prev.map((value, i) => (i === index ? true : value)))
    report(`Salvar contato → abriria o cadastro para ${formatPhone(phones[index].phone)}`)
  }

  const doSalvar = () => {
    if (!multiple) {
      save(0)
      return
    }
    setOpen('salvar')
  }

  const copyIconClass =
    '-my-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-(--radius-6) text-ink-soft transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus'

  const copyControl = multiple ? (
    <Popover open={open === 'copy'} onOpenChange={(next) => setOpen(next ? 'copy' : null)}>
      <PopoverTrigger
        render={<button type="button" aria-label="Copiar número" className={copyIconClass} />}
      >
        <Copy strokeWidth={1.7} className="size-[14px]" aria-hidden />
      </PopoverTrigger>
      <NumberList mode="copy" phones={phones} onCopy={copyOne} onChoose={converse} />
    </Popover>
  ) : (
    <button type="button" aria-label="Copiar número" className={copyIconClass} onClick={doCopy}>
      <Copy strokeWidth={1.7} className="size-[14px]" aria-hidden />
    </button>
  )

  const footerControl = (mode: 'conversar' | 'salvar', text: string) => {
    if (!interactive) {
      return (
        <span className={cn(footerButtonClass, 'pointer-events-none hover:bg-transparent')}>
          {text}
        </span>
      )
    }
    if (!multiple) {
      return (
        <button
          type="button"
          className={footerButtonClass}
          onClick={mode === 'conversar' ? doConversar : doSalvar}
        >
          {text}
        </button>
      )
    }
    return (
      <Popover open={open === mode} onOpenChange={(next) => setOpen(next ? mode : null)}>
        <PopoverTrigger render={<button type="button" className={footerButtonClass} />}>
          {text}
        </PopoverTrigger>
        <NumberList
          mode={mode}
          phones={phones}
          onCopy={copyOne}
          onChoose={(phone) => {
            if (mode === 'conversar') {
              converse(phone)
            } else {
              const index = phones.findIndex((item) => item.phone === phone)
              if (index >= 0) save(index)
            }
          }}
        />
      </Popover>
    )
  }

  return (
    <div
      role="group"
      aria-label={label}
      data-testid="contact-card"
      data-contact={spec.name}
      className="flex w-72 max-w-full flex-col overflow-hidden rounded-(--radius-12) border border-line bg-card text-foreground"
    >
      <div className="flex items-start gap-3 p-3">
        <CardAvatar spec={spec} />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex items-start gap-1">
            <p className="body-strong min-w-0 break-words">{spec.name}</p>
            <Tooltip>
              <TooltipTrigger delay={0} render={<span className="inline-flex shrink-0" />}>
                {copyControl}
              </TooltipTrigger>
              <TooltipContent side="top" sideOffset={4}>
                Copiar número
              </TooltipContent>
            </Tooltip>
          </div>
          {spec.organization && (
            <p className="caption break-words text-ink-soft">{spec.organization}</p>
          )}
          <div className="flex flex-col">
            {phones.map((item) => (
              <span key={item.phone} className="mono-num caption break-words text-ink-soft">
                {formatPhone(item.phone)}
              </span>
            ))}
          </div>
        </div>
      </div>
      {hasFooter && (
        <div className="flex items-stretch border-t border-line-soft">
          {canConversar && footerControl('conversar', 'Conversar')}
          {canConversar && canSalvar && <span aria-hidden className="w-px bg-line-soft" />}
          {canSalvar && footerControl('salvar', 'Salvar contato')}
        </div>
      )}
    </div>
  )
}

// --- balão ------------------------------------------------------------------

function Bubble({
  outbound,
  time,
  children,
}: {
  outbound: boolean
  time: string
  children: ReactNode
}) {
  return (
    <div
      className={cn(
        'flex max-w-[78%] flex-col',
        outbound ? 'items-end self-end' : 'items-start self-start',
      )}
    >
      <div
        data-slot="message-bubble"
        className={cn(
          'flex min-w-0 flex-col gap-1 rounded-(--radius-12) border p-2',
          outbound
            ? 'rounded-br-(--radius-6) border-primary bg-primary text-primary-foreground'
            : 'rounded-bl-(--radius-6) border-line bg-card',
        )}
      >
        {children}
        <div
          className={cn(
            'flex items-center justify-end mono-num caption',
            outbound ? 'text-primary-foreground' : 'text-ink-soft',
          )}
        >
          {time}
        </div>
      </div>
    </div>
  )
}

function ChatScene({ scene, onAction }: { scene: Scene; onAction: (text: string) => void }) {
  return (
    <section className="overflow-hidden rounded-(--radius-12) border border-line bg-card">
      <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-2.5">
        <span className="body-strong">Atendimento</span>
        <span className="caption text-ink-soft">WhatsApp · dados fictícios</span>
      </div>
      <div className="flex flex-col gap-4 bg-background px-3 py-4 md:px-5">
        <div className="flex flex-col items-start gap-1">
          <span className="caption text-ink-faint">Recebido</span>
          <Bubble outbound={false} time="14:02">
            <PrototypeCard
              spec={scene.received}
              canStart={scene.canStart}
              onAction={(text) => onAction(`Recebido · ${text}`)}
            />
          </Bubble>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className="caption text-ink-faint">Enviado</span>
          <Bubble outbound time="14:05">
            <PrototypeCard
              spec={scene.sent}
              canStart={scene.canStart}
              onAction={(text) => onAction(`Enviado · ${text}`)}
            />
          </Bubble>
        </div>
      </div>
    </section>
  )
}

function ContextsScene({ scene, onAction }: { scene: Scene; onAction: (text: string) => void }) {
  return (
    <div className="flex flex-col gap-4">
      <section className="overflow-hidden rounded-(--radius-12) border border-line bg-card">
        <div className="border-b border-line px-4 py-2.5">
          <span className="body-strong">Enviar contato · prévia</span>
        </div>
        <div className="flex flex-col gap-3 bg-card px-4 py-4">
          <p className="label text-ink-soft">Como o cliente recebe</p>
          <PrototypeCard
            spec={scene.sent}
            canStart
            interactive={false}
            onAction={(text) => onAction(`Prévia · ${text}`)}
          />
          <p className="caption text-ink-soft">
            Sem legenda, como o áudio. O cliente toca para conversar ou salvar.
          </p>
        </div>
      </section>
      <section className="overflow-hidden rounded-(--radius-12) border border-line bg-card">
        <div className="border-b border-line px-4 py-2.5">
          <span className="body-strong">Histórico de alterações</span>
        </div>
        <div className="flex flex-col gap-1 bg-card px-4 py-4">
          <p className="caption text-ink-soft">Conteúdo da mensagem</p>
          <PrototypeCard
            spec={scene.received}
            canStart
            interactive={false}
            onAction={(text) => onAction(`Histórico · ${text}`)}
          />
        </div>
      </section>
    </div>
  )
}

// --- página -----------------------------------------------------------------

function sceneFromUrl() {
  const requested = params.get('cena')
  return scenes.find((item) => item.id === requested) ?? scenes[0]
}

export default function Prototype861() {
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
      <main className="mx-auto flex w-full max-w-[760px] flex-col gap-4 px-4 py-6 pb-24">
        <header className="flex flex-col gap-1">
          <p className="overline text-ink-faint">Protótipo #861 · Cartão de contato</p>
          <h1 className="title-panel">{scene.label}</h1>
          <p className="body-sm text-ink-soft">{scene.desc}</p>
        </header>
        {scene.contexts ? (
          <ContextsScene key={scene.id} scene={scene} onAction={(text) => setAction(text)} />
        ) : (
          <ChatScene key={scene.id} scene={scene} onAction={(text) => setAction(text)} />
        )}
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
            Protótipo #861 · {currentIndex + 1}/{scenes.length} · {scene.label}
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
