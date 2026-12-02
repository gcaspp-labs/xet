// PROTÓTIPO #624 — descartável, não vai para a main.
// Plano: três versões do cartão de documento recebido no balão da conversa do chamado.
// Em todas, o cartão mostra o nome (truncado) e o tamanho; o PDF (tipo que o navegador
// mostra) tem "Visualizar" em outra aba e "Baixar" sem sair da conversa; o .docx tem só
// "Baixar". Telas: ?prototype=624&variante=A|B|C&tema=claro|escuro&captura=1
// Dados fictícios (o repositório é público).
import {
  Bell,
  BookUser,
  Boxes,
  Building2,
  ClipboardCheck,
  Download,
  Eye,
  FileText,
  Landmark,
  LayoutDashboard,
  Menu,
  MessagesSquare,
  Mic,
  Paperclip,
  QrCode,
  SendHorizontal,
  Smile,
  Tags,
} from 'lucide-react'
import { type CSSProperties, useEffect, useState } from 'react'
import symbol from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo.svg'
import symbolDark from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo-escuro.svg'
import { Topbar } from '@/components/Topbar'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { formatFileSize } from '@/lib/format'
import { cn } from '@/lib/utils'

// --- dados fictícios -------------------------------------------------------

type Documento = {
  id: string
  nome: string
  bytes: number
  // O navegador consegue mostrar o tipo (a lista do isPlayable no backend: PDF, imagem
  // que não seja SVG, vídeo e áudio).
  visualizavel: boolean
}

const documentos: Record<string, Documento> = {
  pdf: {
    id: 'doc-pdf',
    nome: 'contrato-de-prestacao-de-servicos-2026-assinado.pdf',
    bytes: 1258291,
    visualizavel: true,
  },
  docx: {
    id: 'doc-docx',
    nome: 'termo-de-referencia-017-2026.docx',
    bytes: 86016,
    visualizavel: false,
  },
  longo: {
    id: 'doc-longo',
    nome: 'relatorio-de-atendimentos-e-indicadores-do-primeiro-semestre-de-2026.pdf',
    bytes: 3565158,
    visualizavel: true,
  },
}

type Entrada = {
  id: string
  at: string
  direction: 'inbound' | 'outbound'
  body?: string
  doc?: Documento
  status?: string
}

const conversa: Entrada[] = [
  {
    id: 'msg-1',
    at: '09:40',
    direction: 'inbound',
    body: 'Bom dia! Segue o contrato e os documentos que você pediu.',
  },
  { id: 'msg-3', at: '09:41', direction: 'inbound', doc: documentos.pdf },
  { id: 'msg-4', at: '09:42', direction: 'inbound', doc: documentos.docx },
  { id: 'msg-5', at: '09:45', direction: 'inbound', doc: documentos.longo },
]

const minhas = [
  { id: 1, name: 'Maria Oliveira', protocol: '2026-000123', at: '09:46', active: true },
  { id: 2, name: 'José Ferreira', protocol: '2026-000124', at: '09:31', active: false },
  { id: 3, name: 'Ana Paula Souza', protocol: '2026-000125', at: '09:18', active: false },
]

// --- ações do documento ----------------------------------------------------

// Link estilizado como botão: o Visualizar abre em outra aba, o Baixar salva sem sair
// da conversa (o atributo download): os dois são âncoras de verdade, para funcionar
// por teclado, com o botão do meio e com o menu de contexto do navegador.
function AcaoDocumento({
  rotulo,
  nomeArquivo,
  Icone,
  baixar,
  className,
}: {
  rotulo: string
  nomeArquivo: string
  Icone: typeof Eye
  baixar?: boolean
  className?: string
}) {
  return (
    <a
      href="/prototype/documento-exemplo.pdf"
      {...(baixar ? { download: nomeArquivo } : { target: '_blank', rel: 'noopener' })}
      aria-label={`${rotulo} ${nomeArquivo}`}
      title={`${rotulo} ${nomeArquivo}`}
      className={cn(
        buttonVariants({ variant: 'ghost', size: 'sm' }),
        'text-ink-soft hover:text-foreground',
        className,
      )}
    >
      <Icone strokeWidth={1.7} aria-hidden />
      {rotulo}
    </a>
  )
}

