// PROTÓTIPO #421 — descartável, não vai para a main.
// Plano: três versões da situação do lançamento no 4R na ficha do atendimento encerrado
// (spec #410, histórias 5, 6 e 7), com Tentar de novo no erro. Só supervisor e
// administrador veem; o atendente não. Telas:
// /atendimentos/2026-000391?prototype=421&variante=A|B|C&situacao=lancado|a-lancar|erro|erro-usuario|sem-lancamento|cancelado&perfil=supervisor|administrador|atendente&pausa=0|1&tema=claro|escuro&captura=1
// Dados fictícios (o repositório é público).
import {
  Bell,
  BookUser,
  Building2,
  Boxes,
  Check,
  CircleAlert,
  CircleCheck,
  ClipboardCheck,
  Clock,
  Landmark,
  LayoutDashboard,
  Lock,
  Menu,
  MessagesSquare,
  PencilLine,
  Phone,
  QrCode,
  RotateCcw,
  Tags,
} from 'lucide-react'
import { type CSSProperties, type ReactNode, useEffect, useState } from 'react'
import symbol from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo.svg'
import symbolDark from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo-escuro.svg'
import { Topbar } from '@/components/Topbar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'

type Variante = 'A' | 'B' | 'C'
type Tema = 'claro' | 'escuro'
type Perfil = 'supervisor' | 'administrador' | 'atendente'
type Situacao = 'lancado' | 'a-lancar' | 'erro' | 'erro-usuario' | 'sem-lancamento' | 'cancelado'

// O bloco `legacyLaunch` que a API do detalhe passa a devolver (spec #410, #421).
type Lancamento = {
  status: 'a_lancar' | 'lancado' | 'erro'
  numero?: string
  em?: string
  motivo?: string
}

// --- dados fictícios -------------------------------------------------------

const protocolo = '2026-000391'

const lancamentos: Record<Situacao, Lancamento | null> = {
  lancado: { status: 'lancado', numero: '004821', em: '03/12/2026 14:12' },
  'a-lancar': { status: 'a_lancar' },
  erro: { status: 'erro', motivo: 'Órgão sem código do cliente no legado.' },
  'erro-usuario': {
    status: 'erro',
    motivo: 'Usuário não encontrado no legado: Ana Paula Souza.',
  },
  'sem-lancamento': null,
  cancelado: null,
}

const conversaEntrada = [
  {
    id: 'msg-1',
    de: 'Maria Oliveira',
    as: '10:22',
    texto: 'Bom dia! Não consigo emitir o boleto deste mês pelo portal.',
  },
  {
    id: 'msg-2',
    de: 'Ana Paula Souza',
    as: '10:24',
    texto: 'Bom dia, Maria! O que aparece na tela quando você tenta emitir?',
  },
  {
    id: 'msg-3',
    de: 'Maria Oliveira',
    as: '10:26',
    texto:
      'Aparece “Serviço indisponível”. Já tentei pelo celular e pelo computador da secretaria.',
  },
  {
    id: 'msg-4',
    de: 'Ana Paula Souza',
    as: '10:31',
    texto:
      'Obrigada. O portal voltou a responder agora há pouco; pode tentar de novo e me confirmar?',
  },
  {
    id: 'msg-5',
    de: 'Maria Oliveira',
    as: '10:58',
    texto: 'Deu certo! Emiti as guias. Obrigada pela ajuda.',
  },
]

const situacaoLabel: Record<Situacao, string> = {
  lancado: 'Lançado',
  'a-lancar': 'A lançar',
  erro: 'Erro no órgão',
  'erro-usuario': 'Erro no usuário',
  'sem-lancamento': 'Sem lançamento',
  cancelado: 'Cancelado',
}

const statusDoLancamento = {
  a_lancar: { rotulo: 'A lançar', tone: 'neutral' as const },
  lancado: { rotulo: 'Lançado', tone: 'success' as const },
  erro: { rotulo: 'Erro', tone: 'danger' as const },
}

// --- pedaços comuns --------------------------------------------------------

