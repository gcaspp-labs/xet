// PROTÓTIPO #755 — descartável, não vai para a main.
// O balão da mensagem enviada no chat de Chamados (MessageBubble `modern`) em três estados
// (Enviando, Enviada e Falhou), sempre no mesmo formato, com o apelido em negrito no conteúdo.
// Cada variante (A, B, C) é uma possibilidade de "fosco" para o envio e de cor para a falha.
// A falha tem duas posições de Reenviar: A (linha a mais, como hoje) e B (ícone no canto).
//   ?prototype=755&variant=A|B|C&reenviar=A|B&tema=claro|escuro&captura=1
// Dados fictícios (o repositório é público).
import {
  Bell,
  BookUser,
  Boxes,
  Building2,
  ClipboardCheck,
  FileText,
  Landmark,
  LayoutDashboard,
  Menu,
  MessagesSquare,
  Play,
  QrCode,
  RotateCw,
  Tags,
} from 'lucide-react'
import { type CSSProperties, type ReactNode, useEffect } from 'react'
import symbol from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo.svg'
import symbolDark from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo-escuro.svg'
import { Topbar } from '@/components/Topbar'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

// --- parâmetros -------------------------------------------------------------

type Variante = 'A' | 'B' | 'C'
type Reenviar = 'A' | 'B'
type Tema = 'claro' | 'escuro'
type Estado = 'enviando' | 'enviada' | 'falhou'
type Tipo = 'texto' | 'imagem' | 'documento' | 'audio'

const params = new URLSearchParams(window.location.search)
const varianteInicial = (params.get('variant') ?? 'A') as Variante
const reenviarInicial = (params.get('reenviar') ?? 'A') as Reenviar
const temaInicial = (params.get('tema') ?? 'claro') as Tema
const captura = params.get('captura') === '1'
const dica = params.get('dica') === '1'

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

const variantes: Record<Variante, { nome: string; ideia: string }> = {
  A: {
    nome: 'A · Tinta suave',
    ideia:
      'Enviando: fundo azul-claro com borda azul. Falhou: fundo vermelho-claro com borda vermelha. O texto fica escuro e legível.',
  },
  B: {
    nome: 'B · Translúcido',
    ideia:
      'Enviando: a mesma tinta do balão enviado, bem mais clara. Falhou: a tinta vermelha bem clara. Fica entre o fosco cheio e o balão normal.',
  },
  C: {
    nome: 'C · Contorno',
    ideia:
      'Enviando: sem preenchimento, fundo do cartão só com a borda azul. Falhou: fundo do cartão com a borda vermelha. O balão fica "vazio" até a confirmação.',
  },
}

const atendente = 'Ana Paula Souza'
const apelido = 'Ana'
const contato = 'Maria Oliveira'
const telefone = '(19) 99999-0001'
const setor = 'Suporte Sistemas'
const protocolo = '2026-000512'
const motivo = 'Sem conexão com o servidor.'

// --- dados fictícios --------------------------------------------------------

const comprovante = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="480" height="280" viewBox="0 0 480 280">
  <rect width="480" height="280" fill="#f2f6f3"/>
  <rect x="70" y="18" width="340" height="244" rx="10" fill="#ffffff" stroke="#cfdcd3"/>
  <circle cx="240" cy="62" r="25" fill="#dff1e5"/>
  <path d="M228 62 l8 8 l16 -17" fill="none" stroke="#2c8a4e" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  <text x="240" y="106" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" font-weight="bold" fill="#1d2733">Protocolo registrado</text>
  <text x="240" y="128" text-anchor="middle" font-family="Arial, sans-serif" font-size="11" fill="#5b6b7b">Chamado 2026-000512 · Suporte Sistemas</text>
  <rect x="100" y="150" width="280" height="1" fill="#e1e8e3"/>
  <text x="100" y="174" font-family="Arial, sans-serif" font-size="10" fill="#5b6b7b">CONTATO</text>
  <text x="100" y="191" font-family="Arial, sans-serif" font-size="12" fill="#1d2733">Maria Oliveira</text>
  <text x="100" y="218" font-family="Arial, sans-serif" font-size="10" fill="#5b6b7b">PRAZO</text>
  <text x="100" y="235" font-family="Arial, sans-serif" font-size="12" fill="#1d2733">até 3 dias úteis</text>