// Botão de ícone 32×32 com o rótulo num balão no hover e no foco do teclado: some no
// toque, por isso o aria-label carrega o nome do arquivo.
function AcaoIcone({
  rotulo,
  nomeArquivo,
  Icone,
  baixar,
}: {
  rotulo: string
  nomeArquivo: string
  Icone: typeof Eye
  baixar?: boolean
}) {
  return (
    <span className="group/tip relative">
      <a
        href="/prototype/documento-exemplo.pdf"
        {...(baixar ? { download: nomeArquivo } : { target: '_blank', rel: 'noopener' })}
        aria-label={`${rotulo} ${nomeArquivo}`}
        className={buttonVariants({ variant: 'outline', size: 'icon' })}
      >
        <Icone strokeWidth={1.7} aria-hidden />
      </a>
      <span
        role="tooltip"
        className="pointer-events-none absolute -top-7 left-1/2 z-10 -translate-x-1/2 rounded-(--radius-6) border border-line bg-card px-2 py-1 text-[11px] leading-none font-medium whitespace-nowrap text-foreground opacity-0 shadow-sm transition-opacity group-hover/tip:opacity-100 group-focus-within/tip:opacity-100"
      >
        {rotulo}
      </span>
    </span>
  )
}

// O nome trunca com reticências, mas a extensão fica sempre à vista (o tipo do
// arquivo importa); o title mostra o nome inteiro e o tamanho não encolhe.
function NomeETamanho({ doc, className }: { doc: Documento; className?: string }) {
  const ponto = doc.nome.lastIndexOf('.')
  const base = ponto > 0 ? doc.nome.slice(0, ponto) : doc.nome
  const extensao = ponto > 0 ? doc.nome.slice(ponto) : ''
  return (
    <>
      <span className={cn('flex min-w-0 flex-1', className)} title={doc.nome}>
        <span className="min-w-0 truncate">{base}</span>
        <span className="shrink-0">{extensao}</span>
      </span>
      <span className="mono-num caption shrink-0 text-ink-faint">{formatFileSize(doc.bytes)}</span>
    </>
  )
}

// --- versão A: ícones dentro do cartão -------------------------------------

// O cartão fica um só, na largura do balão. À direita do nome, dois botões de ícone
// (olho e seta) com o rótulo em tooltip; no .docx sobra só o Baixar.
function DocumentoA({ doc }: { doc: Documento }) {
  return (
    <div
      data-slot="document-card"
      className="flex items-center gap-2 rounded-(--radius-7) border border-line-soft bg-card py-1 pr-1 pl-2.5"
    >
      <FileText strokeWidth={1.7} className="size-[15px] shrink-0" aria-hidden />
      <NomeETamanho doc={doc} />
      <span className="flex shrink-0 items-center">
        {doc.visualizavel && <AcaoIcone rotulo="Visualizar" nomeArquivo={doc.nome} Icone={Eye} />}
        <AcaoIcone rotulo="Baixar" nomeArquivo={doc.nome} Icone={Download} baixar />
      </span>
    </div>
  )
}

// --- versão B: cartão clicável + baixar à parte ----------------------------

// O corpo do cartão é um link só: clique no arquivo = Visualizar, em outra aba. O Baixar
// vira um botão de ícone quadrado, encostado à direita, fora do link. No .docx o corpo
// do cartão baixa (com a seta indicando), sem botão à parte.
function DocumentoB({ doc }: { doc: Documento }) {
  const rotuloCorpo = doc.visualizavel ? `Visualizar ${doc.nome}` : `Baixar ${doc.nome}`
  return (
    <div className="flex items-stretch gap-1">
      <a
        href="/prototype/documento-exemplo.pdf"
        {...(doc.visualizavel ? { target: '_blank', rel: 'noopener' } : { download: doc.nome })}
        aria-label={rotuloCorpo}
        title={rotuloCorpo}
        className="flex min-w-0 flex-1 items-center gap-2 rounded-(--radius-7) border border-line-soft bg-card px-2.5 py-2 text-foreground hover:border-primary"
      >
        <FileText strokeWidth={1.7} className="size-[15px] shrink-0" aria-hidden />
        <NomeETamanho doc={doc} />
        {!doc.visualizavel && (
          <Download strokeWidth={1.7} className="size-[15px] shrink-0 text-ink-soft" aria-hidden />
        )}
      </a>
      {doc.visualizavel && (
        <a
          href="/prototype/documento-exemplo.pdf"
          download={doc.nome}
          aria-label={`Baixar ${doc.nome}`}
          title={`Baixar ${doc.nome}`}
          className={cn(
            buttonVariants({ variant: 'outline', size: 'icon' }),
            'h-auto w-9 shrink-0 self-stretch',
          )}
        >
          <Download strokeWidth={1.7} aria-hidden />
        </a>
      )}
    </div>
  )
}