function PillLancamento({ lancamento }: { lancamento: Lancamento }) {
  const { rotulo, tone } = statusDoLancamento[lancamento.status]
  return <Badge tone={tone}>{rotulo}</Badge>
}

// O texto de cada estado, com as palavras da tela do lote (#420): Lançado, Erro, A lançar.
function detalheDoLancamento(lancamento: Lancamento): ReactNode {
  if (lancamento.status === 'lancado') {
    return (
      <>
        nº <span className="mono-num">{lancamento.numero}</span> em{' '}
        <span className="mono-num">{lancamento.em}</span>
      </>
    )
  }
  if (lancamento.status === 'erro') {
    return lancamento.motivo
  }
  return 'Aguardando o lançamento.'
}

function IconeLancamento({
  status,
  className,
}: {
  status: Lancamento['status']
  className?: string
}) {
  const Icone = status === 'lancado' ? CircleCheck : status === 'erro' ? CircleAlert : Clock
  return <Icone strokeWidth={1.7} className={cn('size-[15px] shrink-0', className)} aria-hidden />
}

// A mensagem do 409 quando a fila está pausada (#419), mostrada ao clicar em Tentar de novo.
const avisoPausado =
  'O lançamento está pausado por falhas seguidas. Retome em Configurações › Sistema legado.'

type PropsBloco = {
  lancamento: Lancamento
  aviso: string | null
  aoTentar: () => void
}

// --- versão A: linha no quadro de dados ------------------------------------

// A situação é mais um campo de Detalhes, logo depois de Encerrado em: pílula, número e data
// na mesma linha; no erro, o motivo embaixo e o Tentar de novo como ação discreta.
function LancamentoA({ lancamento, aviso, aoTentar }: PropsBloco) {
  return (
    <div id="lancamento-bloco" className="flex flex-col items-start gap-1.5">
      <span className="flex flex-wrap items-baseline gap-2">
        <PillLancamento lancamento={lancamento} />
        <span
          className={cn(
            'caption break-words',
            lancamento.status === 'erro' ? 'text-danger' : 'text-ink-soft',
          )}
        >
          {detalheDoLancamento(lancamento)}
        </span>
      </span>
      {lancamento.status === 'erro' && (
        <>
          <Button variant="outline" size="sm" onClick={aoTentar}>
            <RotateCcw strokeWidth={1.7} aria-hidden />
            Tentar de novo
          </Button>
          {aviso && (
            <p role="alert" className="caption text-danger">
              {aviso}
            </p>
          )}
        </>
      )}
    </div>
  )
}

// --- versão B: faixa no topo da aba Detalhes -------------------------------