</svg>`)}`

// --- a bolha ----------------------------------------------------------------

const horaPorEstado: Record<Estado, string> = {
  enviando: '19:44',
  enviada: '19:45',
  falhou: '19:46',
}

function tomDaBolha(variante: Variante, estado: Estado) {
  if (estado === 'enviada') {
    return 'border-primary bg-primary text-primary-foreground'
  }
  if (estado === 'falhou') {
    return variante === 'A'
      ? 'border-danger bg-danger-soft text-ink'
      : variante === 'B'
        ? 'border-danger bg-danger/15 text-ink'
        : 'border-danger bg-card text-ink'
  }
  return variante === 'A'
    ? 'border-primary bg-accent-soft text-ink'
    : variante === 'B'
      ? 'border-primary bg-primary/20 text-ink'
      : 'border-primary bg-card text-ink'
}

function corDoRodape(variante: Variante, estado: Estado) {
  if (estado === 'enviada') return 'text-primary-foreground'
  // Na B o fundo translúcido não dá 4,5:1 para o ink-soft; o texto vai no ink.
  return variante === 'B' ? 'text-ink' : 'text-ink-soft'
}

function Bolha({
  tipo,
  estado,
  variante,
  reenviar,
}: {
  tipo: Tipo
  estado: Estado
  variante: Variante
  reenviar: Reenviar
}) {
  const enviada = estado === 'enviada'
  const radio = cn('mono-num caption', corDoRodape(variante, estado))
  const legenda = cn('break-words whitespace-pre-wrap', enviada ? null : 'text-ink')
  const legendaApelido = (
    <>
      <strong>{apelido}:</strong>
    </>
  )

  return (
    <div className="w-[21.5rem]">
      <div
        data-slot="message-bubble"
        className={cn(
          'relative flex w-full min-w-0 flex-col gap-1 rounded-(--radius-12) rounded-br-(--radius-6) border px-3 py-2',
          tomDaBolha(variante, estado),
        )}
      >
        {/* Áudio enviado mantém a linha com o nome, decisão da #725 (o áudio não leva apelido). */}
        {tipo === 'audio' && (
          <p
            className={cn(
              'caption font-medium',
              enviada ? 'text-primary-foreground' : 'text-ink-soft',
            )}
          >
            {atendente}
          </p>
        )}

        {tipo === 'imagem' && (
          <img
            src={comprovante}
            alt="Comprovante de abertura do protocolo"
            className="aspect-[16/9] w-full rounded-(--radius-8) border border-line-soft bg-card object-cover"
          />
        )}

        {tipo === 'documento' && (
          <div
            className={cn(
              'flex flex-col overflow-hidden rounded-(--radius-7) border border-line-soft text-foreground',
              variante === 'C' && !enviada ? 'bg-muted' : 'bg-card',
            )}
          >
            <div className="flex items-center gap-2 px-2.5 py-2">
              <FileText strokeWidth={1.7} className="size-[15px] shrink-0" aria-hidden />
              <span className="min-w-0 flex-1 truncate">boleto-iptu-2026.pdf</span>
              <span className="mono-num caption shrink-0 text-ink-faint">184 KB</span>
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

        {tipo === 'audio' && (
          <div
            className={cn(
              'flex items-center gap-2 rounded-(--radius-7) px-2 py-1.5',
              enviada ? 'bg-primary-foreground/10' : 'border border-line-soft bg-card',
            )}
          >
            <span
              className={cn(
                'flex size-8 shrink-0 items-center justify-center rounded-full',
                enviada
                  ? 'bg-primary-foreground text-primary'
                  : 'bg-accent-soft text-accent-strong',
              )}
            >
              <Play strokeWidth={1.7} className="size-4" aria-hidden />
            </span>
            <span className="flex h-6 flex-1 items-center gap-[3px]" aria-hidden>
              {[6, 10, 8, 14, 9, 12, 7, 15, 10, 6, 12, 8, 14, 9, 5, 11, 7, 13, 8, 6, 10, 7, 12].map(
                (altura, indice) => (
                  <span
                    key={indice}
                    className={cn(
                      'w-[3px] rounded-full',
                      enviada ? 'bg-primary-foreground/70' : 'bg-ink-faint',
                    )}
                    style={{ height: `${altura}px` }}
                  />
                ),
              )}
            </span>
            <span className={cn('mono-num caption shrink-0', enviada ? null : 'text-ink')}>
              0:18
            </span>
          </div>
        )}

        {tipo === 'texto' && (
          <p className={legenda}>
            {legendaApelido}
            {'\n'}
            Consegui falar com o Financeiro; o portal volta em alguns minutos.
          </p>
        )}

        {(tipo === 'imagem' || tipo === 'documento') && (
          <p className={legenda}>
            {legendaApelido}
            {'\n'}
            {tipo === 'imagem' ? 'Segue o comprovante do protocolo.' : 'Segue o boleto atualizado.'}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2">
          <span className={radio}>{horaPorEstado[estado]}</span>
          {estado === 'enviando' && (
            <span className={cn('caption font-medium', corDoRodape(variante, estado))}>
              · Enviando
            </span>
          )}
          {estado === 'enviada' && (
            <span className="caption font-medium text-primary-foreground">· Entregue</span>
          )}
          {estado === 'falhou' && (
            <>
              <span
                className={cn('caption font-medium', variante === 'B' ? 'text-ink' : 'text-danger')}
              >
                · Falhou
              </span>
              {reenviar === 'B' && (
                <span className="group/retry relative inline-flex">
                  <button
                    type="button"
                    aria-label={`Reenviar mensagem. ${motivo}`}
                    className="-my-2 inline-flex size-8 cursor-pointer items-center justify-center rounded-(--radius-7) text-danger hover:bg-danger/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                  >
                    <RotateCw strokeWidth={1.7} className="size-[15px]" aria-hidden />
                  </button>
                  <span
                    role="tooltip"
                    className={cn(
                      'pointer-events-none absolute right-0 bottom-full z-30 mb-1 w-max max-w-64 rounded-(--radius-7) bg-foreground px-3 py-1.5 text-xs text-background',
                      dica && tipo === 'texto'
                        ? 'block'
                        : 'hidden group-hover/retry:block group-focus-within/retry:block',
                    )}
                  >
                    {motivo} Toque para reenviar.
                  </span>
                </span>
              )}
            </>
          )}
        </div>

        {estado === 'falhou' && reenviar === 'A' && (
          <div className="flex flex-wrap items-center justify-end gap-2">
            <span className={cn('caption', variante === 'B' ? 'text-ink' : 'text-danger')}>
              {motivo}
            </span>
            <Button size="sm" variant="outline">
              <RotateCw strokeWidth={1.7} aria-hidden />
              Reenviar
            </Button>
          </div>
        )}
      </div>
    </div>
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

// --- a tela ----------------------------------------------------------------

const estados: { estado: Estado; titulo: string; descricao: string }[] = [
  {
    estado: 'enviando',
    titulo: 'Enviando',
    descricao: 'Fundo e borda esmaecidos, mesmo formato e mesmo tamanho da enviada.',
  },
  {
    estado: 'enviada',
    titulo: 'Enviada · Entregue · Lida',
    descricao: 'A coloração normal de hoje.',
  },
  {
    estado: 'falhou',
    titulo: 'Falhou',
    descricao: 'Outra coloração, mantendo o texto "Falhou".',
  },
]

const tipos: { tipo: Tipo; rotulo: string }[] = [
  { tipo: 'texto', rotulo: 'Texto' },
  { tipo: 'imagem', rotulo: 'Imagem com legenda' },
  { tipo: 'documento', rotulo: 'Documento' },
  { tipo: 'audio', rotulo: 'Áudio' },
]

export default function Prototype755() {
  const tema = temaInicial
  const variante = varianteInicial
  const reenviar = reenviarInicial

  useEffect(() => {
    function aoTeclar(evento: KeyboardEvent) {
      const alvo = evento.target as HTMLElement | null
      if (
        alvo &&
        (alvo.tagName === 'INPUT' || alvo.tagName === 'TEXTAREA' || alvo.isContentEditable)
      ) {
        return
      }
      if (evento.key !== 'ArrowLeft' && evento.key !== 'ArrowRight') return
      const ordem: Variante[] = ['A', 'B', 'C']
      const atual = ordem.indexOf(variante)
      const proxima =
        ordem[(atual + (evento.key === 'ArrowRight' ? 1 : ordem.length - 1)) % ordem.length]
      trocarParam({ variant: proxima })
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [variante])

  return (
    <Shell tema={tema} usuario={atendente}>
      <Topbar
        wrapTitle
        breadcrumb={`Chamados · ${setor} · ${protocolo}`}
        title={contato}
        subtitle={<p className="caption text-ink-soft">{telefone}</p>}
      />
      <div className="flex min-h-0 w-full flex-1 flex-col px-4 py-3 md:px-[30px] md:py-[20px]">
        <Card role="region" aria-label="Estados do balão enviado" className="min-h-0">
          <CardHeader className="flex flex-row flex-wrap items-baseline justify-between gap-2">
            <CardTitle>Estados do balão enviado — {variantes[variante].nome}</CardTitle>
            <p className="caption text-ink-soft">
              Claro e escuro · o balão já sai com o apelido em negrito e não muda de tamanho ao ser
              confirmado
            </p>
          </CardHeader>
          <div className="min-h-0 overflow-y-auto px-5 py-3">
            <p className="caption flex items-start gap-2 rounded-(--radius-7) border border-dashed border-line bg-muted px-3 py-2 text-ink-soft">
              <RotateCw strokeWidth={1.7} className="mt-0.5 size-[15px] shrink-0" aria-hidden />
              <span>
                {variantes[variante].ideia}{' '}
                {reenviar === 'A'
                  ? 'Na falha, o balão cresce uma linha com o motivo e o botão Reenviar.'
                  : 'Na falha, o Reenviar é um ícone no canto do rodapé: o balão não cresce e o motivo aparece ao passar o mouse ou tocar.'}
              </span>
            </p>

            <div className="mt-4 grid grid-cols-3 gap-4">
              {estados.map((item) => (
                <div key={item.estado} className="flex flex-col gap-0.5">
                  <p className="overline text-ink-faint">{item.titulo}</p>
                  <p className="caption text-ink-soft">{item.descricao}</p>
                </div>
              ))}
            </div>

            <div className="mt-3 flex flex-col gap-3">
              {tipos.map((item) => (
                <section key={item.tipo} aria-label={item.rotulo}>
                  <p className="overline mb-2 text-ink-faint">{item.rotulo}</p>
                  <div className="grid grid-cols-3 gap-4">
                    {estados.map((estado) => (
                      <Bolha
                        key={estado.estado}
                        tipo={item.tipo}
                        estado={estado.estado}
                        variante={variante}
                        reenviar={reenviar}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>

            {reenviar === 'B' && (
              <p className="caption mt-3 text-ink-soft">
                No ícone do canto da falha, ao passar o mouse ou tocar:{' '}
                <span className="text-ink">“{motivo} Toque para reenviar.”</span>
              </p>
            )}
          </div>
        </Card>
      </div>

      {captura ? null : (
        <div className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 flex-wrap items-center justify-center gap-1 rounded-(--radius-12) border border-line bg-card px-2 py-1.5 shadow-(--shadow)">
          <span className="body-strong px-2">Protótipo #755 · balão em envio</span>
          <span className="mx-1 h-5 border-l border-line" />
          {(['A', 'B', 'C'] as const).map((valor) => (
            <Button
              key={valor}
              size="sm"
              variant={valor === variante ? 'default' : 'outline'}
              onClick={() => trocarParam({ variant: valor })}
            >
              {variantes[valor].nome}
            </Button>
          ))}
          <span className="mx-1 h-5 border-l border-line" />
          <span className="caption px-1 text-ink-soft">Reenviar</span>
          {(
            [
              ['A', 'A · linha com motivo'],
              ['B', 'B · ícone no canto'],
            ] as const
          ).map(([valor, texto]) => (
            <Button
              key={valor}
              size="sm"
              variant={valor === reenviar ? 'default' : 'outline'}
              onClick={() => trocarParam({ reenviar: valor, dica: '' })}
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
