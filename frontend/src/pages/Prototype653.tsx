// PROTÓTIPO #653 (adaptado à spec #681) — descartável, não vai para a main.
// Mesclar um chamado novo direto em um atendimento já encerrado, no modelo de hoje:
// um atendimento tem UMA resolução e NO MÁXIMO UM lançamento no 4R (a spec #667 está fora).
//   Tela 1: o × da fila abre a janela do último encerrado, com o chip da situação do lançamento.
//   Tela 2: depois de assumir, o responsável escolhe entre os encerrados (chip em cada um) e
//           responde se quer editar a resolução do destino; a edição é um campo só.
//   Resultado: a conversa incorporada, o destino encerrado e nada enviado ao 4R.
// Telas: /chamados?prototype=653&tela=fila|destino|resolucao|resultado
//   &estado=ok|sem-destino|enviando|outro-encerrado|cancelar
//   &alvo=<protocolo>&lanc=a_lancar|lancado|erro|enviando|sem_lancamento
//   &tema=claro|escuro&captura=1
// Dados fictícios (o repositório é público).
import {
  Ban,
  Bell,
  BookUser,
  Boxes,
  Building2,
  Check,
  CircleAlert,
  CircleCheck,
  CircleSlash,
  Clock,
  ClipboardCheck,
  Info,
  Landmark,
  LayoutDashboard,
  Lock,
  Menu,
  MessagesSquare,
  QrCode,
  SendHorizontal,
  Tags,
  UserCheck,
  X,
} from 'lucide-react'
import { type CSSProperties, type ReactNode, useEffect, useState } from 'react'
import symbol from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo.svg'
import symbolDark from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo-escuro.svg'
import { Topbar } from '@/components/Topbar'
import { Alert, AlertDescription } from '@/components/ui/alert'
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
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

type Tela = 'fila' | 'destino' | 'resolucao' | 'resultado'
type EstadoJanela = 'ok' | 'sem-destino' | 'enviando' | 'outro-encerrado' | 'cancelar'
type Tema = 'claro' | 'escuro'
type SituacaoLanc = 'lancado' | 'a_lancar' | 'erro' | 'enviando' | 'sem_lancamento'

// --- dados fictícios -------------------------------------------------------

const contato = 'Maria Oliveira'
const telefone = '(19) 99999-0001'
const organizacao = 'Prefeitura de Hortolândia — Hortolândia'
const setor = 'Suporte Sistemas'
const atendente = 'Ana Paula Souza'
const protocoloNovo = '2026-000402'

type Lancamento = {
  situacao: SituacaoLanc
  numero?: string
  em?: string
  motivo?: string
}

type Encerrado = {
  protocolo: string
  encerradoEm: string
  assunto: string
  modulo: string
  responsavel: string
  resolucao: string
  lancamento: Lancamento
  origem: 'WhatsApp'
}

const encerrados: Encerrado[] = [
  {
    protocolo: '2026-000387',
    encerradoEm: '05/12/2026 18:12',
    assunto: 'Erro ao emitir boleto no portal',
    modulo: 'Protocolo',
    responsavel: 'Ana Paula Souza',
    resolucao: 'Portal normalizado. Orientada a emitir as guias de novo; confirmado que deu certo.',
    lancamento: { situacao: 'a_lancar' },
    origem: 'WhatsApp',
  },
  {
    protocolo: '2026-000362',
    encerradoEm: '02/12/2026 09:40',
    assunto: 'Segunda via de boleto não gerada',
    modulo: 'Financeiro',
    responsavel: 'Carlos Menezes',
    resolucao: 'Guia reemitida e enviada por e-mail ao contato.',
    lancamento: { situacao: 'lancado', numero: '004821', em: '05/12/2026 18:06' },
    origem: 'WhatsApp',
  },
  {
    protocolo: '2026-000351',
    encerradoEm: '28/11/2026 16:05',
    assunto: 'Isenção de IPTU não aplicada',
    modulo: 'Tributos',
    responsavel: 'Ana Paula Souza',
    resolucao: 'Cadastro do imóvel ajustado; isenção passa a valer no próximo exercício.',
    lancamento: {
      situacao: 'erro',
      motivo: 'Módulo não configurado: Tributos sem Sistema no legado.',
    },
    origem: 'WhatsApp',
  },
  {
    protocolo: '2026-000344',
    encerradoEm: '20/11/2026 11:20',
    assunto: 'Acesso ao portal bloqueado',
    modulo: 'Usuários',
    responsavel: 'Carlos Menezes',
    resolucao: 'Senha redefinida com o contato; acesso confirmado.',
    lancamento: { situacao: 'sem_lancamento' },
    origem: 'WhatsApp',
  },
]

const destino = encerrados[0]

// Exemplos da situação do lançamento do destino, para ver cada aviso da edição.
const situacaoExemplos: Record<SituacaoLanc, Lancamento> = {
  a_lancar: { situacao: 'a_lancar' },
  lancado: { situacao: 'lancado', numero: '004821', em: '05/12/2026 18:06' },
  erro: { situacao: 'erro', motivo: 'O 4R não respondeu a tempo na última tentativa.' },
  enviando: { situacao: 'enviando' },
  sem_lancamento: { situacao: 'sem_lancamento' },
}