// A situação vem antes dos dados: uma faixa no tom do estado (neutra, verde ou vermelha),
// com ícone, pílula e o detalhe. No erro, o Tentar de novo fica logo abaixo do motivo.
function LancamentoB({ lancamento, aviso, aoTentar }: PropsBloco) {
  const fundo =
    lancamento.status === 'erro'
      ? 'bg-danger-soft text-danger'
      : lancamento.status === 'lancado'
        ? 'bg-success-soft text-success'
        : 'bg-surface-2 text-foreground'
  return (
    <div
      id="lancamento-bloco"
      role="status"
      className={cn('flex flex-col gap-2 rounded-(--radius-9) px-3 py-2.5', fundo)}
    >
      <div className="flex items-start gap-2">
        <IconeLancamento status={lancamento.status} className="mt-0.5" />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="flex flex-wrap items-center gap-2 body-strong">
            Lançamento no 4R <PillLancamento lancamento={lancamento} />
          </p>
          <p className="caption break-words">{detalheDoLancamento(lancamento)}</p>
        </div>
      </div>
      {lancamento.status === 'erro' && (
        <div className="flex flex-col items-start gap-1.5 pl-[23px]">
          <Button variant="outline" size="sm" onClick={aoTentar}>
            <RotateCcw strokeWidth={1.7} aria-hidden />
            Tentar de novo
          </Button>
          {aviso && (
            <p role="alert" className="caption">
              {aviso}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

// --- versão C: seção própria no fim dos detalhes --------------------------

// Um bloco com título, separado dos campos do atendimento: a situação, o número, a data e o
// motivo em linhas rotuladas, e o Tentar de novo ocupando a largura toda no erro.
function LancamentoC({ lancamento, aviso, aoTentar }: PropsBloco) {
  const linha = (rotulo: string, valor: ReactNode) => (
    <div className="flex flex-col gap-0.5">
      <dt className="label text-ink-soft">{rotulo}</dt>
      <dd className="break-words">{valor}</dd>
    </div>
  )
  return (
    <section id="lancamento-bloco" aria-labelledby="lancamento-titulo" className="mt-1">
      <h3 id="lancamento-titulo" className="overline text-ink-soft no-underline!">
        Lançamento no 4R
      </h3>
      <dl className="mt-1 flex flex-col gap-2.5 rounded-(--radius-7) border border-line-soft bg-card px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <dt className="label text-ink-soft">Situação</dt>
          <dd>
            <PillLancamento lancamento={lancamento} />
          </dd>
        </div>
        {lancamento.status === 'lancado' && (
          <>
            {linha('Número', <span className="mono-num">{lancamento.numero}</span>)}
            {linha('Lançado em', <span className="mono-num">{lancamento.em}</span>)}
          </>
        )}
        {lancamento.status === 'erro' && (
          <>
            {linha('Motivo', <span className="text-danger">{lancamento.motivo}</span>)}
            <div className="flex flex-col gap-1.5">
              <Button variant="outline" size="sm" onClick={aoTentar}>
                <RotateCcw strokeWidth={1.7} aria-hidden />
                Tentar de novo
              </Button>
              {aviso && (
                <p role="alert" className="caption text-danger">
                  {aviso}
                </p>
              )}
            </div>
          </>
        )}
        {lancamento.status === 'a_lancar' && (
          <p className="caption text-ink-soft">Aguardando o lançamento.</p>
        )}
      </dl>
    </section>
  )
}

// --- ficha do atendimento --------------------------------------------------

function campo(rotulo: string, valor: ReactNode) {
  return (
    <div>
      <dt className="label text-ink-soft">{rotulo}</dt>
      <dd>{valor}</dd>
    </div>
  )
}

function Detalhes({
  variante,
  situacao,
  lancamento,
  aviso,
  aoTentar,
  perfil,
}: {
  variante: Variante
  situacao: Situacao
  lancamento: Lancamento | null
  aviso: string | null
  aoTentar: () => void
  perfil: Perfil
}) {
  const cancelado = situacao === 'cancelado'
  // Só supervisor e administrador recebem o bloco (e o atendente não vê nada).
  const podeVer = perfil !== 'atendente'
  const bloco = podeVer && lancamento ? { lancamento, aviso, aoTentar } : null
  return (
    <div className="flex flex-col gap-3">
      {variante === 'B' && bloco && <LancamentoB {...bloco} />}
      <dl className="flex flex-col gap-3">
        {campo('Protocolo', <span className="mono-num">{protocolo}</span>)}
        {campo('Situação', <Badge tone="success">{cancelado ? 'Cancelado' : 'Concluído'}</Badge>)}
        {campo('Canal', 'WhatsApp')}
        {campo('Setor', 'Suporte Sistemas')}
        {campo(
          'Contato',
          <span className="flex flex-wrap items-center gap-2">
            Maria Oliveira
            <span className="caption flex items-center gap-1 text-ink-soft">
              <Phone strokeWidth={1.7} className="size-3.5" aria-hidden />
              (19) 99999-0001
            </span>
          </span>,
        )}
        {campo('Órgão', 'Prefeitura de Hortolândia — Hortolândia')}
        {campo('Responsável', 'Ana Paula Souza')}
        {campo('Chegada', <span className="mono-num">03/12/2026 10:18</span>)}
        {campo('Assumido em', <span className="mono-num">03/12/2026 10:21</span>)}
        {campo(
          cancelado ? 'Cancelado em' : 'Encerrado em',
          <span className="mono-num">03/12/2026 11:02</span>,
        )}
        {variante === 'A' && bloco && (
          <div>
            <dt className="label text-ink-soft">Lançamento no 4R</dt>
            <dd>
              <LancamentoA {...bloco} />
            </dd>
          </div>
        )}
        {!cancelado && (
          <>
            {campo('Assunto', 'Erro ao emitir boleto no portal')}
            {campo(
              'Resolução',
              <span className="whitespace-pre-wrap break-words">
                Portal normalizado. Orientada a emitir as guias de novo; confirmado que deu certo.
              </span>,
            )}
            {campo(
              'Módulos',
              <span className="flex flex-wrap gap-1">
                <Badge variant="tag">Protocolo</Badge>
                <Badge variant="tag">Financeiro</Badge>
              </span>,
            )}
            {campo('Início', <span className="mono-num">03/12/2026 10:21</span>)}
            {campo('Fim', <span className="mono-num">03/12/2026 11:02</span>)}
          </>
        )}
        {variante === 'C' && bloco && <LancamentoC {...bloco} />}
      </dl>
    </div>
  )
}

function Historico() {
  const item = (titulo: string, detalhe: string) => (
    <li className="rounded-(--radius-7) border border-line-soft bg-card px-3 py-2">
      <p className="body-strong break-words">{titulo}</p>
      <p className="caption text-ink-soft">{detalhe}</p>
    </li>
  )
  return (
    <div className="flex flex-col gap-4">
      <section>
        <h3 className="overline text-ink-soft no-underline!">Do contato</h3>
        <ol className="mt-2 flex flex-col gap-2">
          {item('Erro no acesso ao portal', 'Protocolo 2026-000188 · 18/11/2026')}
          {item('Segunda via de boleto', 'Protocolo 2026-000094 · 05/10/2026')}
        </ol>
      </section>
      <section>
        <h3 className="overline text-ink-soft no-underline!">Do órgão</h3>
        <ol className="mt-2 flex flex-col gap-2">
          {item('Erro no acesso ao portal', 'Protocolo 2026-000177 · 12/11/2026')}
        </ol>
      </section>
    </div>
  )
}

function Ficha({
  variante,
  situacao,
  lancamento,
  perfil,
  aviso,
  aoTentar,
}: {
  variante: Variante
  situacao: Situacao
  lancamento: Lancamento | null
  perfil: Perfil
  aviso: string | null
  aoTentar: () => void
}) {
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
        <TabsContent value="details" className="min-h-0 overflow-y-auto">
          <Detalhes
            variante={variante}
            situacao={situacao}
            lancamento={lancamento}
            perfil={perfil}
            aviso={aviso}
            aoTentar={aoTentar}
          />
        </TabsContent>
        <TabsContent value="history" className="min-h-0 overflow-y-auto">
          <Historico />
        </TabsContent>
      </Tabs>
    </Card>
  )
}

// --- conversa só leitura ---------------------------------------------------

function Conversa({ cancelado }: { cancelado: boolean }) {
  return (
    <Card role="region" aria-label="Conversa" className="flex min-h-0 flex-col">
      <div data-slot="message-list" className="flex-1 overflow-y-auto px-4 py-4">
        <ol className="flex flex-col gap-2">
          {conversaEntrada.map((entrada) => {
            const minha = entrada.de !== 'Maria Oliveira'
            return (
              <li
                key={entrada.id}
                id={entrada.id}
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
          <li className="flex items-center gap-2 self-center py-1">
            <Check strokeWidth={1.7} className="size-3.5 text-ink-faint" aria-hidden />
            <span className="caption text-ink-faint">
              {cancelado
                ? 'Ana Paula Souza cancelou o chamado · 03/12/2026 11:02'
                : 'Ana Paula Souza encerrou o chamado · 03/12/2026 11:02'}
            </span>
          </li>
        </ol>
      </div>
      <div
        role="status"
        aria-label="Só leitura"
        className="caption flex items-center gap-2 border-t border-line-soft bg-muted px-4 py-3 text-ink-soft"
      >
        <Lock strokeWidth={1.7} className="size-[15px] shrink-0" aria-hidden />
        <span>
          <span className="font-medium text-foreground">Só leitura.</span>{' '}
          {cancelado ? 'Cancelado' : 'Encerrado'} em{' '}
          <span className="mono-num">03/12/2026 11:02</span> por Ana Paula Souza.
        </span>
      </div>
    </Card>
  )
}

// --- casca do app ----------------------------------------------------------

function Sidebar({ tema, perfil }: { tema: Tema; perfil: Perfil }) {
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
  const nomes: Record<Perfil, [string, string]> = {
    supervisor: ['Thiago Calazans', 'Supervisor'],
    administrador: ['Thiago Calazans', 'Administrador'],
    atendente: ['Ana Paula Souza', 'Atendente'],
  }
  return (
    <aside className="hidden w-(--sidebar-width) shrink-0 flex-col gap-1 border-r border-line bg-sidebar px-2 py-3 md:flex">
      {item('Dashboard', LayoutDashboard)}
      <p className="overline px-2 pt-3 pb-1 text-ink-faint no-underline!">Helpdesk</p>
      {item('Atendimentos', ClipboardCheck, true)}
      {item('Chamados', MessagesSquare)}
      {item('Contatos', BookUser)}
      {item('Conexão', QrCode)}
      <p className="overline px-2 pt-5 pb-1 text-ink-faint no-underline!">Cadastro</p>
      {item('Órgãos', Landmark)}
      {item('Módulos', Boxes)}
      {item('Assuntos', Tags)}
      {item('Setores', Building2)}
      <div className="mt-auto flex items-center gap-2 border-t border-line-soft px-2 pt-3">
        <img src={tema === 'escuro' ? symbolDark : symbol} alt="" className="size-7 shrink-0" />
        <div className="min-w-0">
          <p className="body-strong truncate">{nomes[perfil][0]}</p>
          <p className="caption truncate text-ink-soft">{nomes[perfil][1]}</p>
        </div>
      </div>
    </aside>
  )
}

function Shell({ tema, perfil, children }: { tema: Tema; perfil: Perfil; children: ReactNode }) {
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
        <Sidebar tema={tema} perfil={perfil} />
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

// --- página ----------------------------------------------------------------

const variantes: { id: Variante; titulo: string }[] = [
  { id: 'A', titulo: 'A · linha nos detalhes' },
  { id: 'B', titulo: 'B · faixa no topo' },
  { id: 'C', titulo: 'C · seção no fim' },
]

const params = new URLSearchParams(window.location.search)
const varianteInicial = (params.get('variante') ?? 'B') as Variante
const situacaoInicial = (params.get('situacao') ?? 'erro') as Situacao
const perfilInicial = (params.get('perfil') ?? 'supervisor') as Perfil
const temaInicial = (params.get('tema') ?? 'claro') as Tema
const pausaInicial = params.get('pausa') === '1'
const captura = params.get('captura') === '1'

export default function Prototype421() {
  const [variante, setVariante] = useState<Variante>(varianteInicial)
  const [situacao, setSituacao] = useState<Situacao>(situacaoInicial)
  const [perfil, setPerfil] = useState<Perfil>(perfilInicial)
  const [tema, setTema] = useState<Tema>(temaInicial)
  const [pausado, setPausado] = useState(pausaInicial)
  const [lancamento, setLancamento] = useState<Lancamento | null>(lancamentos[situacaoInicial])
  const [aviso, setAviso] = useState<string | null>(null)

  useEffect(() => {
    document.documentElement.dataset.theme = tema === 'escuro' ? 'dark' : 'light'
  }, [tema])

  // Mantém a tela na mesma versão depois de recarregar e permite compartilhar o link.
  useEffect(() => {
    const url = new URL(window.location.href)
    url.searchParams.set('variante', variante)
    url.searchParams.set('situacao', situacao)
    url.searchParams.set('perfil', perfil)
    url.searchParams.set('tema', tema)
    url.searchParams.set('pausa', pausado ? '1' : '0')
    window.history.replaceState(null, '', url)
  }, [variante, situacao, perfil, tema, pausado])

  // Setas trocam de versão, como no resto dos protótipos (fora dos campos).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const alvo = event.target as HTMLElement
      if (alvo.closest('input, textarea, select, [contenteditable]')) return
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      event.preventDefault()
      const atual = variantes.findIndex((item) => item.id === variante)
      const passo = event.key === 'ArrowRight' ? 1 : -1
      setVariante(variantes[(atual + passo + variantes.length) % variantes.length].id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [variante])

  function trocarSituacao(nova: Situacao) {
    setSituacao(nova)
    setLancamento(lancamentos[nova])
    setAviso(null)
  }

  // Tentar de novo (#419): com a fila pausada, o 409 vira o aviso; sem pausa, o item volta a
  // A lançar na hora, sem recarregar a tela.
  function tentarDeNovo() {
    if (pausado) {
      setAviso(avisoPausado)
      return
    }
    setAviso(null)
    setLancamento({ status: 'a_lancar' })
  }

  const cancelado = situacao === 'cancelado'
  return (
    <Shell tema={tema} perfil={perfil}>
      <Topbar
        back={{ to: '/atendimentos', label: 'Voltar à lista' }}
        breadcrumb={`Suporte Sistemas · ${protocolo}`}
        title="Maria Oliveira"
        subtitle={<p className="caption text-ink-soft">Prefeitura de Hortolândia — Hortolândia</p>}
        action={
          perfil !== 'atendente' && (
            <Button variant="outline">
              <PencilLine strokeWidth={1.7} aria-hidden />
              Corrigir
            </Button>
          )
        }
      />
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,3fr)_minmax(0,2fr)] gap-4 px-4 py-4 md:px-[30px] md:py-[30px] lg:grid-cols-[minmax(0,1fr)_380px] lg:grid-rows-[minmax(0,1fr)]">
        <Conversa cancelado={cancelado} />
        <Ficha
          variante={variante}
          situacao={situacao}
          lancamento={lancamento}
          perfil={perfil}
          aviso={aviso}
          aoTentar={tentarDeNovo}
        />
      </div>

      {!captura && (
        <div className="fixed bottom-3 left-1/2 z-50 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-lg border border-line bg-card p-2 text-xs shadow-lg">
          <strong>Protótipo #421</strong>
          <label className="flex items-center gap-1">
            Versão
            <select
              aria-label="Versão"
              className="rounded-(--radius-7) border border-line bg-card px-1.5 py-1"
              value={variante}
              onChange={(event) => setVariante(event.target.value as Variante)}
            >
              {variantes.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.titulo}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1">
            Situação
            <select
              aria-label="Situação do lançamento"
              className="rounded-(--radius-7) border border-line bg-card px-1.5 py-1"
              value={situacao}
              onChange={(event) => trocarSituacao(event.target.value as Situacao)}
            >
              {(Object.keys(situacaoLabel) as Situacao[]).map((chave) => (
                <option key={chave} value={chave}>
                  {situacaoLabel[chave]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1">
            Perfil
            <select
              aria-label="Perfil"
              className="rounded-(--radius-7) border border-line bg-card px-1.5 py-1"
              value={perfil}
              onChange={(event) => setPerfil(event.target.value as Perfil)}
            >
              <option value="supervisor">Supervisor</option>
              <option value="administrador">Administrador</option>
              <option value="atendente">Atendente (não vê)</option>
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
          <label className="flex items-center gap-1">
            <input
              type="checkbox"
              checked={pausado}
              onChange={(event) => {
                setPausado(event.target.checked)
                setAviso(null)
              }}
            />
            Fila pausada
          </label>
          <span className="basis-full text-center text-ink-faint">
            No erro, “Tentar de novo” volta o chamado para A lançar. Com a fila pausada, mostra o
            aviso do lote.
          </span>
        </div>
      )}
    </Shell>
  )
}