// --- versão C: barra de ações com rótulo embaixo ---------------------------

// O arquivo em cima e, abaixo de um fio, as ações com ícone e palavra. Com dois botões,
// cada um ocupa metade da largura, separados por um fio; com um só, ocupa tudo. O rótulo
// fica sempre à vista (sem depender de tooltip) e a área de toque é a metade do cartão.
function DocumentoC({ doc }: { doc: Documento }) {
  return (
    <div
      data-slot="document-card"
      className="flex flex-col overflow-hidden rounded-(--radius-7) border border-line-soft bg-card"
    >
      <div className="flex items-center gap-2 px-2.5 py-2">
        <FileText strokeWidth={1.7} className="size-[15px] shrink-0" aria-hidden />
        <NomeETamanho doc={doc} />
      </div>
      <div className="flex items-stretch border-t border-line-soft">
        {doc.visualizavel && (
          <AcaoDocumento
            rotulo="Visualizar"
            nomeArquivo={doc.nome}
            Icone={Eye}
            className="flex-1 rounded-none py-2 focus-visible:outline-offset-[-3px]"
          />
        )}
        <AcaoDocumento
          rotulo="Baixar"
          nomeArquivo={doc.nome}
          Icone={Download}
          baixar
          className={cn(
            'flex-1 rounded-none py-2 focus-visible:outline-offset-[-3px]',
            doc.visualizavel && 'border-l border-line-soft',
          )}
        />
      </div>
    </div>
  )
}

// --- balão e tela ----------------------------------------------------------

type Variante = 'A' | 'B' | 'C'
type Tema = 'claro' | 'escuro'

const variantes: { id: Variante; titulo: string }[] = [
  { id: 'A', titulo: 'A · ícones no cartão' },
  { id: 'B', titulo: 'B · cartão abre, baixar à parte' },
  { id: 'C', titulo: 'C · ações com rótulo embaixo' },
]

function Documento({ doc, variante }: { doc: Documento; variante: Variante }) {
  if (variante === 'A') return <DocumentoA doc={doc} />
  if (variante === 'B') return <DocumentoB doc={doc} />
  return <DocumentoC doc={doc} />
}

function Bubble({ entry, variante }: { entry: Entrada; variante: Variante }) {
  const outbound = entry.direction === 'outbound'
  const tom = outbound ? 'text-primary-foreground' : 'text-ink-soft'
  // O cartão do documento usa a largura da prévia do link (21,5 rem), como o balão de
  // áudio; o texto quebra nessa largura.
  const wide = !!entry.doc
  return (
    <li
      id={entry.id}
      aria-label={outbound ? 'Mensagem enviada' : 'Mensagem recebida'}
      className={cn(
        'flex max-w-[calc(var(--msg-max)*100%)] flex-col gap-1 [--msg-max:0.78]',
        // O cartão do documento é o conteúdo do balão: no celular ele precisa de mais
        // largura que um texto, senão o nome fica em dez letras.
        wide && '[--msg-max:0.92] md:[--msg-max:0.78]',
        outbound ? 'items-end self-end' : 'items-start self-start',
      )}
    >
      <div
        data-slot="message-bubble"
        className={cn(
          'flex min-w-0 flex-col gap-1 rounded-(--radius-12) border px-3 py-2',
          wide ? 'w-[21.5rem] max-w-full' : null,
          outbound
            ? 'rounded-br-(--radius-6) border-primary bg-primary text-primary-foreground'
            : 'rounded-bl-(--radius-6) border-line bg-card',
        )}
      >
        {entry.doc ? (
          <Documento doc={entry.doc} variante={variante} />
        ) : (
          <p className="break-words whitespace-pre-wrap">{entry.body}</p>
        )}
        <div className="flex flex-wrap items-center justify-end gap-2">
          <span className={cn('mono-num caption', tom)}>{entry.at}</span>
          {entry.status && <span className={cn('caption font-medium', tom)}>· {entry.status}</span>}
        </div>
      </div>
    </li>
  )
}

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
      <Button
        variant="ghost"
        size="icon"
        aria-label="Escolher emoji"
        className="hidden sm:inline-flex"
      >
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
      <Button size="icon" aria-label="Enviar mensagem" className="hidden sm:inline-flex">
        <SendHorizontal strokeWidth={1.7} aria-hidden />
      </Button>
    </div>
  )
}