const situacaoInfo: Record<
  SituacaoLanc,
  { rotulo: string; tone: 'success' | 'warning' | 'danger' | 'neutral'; icone: typeof CircleCheck }
> = {
  lancado: { rotulo: 'Lançado', tone: 'success', icone: CircleCheck },
  a_lancar: { rotulo: 'A lançar', tone: 'neutral', icone: Clock },
  erro: { rotulo: 'Erro', tone: 'danger', icone: CircleAlert },
  enviando: { rotulo: 'Enviando', tone: 'warning', icone: SendHorizontal },
  sem_lancamento: { rotulo: 'Sem lançamento', tone: 'neutral', icone: CircleSlash },
}

const fila = [
  {
    protocolo: protocoloNovo,
    contato,
    previa: 'Deu certo, obrigada! Só preciso da segunda via do mês passado.',
    horario: '19:40',
    orgao: organizacao,
    inicial: 'MO',
  },
  {
    protocolo: '2026-000401',
    contato: 'João Pereira',
    previa: 'Bom dia, o sistema está fora do ar desde cedo.',
    horario: '19:22',
    orgao: 'Câmara Municipal de Sumaré — Sumaré',
    inicial: 'JP',
  },
  {
    protocolo: '2026-000400',
    contato: 'Carla Souza',
    previa: 'Preciso alterar o e-mail do cadastro.',
    horario: '19:08',
    orgao: 'Prefeitura de Monte Mor — Monte Mor',
    inicial: 'CS',
  },
]

const conversaNova = [
  {
    de: 'Maria Oliveira',
    as: '19:40',
    texto: 'Bom dia! Não consigo emitir o boleto deste mês pelo portal.',
  },
  {
    de: atendente,
    as: '19:43',
    texto: 'Bom dia, Maria! O que aparece na tela quando você tenta emitir?',
  },
  {
    de: 'Maria Oliveira',
    as: '19:45',
    texto:
      'Deu certo agora, obrigada! Só preciso da segunda via do mês passado e da isenção do IPTU.',
  },
]

const conversaDestino = [
  {
    de: 'Maria Oliveira',
    as: '18:04',
    texto: 'Boa tarde! O portal está com “Serviço indisponível”.',
  },
  {
    de: atendente,
    as: '18:08',
    texto: 'Boa tarde, Maria! Já estamos verificando. Pode tentar de novo em alguns minutos?',
  },
  { de: 'Maria Oliveira', as: '18:10', texto: 'Agora voltou, consegui emitir as guias. Obrigada!' },
]

const conversaResultado = [
  ...conversaDestino,
  {
    de: 'Maria Oliveira',
    as: '19:40',
    texto: 'Bom dia! Não consigo emitir o boleto deste mês pelo portal.',
  },
  {
    de: atendente,
    as: '19:43',
    texto: 'Bom dia, Maria! O que aparece na tela quando você tenta emitir?',
  },
  {
    de: 'Maria Oliveira',
    as: '19:45',
    texto:
      'Deu certo agora, obrigada! Só preciso da segunda via do mês passado e da isenção do IPTU.',
  },
]

// --- pedaços comuns --------------------------------------------------------

const campo = (rotulo: string, valor: ReactNode) => (
  <div>
    <dt className="label text-ink-soft">{rotulo}</dt>
    <dd>{valor}</dd>
  </div>
)

function Sidebar({ tema, atual }: { tema: Tema; atual: 'Chamados' | 'Atendimentos' }) {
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
      {item('Atendimentos', ClipboardCheck, atual === 'Atendimentos')}
      {item('Chamados', MessagesSquare, atual === 'Chamados')}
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
          <p className="body-strong truncate">Thiago Calazans</p>
          <p className="caption truncate text-ink-soft">Supervisor</p>
        </div>
      </div>
    </aside>
  )
}

function Shell({
  tema,
  children,
  atual = 'Chamados',
}: {
  tema: Tema
  children: ReactNode
  atual?: 'Chamados' | 'Atendimentos'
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
        <Sidebar tema={tema} atual={atual} />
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

function Conversa({
  mensagens,
  ativa = false,
  aviso,
  encerradoEm = '05/12/2026 18:12',
}: {
  mensagens: { de: string; as: string; texto: string }[]
  ativa?: boolean
  aviso?: ReactNode
  encerradoEm?: string
}) {
  return (
    <Card role="region" aria-label="Conversa" className="flex min-h-0 flex-col">
      <div className="flex-1 overflow-y-auto px-4 py-4">
        <ol className="flex flex-col gap-2">
          {mensagens.map((entrada, indice) => {
            const minha = entrada.de !== 'Maria Oliveira'
            return (
              <li
                key={`${entrada.as}-${indice}`}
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
        {aviso}
      </div>
      {ativa ? (
        <div className="flex items-center gap-2 border-t border-line-soft bg-muted px-4 py-3">
          <p className="caption flex-1 text-ink-soft">Escreva uma mensagem…</p>
          <Button size="icon" aria-label="Enviar mensagem" disabled>
            <SendHorizontal strokeWidth={1.7} aria-hidden />
          </Button>
        </div>
      ) : (
        <div
          role="status"
          className="caption flex items-center gap-2 border-t border-line-soft bg-muted px-4 py-3 text-ink-soft"
        >
          <Lock strokeWidth={1.7} className="size-[15px] shrink-0" aria-hidden />
          <span>
            <span className="font-medium text-foreground">Só leitura.</span> Encerrado em{' '}
            <span className="mono-num">{encerradoEm}</span> por {atendente}.
          </span>
        </div>
      )}
    </Card>
  )
}

// A situação do lançamento é uma só por atendimento (modelo de hoje, sem a #667).
function ChipSituacao({ lancamento }: { lancamento: Lancamento }) {
  const info = situacaoInfo[lancamento.situacao]
  const Icone = info.icone
  return (
    <Badge tone={info.tone}>
      <Icone strokeWidth={1.7} className="size-3" aria-hidden />
      {info.rotulo}
      {lancamento.situacao === 'lancado' && lancamento.numero && (
        <span className="mono-num">nº {lancamento.numero}</span>
      )}
    </Badge>
  )
}

function CartaoDestino({
  compacto = false,
  lancamento = destino.lancamento,
}: {
  compacto?: boolean
  lancamento?: Lancamento
}) {
  return (
    <div className="flex items-start gap-2.5 rounded-(--radius-9) border border-line bg-card px-3 py-2.5">
      <div className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-strong">
        <MessagesSquare strokeWidth={1.7} className="size-[17px]" aria-hidden />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mono-num body-strong">{destino.protocolo}</span>
          <Badge variant="tag">Último encerrado</Badge>
        </div>
        <p className="caption text-ink-soft">
          Encerrado em <span className="mono-num">{destino.encerradoEm}</span>
          {!compacto && <> · por {destino.responsavel}</>}
        </p>
        <p className="body break-words">{destino.assunto}</p>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="tag">{destino.modulo}</Badge>
          <ChipSituacao lancamento={lancamento} />
        </div>
      </div>
    </div>
  )
}

function ListaEfeitos() {
  const itens = [
    `A conversa deste chamado passa para o ${destino.protocolo} e não surge outro atendimento.`,
    'O atendimento continua encerrado. O fim passa para o momento da mesclagem; o início não muda.',
    'Nada é enviado ao 4R: nem lançamento novo, nem reenvio de lançamento já concluído.',
    'O cliente não recebe nenhuma mensagem automática.',
  ]
  return (
    <div className="flex flex-col gap-2 rounded-(--radius-9) bg-surface-2 px-3 py-2.5">
      <p className="body-strong">O que vai acontecer</p>
      <ul className="flex flex-col gap-1.5">
        {itens.map((item) => (
          <li key={item} className="caption flex items-start gap-1.5 text-ink-soft">
            <Check
              strokeWidth={1.7}
              className="mt-0.5 size-[15px] shrink-0 text-success"
              aria-hidden
            />
            <span className="min-w-0 flex-1">{item}</span>
          </li>
        ))}
      </ul>
      <p className="caption flex items-start gap-1.5 text-warning-ink">
        <CircleAlert strokeWidth={1.7} className="mt-0.5 size-[15px] shrink-0" aria-hidden />A
        mesclagem não pode ser desfeita.
      </p>
    </div>
  )
}

function AvisoEstado({ estado }: { estado: EstadoJanela }) {
  if (estado === 'sem-destino') {
    return (
      <div className="flex flex-col items-start gap-2 rounded-(--radius-9) border border-line bg-card px-4 py-4">
        <div className="flex items-center gap-2">
          <CircleAlert strokeWidth={1.7} className="size-[17px] text-warning" aria-hidden />
          <p className="body-strong">Nenhum atendimento encerrado para mesclar</p>
        </div>
        <p className="caption text-ink-soft">
          {contato} não tem atendimento encerrado neste setor com a mesma origem (WhatsApp).
          Registros por telefone não entram. Você ainda pode cancelar o chamado.
        </p>
      </div>
    )
  }
  if (estado === 'enviando') {
    return (
      <Alert variant="warning">
        <SendHorizontal strokeWidth={1.7} aria-hidden />
        <AlertDescription>
          Este atendimento está sendo enviado ao 4R agora. Aguarde o envio ao 4R para mesclar.
        </AlertDescription>
      </Alert>
    )
  }
  if (estado === 'outro-encerrado') {
    return (
      <Alert variant="warning">
        <Info strokeWidth={1.7} aria-hidden />
        <AlertDescription>
          Enquanto esta janela estava aberta, outro atendimento de {contato} foi encerrado
          (2026-000399). O destino continua o {destino.protocolo}.
        </AlertDescription>
      </Alert>
    )
  }
  return null
}

// --- janela do × (tela 1) --------------------------------------------------

function JanelaX({
  estado,
  aoMudarEstado,
  aoFechar,
}: {
  estado: EstadoJanela
  aoMudarEstado: (estado: EstadoJanela) => void
  aoFechar: () => void
}) {
  const semDestino = estado === 'sem-destino'
  const enviando = estado === 'enviando'
  const cancelando = estado === 'cancelar'
  const [motivo, setMotivo] = useState('')
  const lancamento = enviando ? situacaoExemplos.enviando : destino.lancamento

  if (cancelando) {
    return (
      <Dialog
        open
        onOpenChange={(aberto) => {
          if (!aberto) aoFechar()
        }}
      >
        <DialogContent style={{ width: 'min(520px, 92vw)' }}>
          <DialogHeader>
            <DialogTitle>Cancelar chamado</DialogTitle>
            <DialogDescription>
              Para spam, golpes e engano. O chamado fica no histórico sem lançar o atendimento e não
              é corrigido nem reaberto.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4 px-5 py-[18px]">
            <Field>
              <FieldLabel htmlFor="motivo-cancelar">Motivo (opcional)</FieldLabel>
              <Textarea
                id="motivo-cancelar"
                rows={2}
                value={motivo}
                onChange={(event) => setMotivo(event.target.value)}
              />
              <FieldDescription>
                Sem o motivo, a conversa mostra só quem cancelou e quando.
              </FieldDescription>
            </Field>
            <p className="caption text-ink-soft">
              O chamado continua no histórico como Cancelado, sem mesclar nada.
            </p>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => aoMudarEstado('ok')}>
              Voltar
            </Button>
            <Button variant="destructive" onClick={aoFechar}>
              <Ban strokeWidth={1.7} aria-hidden />
              Cancelar chamado
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Dialog
      open
      onOpenChange={(aberto) => {
        if (!aberto) aoFechar()
      }}
    >
      <DialogContent style={{ width: 'min(560px, 92vw)' }}>
        <DialogHeader>
          <DialogTitle>Mesclar com o último encerrado</DialogTitle>
          <DialogDescription>
            {contato} voltou a falar depois do encerramento. Este chamado pode entrar no último
            atendimento encerrado do mesmo contato, setor e origem.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4 px-5 py-[18px]">
          <AvisoEstado estado={estado} />
          {!semDestino && <CartaoDestino lancamento={lancamento} />}
          {!semDestino && <ListaEfeitos />}
          {semDestino && (
            <div className="rounded-(--radius-9) bg-surface-2 px-3 py-2.5">
              <p className="caption text-ink-soft">
                O chamado continua na fila se você fechar esta janela. Cancelar o chamado não lança
                o atendimento nem o reabre.
              </p>
            </div>
          )}
        </div>
        <DialogFooter className="flex-wrap">
          <Button variant="ghost" onClick={aoFechar}>
            Fechar
          </Button>
          <span className="flex-1" />
          <Button variant="destructive" onClick={() => aoMudarEstado('cancelar')}>
            Cancelar chamado
          </Button>
          {!semDestino && (
            <Button disabled={enviando} onClick={aoFechar}>
              <MessagesSquare strokeWidth={1.7} aria-hidden />
              Mesclar com este atendimento
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// --- tela da fila ----------------------------------------------------------

function TelaFila({ tema, estado }: { tema: Tema; estado: EstadoJanela }) {
  const [aberta, setAberta] = useState(true)
  const [estadoAtual, setEstadoAtual] = useState<EstadoJanela>(estado)
  return (
    <Shell tema={tema}>
      <Topbar
        breadcrumb="Helpdesk"
        title="Chamados"
        action={
          <Button variant="outline" size="sm">
            Fila do setor
          </Button>
        }
      />
      <div className="flex min-h-0 w-full flex-1 flex-col gap-3 px-4 py-3 md:px-[30px] md:py-[30px]">
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[260px_minmax(0,1fr)_320px]">
          <Card role="region" aria-labelledby="meus-title" className="hidden min-h-0 xl:flex">
            <CardHeader>
              <CardTitle id="meus-title">Meus chamados (1)</CardTitle>
            </CardHeader>
            <nav aria-label="Meus chamados" className="flex-1 overflow-y-auto">
              <ul className="flex flex-col divide-y divide-line-soft border-t border-line-soft">
                {[
                  ['João Pereira', 'JP', '2026-000401'],
                  ['Carla Souza', 'CS', '2026-000400'],
                ].map(([nome, inicial, protocolo]) => (
                  <li key={protocolo} className="flex items-start gap-2.5 px-4 py-2.5">
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-[calc(12px*var(--text-scale))] font-medium text-accent-strong">
                      {inicial}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="body-strong truncate">{nome}</span>
                      <span className="caption truncate text-ink-soft">
                        {nome === 'João Pereira'
                          ? 'Bom dia, o sistema está fora do ar desde cedo.'
                          : 'Preciso alterar o e-mail do cadastro.'}
                      </span>
                      <span className="mono-num caption text-ink-faint">{protocolo}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </nav>
          </Card>
          <div className="hidden min-h-0 xl:block">
            <Conversa mensagens={conversaNova} ativa />
          </div>
          <Card role="region" aria-label="Fila do setor" className="flex min-h-0 flex-col">
            <CardHeader>
              <CardTitle>Fila ({fila.length})</CardTitle>
            </CardHeader>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <ul className="flex flex-col divide-y divide-line-soft border-t border-line-soft">
                {fila.map((item) => (
                  <li key={item.protocolo} className="flex flex-col gap-2 px-4 py-3">
                    <div className="flex items-start gap-2.5">
                      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-[calc(12px*var(--text-scale))] font-medium text-accent-strong">
                        {item.inicial}
                      </span>
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="flex items-center gap-2">
                          <span className="body-strong min-w-0 flex-1 truncate">
                            {item.contato}
                          </span>
                          <span className="mono-num caption text-ink-soft">{item.horario}</span>
                        </span>
                        <span className="caption truncate text-ink-soft">{item.previa}</span>
                        <span className="caption truncate text-ink-faint">{item.orgao}</span>
                        <span className="mono-num caption text-ink-faint">{item.protocolo}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant={item.protocolo === protocoloNovo ? 'default' : 'outline'}
                      >
                        <UserCheck strokeWidth={1.7} aria-hidden />
                        Assumir
                      </Button>
                      <span className="flex-1" />
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Cancelar chamado de ${item.contato}`}
                        title="Cancelar chamado"
                        className="text-ink-soft hover:bg-danger-soft hover:text-destructive"
                        onClick={() => {
                          if (item.protocolo === protocoloNovo) setAberta(true)
                        }}
                      >
                        <X strokeWidth={1.7} aria-hidden />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </Card>
        </div>
      </div>
      {aberta ? (
        <JanelaX
          estado={estadoAtual}
          aoMudarEstado={setEstadoAtual}
          aoFechar={() => setAberta(false)}
        />
      ) : (
        <div className="fixed bottom-16 left-1/2 z-40 -translate-x-1/2">
          <Button variant="outline" onClick={() => setAberta(true)}>
            Abrir a janela do ×
          </Button>
        </div>
      )}
    </Shell>
  )
}

// --- tela do chamado em atendimento ---------------------------------------

function TelaChamado({ tema, children }: { tema: Tema; children?: ReactNode }) {
  return (
    <Shell tema={tema}>
      <Topbar
        back={{ to: '/chamados', label: 'Voltar aos chamados' }}
        breadcrumb={`Chamados · ${setor} · ${protocoloNovo}`}
        title={contato}
        subtitle={<p className="caption text-ink-soft">{organizacao}</p>}
        action={
          <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
            <Button variant="outline">
              <MessagesSquare strokeWidth={1.7} aria-hidden />
              Mesclar em encerrado
            </Button>
            <Button>
              <CircleCheck strokeWidth={1.7} aria-hidden />
              Encerrar
            </Button>
          </div>
        }
      />
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,3fr)_minmax(0,2fr)] gap-4 px-4 py-4 md:px-[30px] md:py-[30px] lg:grid-cols-[minmax(0,1fr)_380px] lg:grid-rows-[minmax(0,1fr)]">
        <Conversa mensagens={conversaNova} ativa />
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
              {campo('Responsável', atendente)}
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
      {children}
    </Shell>
  )
}

function LinhaDestino({
  item,
  escolhido,
  onEscolher,
}: {
  item: Encerrado
  escolhido: boolean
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
          {item.protocolo === destino.protocolo && <Badge variant="tag">Último encerrado</Badge>}
          <span className="mono-num caption ml-auto text-ink-soft">{item.encerradoEm}</span>
        </span>
        <span className="body break-words">{item.assunto}</span>
        <span className="flex flex-wrap items-center gap-1.5">
          <Badge variant="tag">{item.modulo}</Badge>
          <ChipSituacao lancamento={item.lancamento} />
          <span className="caption text-ink-faint">{item.responsavel}</span>
        </span>
      </span>
    </label>
  )
}

function TelaDestino({ tema }: { tema: Tema }) {
  const [etapa, setEtapa] = useState<'lista' | 'pergunta'>('lista')
  const [escolhido, setEscolhido] = useState(destino.protocolo)
  const [aberta, setAberta] = useState(true)
  const escolhidoItem = encerrados.find((item) => item.protocolo === escolhido) ?? destino
  return (
    <TelaChamado tema={tema}>
      {aberta ? (
        <Dialog
          open
          onOpenChange={(aberto) => {
            if (!aberto) setAberta(false)
          }}
        >
          <DialogContent style={{ width: 'min(640px, 92vw)' }}>
            {etapa === 'lista' ? (
              <>
                <DialogHeader>
                  <DialogTitle>Mesclar com atendimento encerrado</DialogTitle>
                  <DialogDescription>
                    Só o responsável pelo chamado pode mesclar. O atendimento escolhido continua
                    encerrado, e a conversa deste chamado passa para ele.
                  </DialogDescription>
                </DialogHeader>
                <div className="flex flex-col gap-3 px-5 py-[18px]">
                  <p className="caption text-ink-soft">
                    Atendimentos encerrados de {contato} neste setor e com a mesma origem
                    (WhatsApp). O último encerrado vem marcado. Registros por telefone não entram.
                  </p>
                  <fieldset className="flex flex-col gap-2">
                    <legend className="label mb-1 text-ink-soft">Atendimento de destino</legend>
                    {encerrados.map((item) => (
                      <LinhaDestino
                        key={item.protocolo}
                        item={item}
                        escolhido={escolhido === item.protocolo}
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
                  <Button variant="ghost" onClick={() => setAberta(false)}>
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
                    O atendimento {escolhidoItem.protocolo} continua encerrado, com a resolução
                    atual. Você pode editar essa resolução antes de mesclar; nada mais no
                    atendimento muda.
                  </DialogDescription>
                </DialogHeader>
                <div className="flex flex-col gap-3 px-5 py-[18px]">
                  <CartaoDestino compacto lancamento={escolhidoItem.lancamento} />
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
                  <Button variant="ghost" onClick={() => setAberta(false)}>
                    Cancelar
                  </Button>
                  <span className="flex-1" />
                  <Button variant="outline" onClick={() => trocarParam({ tela: 'resultado' })}>
                    Mesclar sem editar
                  </Button>
                  <Button
                    onClick={() =>
                      trocarParam({ tela: 'resolucao', alvo: escolhidoItem.protocolo })
                    }
                  >
                    Editar resolução
                  </Button>
                </DialogFooter>
              </>
            )}
          </DialogContent>
        </Dialog>
      ) : (
        <div className="fixed bottom-16 left-1/2 z-40 -translate-x-1/2">
          <Button variant="outline" onClick={() => setAberta(true)}>
            Abrir a janela de mesclagem
          </Button>
        </div>
      )}
    </TelaChamado>
  )
}

// --- edição da resolução (tela 2) -----------------------------------------

function notaSituacao(lancamento: Lancamento) {
  switch (lancamento.situacao) {
    case 'lancado':
      return `Já lançado no 4R${lancamento.numero ? ` (nº ${lancamento.numero}${lancamento.em ? `, em ${lancamento.em}` : ''})` : ''}. A edição não é reenviada ao 4R.`
    case 'erro':
      return `Erro: ${lancamento.motivo ?? 'falha na última tentativa.'} A resolução nova vale para o próximo envio ao 4R.`
    case 'enviando':
      return 'O envio ao 4R está em andamento agora. A mesclagem fica bloqueada até o envio terminar.'
    case 'sem_lancamento':
      return 'Sem lançamento no 4R. Este atendimento não vai ao legado, então a edição fica registrada só no XET.'
    default:
      return 'A lançar. A resolução nova vale para o próximo envio ao 4R.'
  }
}

function TelaResolucao({
  tema,
  protocoloAlvo,
  situacaoInicial,
}: {
  tema: Tema
  protocoloAlvo?: string
  situacaoInicial?: SituacaoLanc
}) {
  const alvo = encerrados.find((item) => item.protocolo === protocoloAlvo) ?? destino
  const lancamento = situacaoInicial ? situacaoExemplos[situacaoInicial] : alvo.lancamento
  const [valor, setValor] = useState(alvo.resolucao)
  const bloqueado = lancamento.situacao === 'enviando'
  return (
    <TelaChamado tema={tema}>
      <Dialog
        open
        onOpenChange={(aberto) => {
          if (!aberto) trocarParam({ tela: 'destino' })
        }}
      >
        <DialogContent style={{ width: 'min(640px, 92vw)' }}>
          <DialogHeader>
            <DialogTitle>Editar a resolução</DialogTitle>
            <DialogDescription>
              O atendimento {alvo.protocolo} continua encerrado. Só a resolução muda; assunto,
              módulos, órgão e horários ficam como estão.
            </DialogDescription>
          </DialogHeader>
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 py-[18px]">
            <div className="flex flex-wrap items-center gap-2 rounded-(--radius-9) border border-line bg-card px-3 py-2">
              <span className="caption text-ink-soft">Destino</span>
              <span className="mono-num body-strong">{alvo.protocolo}</span>
              <span className="mono-num caption text-ink-soft">{alvo.encerradoEm}</span>
              <span className="ml-auto">
                <Badge tone="success">Encerrado</Badge>
              </span>
            </div>

            <Field>
              <FieldLabel htmlFor="resolucao-destino">Resolução do atendimento</FieldLabel>
              <Textarea
                id="resolucao-destino"
                rows={3}
                value={valor}
                onChange={(event) => setValor(event.target.value)}
              />
              <FieldDescription>
                A resolução atual deste atendimento. Se ela ficar igual, a mesclagem conta como sem
                edição e nenhuma alteração é registrada.
              </FieldDescription>
            </Field>

            <div className="flex flex-col gap-1.5 rounded-(--radius-9) bg-surface-2 px-3 py-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <p className="body-strong">Situação no 4R</p>
                <ChipSituacao lancamento={lancamento} />
              </div>
              <p className="caption text-ink-soft">{notaSituacao(lancamento)}</p>
            </div>

            <div className="flex flex-col gap-1 rounded-(--radius-9) bg-surface-2 px-3 py-2.5">
              <p className="caption text-ink-soft">
                Você pode editar mesmo sem ter sido o responsável pelo atendimento anterior. A
                auditoria registra quem alterou, quando e o valor anterior.
              </p>
              <p className="caption text-ink-faint">
                Nada é reenviado ao 4R e o cliente não recebe mensagem. O lançamento do atendimento
                não muda.
              </p>
            </div>
          </div>
          <DialogFooter className="flex-wrap">
            <Button variant="ghost" onClick={() => trocarParam({ tela: 'destino' })}>
              Cancelar
            </Button>
            <span className="flex-1" />
            <Button
              variant="outline"
              disabled={bloqueado}
              onClick={() => trocarParam({ tela: 'resultado' })}
            >
              Mesclar sem editar
            </Button>
            <Button disabled={bloqueado} onClick={() => trocarParam({ tela: 'resultado' })}>
              <MessagesSquare strokeWidth={1.7} aria-hidden />
              Mesclar e editar a resolução
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </TelaChamado>
  )
}

// --- resultado -------------------------------------------------------------

function TelaResultado({ tema }: { tema: Tema }) {
  return (
    <Shell tema={tema} atual="Atendimentos">
      <Topbar
        back={{ to: '/atendimentos', label: 'Voltar à lista' }}
        breadcrumb={`Atendimentos · ${setor} · ${destino.protocolo}`}
        title={contato}
        subtitle={<p className="caption text-ink-soft">{organizacao}</p>}
      />
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-4 md:px-[30px] md:py-[30px]">
        <div className="flex flex-wrap items-center gap-2 rounded-(--radius-9) border border-success/40 bg-success-soft px-3 py-2.5 text-ink">
          <CircleCheck
            strokeWidth={1.7}
            className="size-[17px] shrink-0 text-success"
            aria-hidden
          />
          <p className="body">
            <strong className="font-semibold">Chamado mesclado.</strong> A conversa do 2026-000402
            passou para este atendimento, que continua encerrado.
          </p>
        </div>
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,3fr)_minmax(0,2fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:grid-rows-[minmax(0,1fr)]">
          <Conversa
            mensagens={conversaResultado}
            encerradoEm="05/12/2026 19:52"
            aviso={
              <div className="mt-3 flex flex-col gap-1 rounded-(--radius-9) border border-line bg-surface-2 px-3 py-2">
                <p className="caption text-ink-soft">
                  <strong className="font-semibold text-ink">{atendente}</strong> mesclou o chamado
                  2026-000402 neste atendimento.
                </p>
                <p className="caption text-ink-faint">
                  Nada foi enviado ao 4R e o cliente não recebeu mensagem automática.
                </p>
              </div>
            }
          />
          <div className="flex min-h-0 flex-col gap-3 overflow-y-auto">
            <Card className="shrink-0">
              <CardHeader>
                <CardTitle>Atendimento</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="success">Encerrado</Badge>
                  <span className="caption text-ink-faint">Atualizado agora</span>
                </div>
                <div className="flex flex-col gap-1">
                  <ChipSituacao lancamento={destino.lancamento} />
                  <p className="caption text-ink-faint">
                    O lançamento do atendimento não muda com a mesclagem.
                  </p>
                </div>
                <dl className="flex flex-col gap-2.5">
                  {campo('Protocolo', <span className="mono-num">{destino.protocolo}</span>)}
                  {campo('Origem', 'WhatsApp')}
                  {campo('Início', <span className="mono-num">05/12/2026 18:04</span>)}
                  {campo(
                    'Fim',
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className="mono-num">05/12/2026 19:52</span>
                      <Badge tone="warning">mudou na mesclagem</Badge>
                    </span>,
                  )}
                  {campo('Responsável', atendente)}
                </dl>
              </CardContent>
            </Card>
            <Card className="shrink-0">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MessagesSquare strokeWidth={1.7} className="size-[17px]" aria-hidden />
                  Chamado 2026-000402
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-2">
                <Badge tone="neutral">Mesclado</Badge>
                <p className="caption text-ink-soft">
                  A conversa foi incorporada a este atendimento. A ficha do chamado mesclado mostra
                  só o aviso, com o link para este atendimento, e não oferece correção nem nova
                  mesclagem.
                </p>
                <Button variant="link" className="self-start px-0">
                  Ver chamado 2026-000402
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </Shell>
  )
}

// --- página ----------------------------------------------------------------

const params = new URLSearchParams(window.location.search)
const telaInicial = (params.get('tela') ?? 'fila') as Tela
const estadoInicial = (params.get('estado') ?? 'ok') as EstadoJanela
const temaInicial = (params.get('tema') ?? 'claro') as Tema
const alvoInicial = params.get('alvo') ?? undefined
const lancInicial = params.get('lanc') as SituacaoLanc | null
const situacaoInicial = lancInicial && lancInicial in situacaoExemplos ? lancInicial : undefined
const captura = params.get('captura') === '1'

const nomesTela: Record<Tela, string> = {
  fila: 'Fila e janela do ×',
  destino: 'Mesclar depois de assumir',
  resolucao: 'Editar a resolução',
  resultado: 'Resultado da mesclagem',
}

const nomesEstado: Record<EstadoJanela, string> = {
  ok: 'Com o último encerrado',
  'sem-destino': 'Sem encerrado',
  enviando: 'Destino sendo enviado ao 4R',
  'outro-encerrado': 'Outro encerrado com a janela aberta',
  cancelar: 'Confirmar cancelamento',
}

const nomesSituacao: Record<SituacaoLanc, string> = {
  a_lancar: 'A lançar',
  lancado: 'Lançado',
  erro: 'Erro',
  enviando: 'Enviando',
  sem_lancamento: 'Sem lançamento',
}

function trocarParam(mudancas: Record<string, string>) {
  const url = new URL(window.location.href)
  for (const [chave, valor] of Object.entries(mudancas)) {
    if (valor) url.searchParams.set(chave, valor)
    else url.searchParams.delete(chave)
  }
  window.location.href = url.toString()
}

export default function Prototype653() {
  const [tema] = useState<Tema>(temaInicial)
  const alvo = encerrados.find((item) => item.protocolo === alvoInicial) ?? destino
  const situacaoAtual = situacaoInicial ?? alvo.lancamento.situacao

  useEffect(() => {
    document.documentElement.dataset.theme = tema === 'escuro' ? 'dark' : 'light'
  }, [tema])

  return (
    <>
      {telaInicial === 'fila' && <TelaFila tema={tema} estado={estadoInicial} />}
      {telaInicial === 'destino' && <TelaDestino tema={tema} />}
      {telaInicial === 'resolucao' && (
        <TelaResolucao tema={tema} protocoloAlvo={alvoInicial} situacaoInicial={situacaoInicial} />
      )}
      {telaInicial === 'resultado' && <TelaResultado tema={tema} />}

      {!captura && (
        <div className="fixed bottom-3 left-1/2 z-[60] flex max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-lg border border-line bg-card p-2 text-xs shadow-lg">
          <strong>Protótipo #653 · spec #681</strong>
          <label className="flex items-center gap-1">
            Tela
            <select
              aria-label="Tela"
              className="rounded-(--radius-7) border border-line bg-card px-1.5 py-1"
              value={telaInicial}
              onChange={(event) => trocarParam({ tela: event.target.value })}
            >
              {(Object.keys(nomesTela) as Tela[]).map((chave) => (
                <option key={chave} value={chave}>
                  {nomesTela[chave]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1">
            Estado
            <select
              aria-label="Estado da janela"
              className="rounded-(--radius-7) border border-line bg-card px-1.5 py-1"
              value={estadoInicial}
              onChange={(event) => trocarParam({ estado: event.target.value })}
            >
              {(Object.keys(nomesEstado) as EstadoJanela[]).map((chave) => (
                <option key={chave} value={chave}>
                  {nomesEstado[chave]}
                </option>
              ))}
            </select>
          </label>
          {telaInicial === 'resolucao' && (
            <label className="flex items-center gap-1">
              Situação
              <select
                aria-label="Situação do lançamento"
                className="rounded-(--radius-7) border border-line bg-card px-1.5 py-1"
                value={situacaoAtual}
                onChange={(event) => trocarParam({ lanc: event.target.value })}
              >
                {(Object.keys(nomesSituacao) as SituacaoLanc[]).map((chave) => (
                  <option key={chave} value={chave}>
                    {nomesSituacao[chave]}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="flex items-center gap-1">
            Tema
            <select
              aria-label="Tema"
              className="rounded-(--radius-7) border border-line bg-card px-1.5 py-1"
              value={temaInicial}
              onChange={(event) => trocarParam({ tema: event.target.value })}
            >
              <option value="claro">Claro</option>
              <option value="escuro">Escuro</option>
            </select>
          </label>
          <span className="basis-full text-center text-ink-faint">
            {telaInicial === 'fila'
              ? 'O × mostra o último encerrado com o chip da situação do lançamento e oferece mesclar ou cancelar.'
              : telaInicial === 'destino'
                ? 'Depois de assumir, o responsável escolhe entre os encerrados e decide se edita a resolução.'
                : telaInicial === 'resolucao'
                  ? 'A resolução é uma só: um campo com o texto atual, a situação no 4R e o aviso do que a edição alcança.'
                  : 'O destino continua encerrado, com a conversa incorporada, o fim atualizado e o lançamento intacto.'}
          </span>
        </div>
      )}
    </>
  )
}