function ListaMeusChamados() {
  return (
    <Card className="hidden min-h-0 flex-col lg:flex">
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

function Ficha() {
  const campo = (rotulo: string, valor: string) => (
    <div className="flex flex-col gap-0.5">
      <span className="label text-ink-soft">{rotulo}</span>
      <span className="break-words">{valor}</span>
    </div>
  )
  return (
    <Card role="region" aria-labelledby="atendimento-title" className="hidden min-h-0 lg:block">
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
            <Badge tone="success">Em atendimento</Badge>
          </div>
          {campo('Canal', 'WhatsApp')}
          {campo('Setor', 'Suporte Sistemas')}
          {campo('Contato', 'Maria Oliveira')}
          {campo('Telefone', '(19) 99999-0001')}
          {campo('Órgão', 'Prefeitura de Hortolândia — Hortolândia')}
          {campo('Responsável', 'Você')}
          {campo('Chegada', '02/12/2026 09:31')}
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

const params = new URLSearchParams(window.location.search)
const varianteParam = (params.get('variante') ?? 'A') as Variante
const temaParam = (params.get('tema') ?? 'claro') as Tema
const captura = params.get('captura') === '1'

export default function Prototype624() {
  const [variante, setVariante] = useState<Variante>(varianteParam)
  const [tema, setTema] = useState<Tema>(temaParam)

  useEffect(() => {
    document.documentElement.dataset.theme = tema === 'escuro' ? 'dark' : 'light'
  }, [tema])

  useEffect(() => {
    const url = new URL(window.location.href)
    url.searchParams.set('variante', variante)
    url.searchParams.set('tema', tema)
    window.history.replaceState(null, '', url)
  }, [variante, tema])

  // Setas trocam de versão, como no resto dos protótipos.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const alvo = event.target as HTMLElement
      if (alvo.closest('input, textarea, [contenteditable]')) return
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      event.preventDefault()
      const atual = variantes.findIndex((item) => item.id === variante)
      const passo = event.key === 'ArrowRight' ? 1 : -1
      setVariante(variantes[(atual + passo + variantes.length) % variantes.length].id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [variante])

  return (
    <Shell tema={tema}>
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
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] gap-4 px-4 py-4 lg:grid-cols-[260px_minmax(0,1fr)_320px] md:px-[30px] md:py-[30px]">
        <ListaMeusChamados />
        <Card role="region" aria-label="Conversa" className="flex min-h-0 flex-col">
          <div data-slot="message-list" className="flex-1 overflow-y-auto px-4 py-4">
            <ol className="flex flex-col gap-2">
              {conversa.map((entry) => (
                <Bubble key={entry.id} entry={entry} variante={variante} />
              ))}
            </ol>
          </div>
          <Composer />
        </Card>
        <Ficha />
      </div>

      {!captura && (
        <div className="fixed bottom-3 left-1/2 z-40 flex max-w-[calc(100vw-24px)] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-lg border border-line bg-card p-2 text-xs shadow-lg">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Versão anterior"
            onClick={() => {
              const atual = variantes.findIndex((item) => item.id === variante)
              setVariante(variantes[(atual - 1 + variantes.length) % variantes.length].id)
            }}
          >
            ←
          </Button>
          <span className="min-w-52 text-center font-medium">
            {variantes.find((item) => item.id === variante)?.titulo}
          </span>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Próxima versão"
            onClick={() => {
              const atual = variantes.findIndex((item) => item.id === variante)
              setVariante(variantes[(atual + 1) % variantes.length].id)
            }}
          >
            →
          </Button>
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
        </div>
      )}
    </Shell>
  )
}
