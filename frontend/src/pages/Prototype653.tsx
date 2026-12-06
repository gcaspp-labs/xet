// PROTÓTIPO #653 — descartável, não vai para a main.
// Mesclar um chamado novo direto em um atendimento já encerrado:
//   Tela 1: o × da fila abre a janela do último encerrado (3 variantes).
//   Tela 2: depois de assumir, o responsável escolhe qualquer encerrado e decide quais
//           resoluções editar (3 variantes), com a quantidade de lançamentos fixa.
//   Resultado: a conversa incorporada, o destino encerrado e nada enviado ao 4R.
// Telas: /chamados?prototype=653&tela=fila|destino|resolucoes|resultado
//   &variante=A|B|C&estado=ok|sem-destino|enviando|outro-encerrado|cancelar
//   &etapa=editar|confirmar&tema=claro|escuro&captura=1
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
  ClipboardCheck,
  Clock,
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
import { Checkbox } from '@/components/ui/checkbox'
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

type Tela = 'fila' | 'destino' | 'resolucoes' | 'resultado'
type Variante = 'A' | 'B' | 'C'
type EstadoJanela = 'ok' | 'sem-destino' | 'enviando' | 'outro-encerrado' | 'cancelar'
type EtapaResolucoes = 'editar' | 'confirmar'
type Tema = 'claro' | 'escuro'
type EstadoLanc = 'lancado' | 'a_lancar' | 'erro'

// --- dados fictícios -------------------------------------------------------

const contato = 'Maria Oliveira'
const telefone = '(19) 99999-0001'
const organizacao = 'Prefeitura de Hortolândia — Hortolândia'
const setor = 'Suporte Sistemas'
const atendente = 'Ana Paula Souza'
const protocoloNovo = '2026-000402'

type Encerrado = {
  protocolo: string
  encerradoEm: string
  assunto: string
  modulo: string
  responsavel: string
  lancamentos: number
  resumo: { lancado: number; a_lancar: number; erro: number }
  origem: 'WhatsApp'
}

const encerrados: Encerrado[] = [
  {
    protocolo: '2026-000387',
    encerradoEm: '05/12/2026 18:12',
    assunto: 'Erro ao emitir boleto no portal',
    modulo: 'Protocolo',
    responsavel: 'Ana Paula Souza',
    lancamentos: 3,
    resumo: { lancado: 1, a_lancar: 1, erro: 1 },
    origem: 'WhatsApp',
  },
  {
    protocolo: '2026-000362',
    encerradoEm: '02/12/2026 09:40',
    assunto: 'Segunda via de boleto não gerada',
    modulo: 'Financeiro',
    responsavel: 'Carlos Menezes',
    lancamentos: 1,
    resumo: { lancado: 1, a_lancar: 0, erro: 0 },
    origem: 'WhatsApp',
  },
  {
    protocolo: '2026-000351',
    encerradoEm: '28/11/2026 16:05',
    assunto: 'Acesso ao portal bloqueado',
    modulo: 'Protocolo',
    responsavel: 'Ana Paula Souza',
    lancamentos: 2,
    resumo: { lancado: 2, a_lancar: 0, erro: 0 },
    origem: 'WhatsApp',
  },
]

const destino = encerrados[0]

type Lancamento = {
  id: number
  modulo: string
  assunto: string
  resolucao: string
  estado: EstadoLanc
  numero?: string
  em?: string
  motivo?: string
}

const lancamentosDestino: Lancamento[] = [
  {
    id: 1,
    modulo: 'Protocolo',
    assunto: 'Erro ao emitir boleto no portal',
    resolucao: 'Portal normalizado. Orientada a emitir as guias de novo; confirmado que deu certo.',
    estado: 'lancado',
    numero: '004821',
    em: '05/12/2026 18:06',
  },
  {
    id: 2,
    modulo: 'Financeiro',
    assunto: 'Segunda via de boleto não gerada',
    resolucao: 'Guia reemitida e enviada por e-mail ao contato.',
    estado: 'a_lancar',
  },
  {
    id: 3,
    modulo: 'Tributos',
    assunto: 'Isenção de IPTU não aplicada',
    resolucao: 'Cadastro do imóvel ajustado; isenção passa a valer no próximo exercício.',
    estado: 'erro',
    motivo: 'Módulo não configurado: Tributos sem Sistema no legado.',
  },
]

const estadoInfo: Record<
  EstadoLanc,
  { rotulo: string; tone: 'success' | 'danger' | 'neutral'; icone: typeof CircleCheck }
> = {
  lancado: { rotulo: 'Lançado', tone: 'success', icone: CircleCheck },
  a_lancar: { rotulo: 'A lançar', tone: 'neutral', icone: Clock },
  erro: { rotulo: 'Erro', tone: 'danger', icone: CircleAlert },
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

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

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

function ResumoLancamentos({ itens }: { itens: Lancamento[] }) {
  const por = (estado: EstadoLanc) => itens.filter((item) => item.estado === estado).length
  return (
    <div className="flex flex-wrap gap-1.5">
      {por('lancado') > 0 && <Badge tone="success">{por('lancado')} lançado</Badge>}
      {por('a_lancar') > 0 && <Badge tone="neutral">{por('a_lancar')} a lançar</Badge>}
      {por('erro') > 0 && <Badge tone="danger">{por('erro')} com erro</Badge>}
    </div>
  )
}

function CartaoDestino({ compacto = false }: { compacto?: boolean }) {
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
          {compacto ? (
            <span className="caption text-ink-faint">
              {plural(destino.lancamentos, 'lançamento no 4R', 'lançamentos no 4R')}
            </span>
          ) : (
            <ResumoLancamentos itens={lancamentosDestino} />
          )}
        </div>
      </div>
    </div>
  )
}

function ListaEfeitos({ curta = false }: { curta?: boolean }) {
  const itens = curta
    ? [
        'A conversa deste chamado passa para o atendimento encerrado e não surge outro.',
        'O destino continua encerrado; o fim passa para o momento da mesclagem.',
        'Nada vai ao 4R e o cliente não recebe mensagem automática.',
      ]
    : [
        `A conversa deste chamado passa para o ${destino.protocolo} e não surge outro atendimento.`,
        'O atendimento continua encerrado. O fim passa para o momento da mesclagem; o início não muda.',
        'Nada é enviado ao 4R: nem lançamento novo, nem reenvio dos já concluídos.',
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

function AvisoEstado({ estado, variante }: { estado: EstadoJanela; variante: Variante }) {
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
          (2026-000399). O destino continua o {destino.protocolo}
          {variante === 'C' ? '; feche e abra a janela para atualizar.' : '.'}
        </AlertDescription>
      </Alert>
    )
  }
  return null
}

// --- janela do × (tela 1) --------------------------------------------------

function JanelaX({
  variante,
  estado,
  aoMudarEstado,
  aoFechar,
}: {
  variante: Variante
  estado: EstadoJanela
  aoMudarEstado: (estado: EstadoJanela) => void
  aoFechar: () => void
}) {
  const semDestino = estado === 'sem-destino'
  const enviando = estado === 'enviando'
  const cancelando = estado === 'cancelar'
  const [motivo, setMotivo] = useState('')
  const [detalhes, setDetalhes] = useState(false)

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

  if (variante === 'B') {
    return (
      <Dialog
        open
        onOpenChange={(aberto) => {
          if (!aberto) aoFechar()
        }}
      >
        <DialogContent style={{ width: 'min(720px, 92vw)' }}>
          <DialogHeader>
            <DialogTitle>O que fazer com o chamado?</DialogTitle>
            <DialogDescription>
              {contato} voltou a falar depois do encerramento. Escolha entre mesclar no último
              atendimento encerrado ou cancelar este chamado.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3 px-5 py-[18px]">
            <AvisoEstado estado={estado} variante={variante} />
            <div className="grid gap-3 sm:grid-cols-2">
              <section
                aria-label="Mesclar com o último encerrado"
                className={cn(
                  'flex flex-col gap-2.5 rounded-(--radius-12) border-2 border-primary bg-accent-soft/40 px-3 py-3',
                  semDestino && 'border-line bg-surface-2',
                )}
              >
                <p className="body-strong">Mesclar com o último encerrado</p>
                {semDestino ? (
                  <p className="caption text-ink-soft">
                    Nenhum atendimento encerrado deste contato, neste setor e com a mesma origem.
                  </p>
                ) : (
                  <>
                    <CartaoDestino compacto />
                    <ul className="flex flex-col gap-1">
                      {[
                        'A conversa passa para o encerrado; não surge outro atendimento.',
                        'O destino continua encerrado; o fim muda para agora.',
                        'Nada vai ao 4R e o cliente não recebe mensagem.',
                      ].map((item) => (
                        <li key={item} className="caption flex items-start gap-1.5 text-ink-soft">
                          <Check
                            strokeWidth={1.7}
                            className="mt-0.5 size-[14px] shrink-0 text-success"
                            aria-hidden
                          />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                <Button
                  className="mt-auto w-full"
                  disabled={semDestino || enviando}
                  onClick={aoFechar}
                >
                  <MessagesSquare strokeWidth={1.7} aria-hidden />
                  Mesclar com este atendimento
                </Button>
              </section>
              <section
                aria-label="Cancelar chamado"
                className="flex flex-col gap-2.5 rounded-(--radius-12) border border-line bg-card px-3 py-3"
              >
                <p className="body-strong">Cancelar chamado</p>
                <p className="caption text-ink-soft">
                  Para spam, golpes e engano. O chamado fica no histórico sem lançar o atendimento e
                  não é reaberto.
                </p>
                <p className="caption text-ink-faint">
                  O motivo é opcional e fica registrado com quem cancelou.
                </p>
                <Button
                  variant="outline"
                  className="mt-auto w-full text-destructive hover:bg-danger-soft"
                  onClick={() => aoMudarEstado('cancelar')}
                >
                  <Ban strokeWidth={1.7} aria-hidden />
                  Cancelar chamado
                </Button>
              </section>
            </div>
            <p className="caption flex items-start gap-1.5 text-warning-ink">
              <CircleAlert strokeWidth={1.7} className="mt-0.5 size-[15px] shrink-0" aria-hidden />
              As duas ações não podem ser desfeitas.
            </p>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={aoFechar}>
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )
  }

  if (variante === 'C') {
    return (
      <Dialog
        open
        onOpenChange={(aberto) => {
          if (!aberto) aoFechar()
        }}
      >
        <DialogContent style={{ width: 'min(520px, 92vw)' }}>
          <DialogHeader>
            <DialogTitle>Mesclar com atendimento encerrado</DialogTitle>
            <DialogDescription>
              {contato} voltou a falar. Este chamado pode entrar no último atendimento encerrado do
              mesmo contato, setor e origem.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3 px-5 py-[18px]">
            <AvisoEstado estado={estado} variante={variante} />
            {!semDestino && (
              <div className="rounded-(--radius-9) border border-line bg-card px-3 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <CircleCheck strokeWidth={1.7} className="size-[17px] text-success" aria-hidden />
                  <span className="mono-num body-strong">{destino.protocolo}</span>
                  <Badge variant="tag">Último encerrado</Badge>
                  <span className="mono-num caption ml-auto text-ink-soft">
                    {destino.encerradoEm}
                  </span>
                </div>
                <p className="body mt-1.5 break-words">{destino.assunto}</p>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <span className="caption text-ink-faint">
                    {destino.modulo} · {plural(destino.lancamentos, 'lançamento', 'lançamentos')}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-expanded={detalhes}
                    onClick={() => setDetalhes((v) => !v)}
                  >
                    {detalhes ? 'Ocultar detalhes' : 'Ver detalhes'}
                  </Button>
                </div>
                {detalhes && (
                  <div className="mt-2 flex flex-col gap-2 border-t border-line-soft pt-2">
                    <dl className="flex flex-col gap-1.5">
                      {[
                        ['Responsável', destino.responsavel],
                        ['Encerrado em', destino.encerradoEm],
                        ['Origem', 'WhatsApp'],
                      ].map(([rotulo, valor]) => (
                        <div key={rotulo} className="flex items-baseline gap-2">
                          <dt className="label w-[96px] shrink-0 text-ink-soft">{rotulo}</dt>
                          <dd
                            className={cn(
                              'caption text-ink',
                              rotulo === 'Encerrado em' && 'mono-num',
                            )}
                          >
                            {valor}
                          </dd>
                        </div>
                      ))}
                      <div className="flex items-center gap-2">
                        <dt className="label w-[96px] shrink-0 text-ink-soft">Lançamentos</dt>
                        <dd>
                          <ResumoLancamentos itens={lancamentosDestino} />
                        </dd>
                      </div>
                    </dl>
                  </div>
                )}
              </div>
            )}
            <ListaEfeitos curta />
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
          <AvisoEstado estado={estado} variante={variante} />
          {!semDestino && <CartaoDestino />}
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

function TelaFila({
  tema,
  variante,
  estado,
}: {
  tema: Tema
  variante: Variante
  estado: EstadoJanela
}) {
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
          variante={variante}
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

function TelaChamado({
  tema,
  children,
  acaoMesclar = true,
}: {
  tema: Tema
  children?: ReactNode
  acaoMesclar?: boolean
}) {
  return (
    <Shell tema={tema}>
      <Topbar
        back={{ to: '/chamados', label: 'Voltar aos chamados' }}
        breadcrumb={`Chamados · ${setor} · ${protocoloNovo}`}
        title={contato}
        subtitle={<p className="caption text-ink-soft">{organizacao}</p>}
        action={
          <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
            {acaoMesclar && (
              <Button variant="outline">
                <MessagesSquare strokeWidth={1.7} aria-hidden />
                Mesclar em encerrado
              </Button>
            )}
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
          <span className="caption text-ink-faint">
            {item.responsavel} · {plural(item.lancamentos, 'lançamento', 'lançamentos')}
          </span>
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
                  <Button variant="ghost">Cancelar</Button>
                  <Button onClick={() => setEtapa('pergunta')}>Continuar</Button>
                </DialogFooter>
              </>
            ) : (
              <>
                <DialogHeader>
                  <DialogTitle>Editar as resoluções?</DialogTitle>
                  <DialogDescription>
                    O atendimento {escolhidoItem.protocolo} tem{' '}
                    {plural(escolhidoItem.lancamentos, 'lançamento', 'lançamentos')}. Você pode
                    editar as resoluções antes de mesclar; a quantidade de lançamentos não muda.
                  </DialogDescription>
                </DialogHeader>
                <div className="flex flex-col gap-3 px-5 py-[18px]">
                  <CartaoDestino compacto />
                  <div className="flex flex-col gap-1.5 rounded-(--radius-9) bg-surface-2 px-3 py-2.5">
                    <p className="body-strong">O que você pode editar</p>
                    <p className="caption text-ink-soft">
                      As resoluções dos lançamentos deste atendimento. Os já lançados no 4R não são
                      reenviados; os que ainda vão ser lançados usam o texto novo.
                    </p>
                    <p className="caption text-ink-faint">
                      Você pode editar mesmo sem ter sido o responsável pelo atendimento anterior. A
                      auditoria registra quem alterou, quando e os valores anteriores.
                    </p>
                  </div>
                </div>
                <DialogFooter className="flex-wrap">
                  <Button variant="ghost" onClick={() => setEtapa('lista')}>
                    Voltar
                  </Button>
                  <span className="flex-1" />
                  <Button variant="outline" onClick={() => trocarParam('tela', 'resultado')}>
                    Mesclar sem editar
                  </Button>
                  <Button onClick={() => trocarParam('tela', 'resolucoes')}>
                    Editar resoluções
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

// --- edição das resoluções (tela 2) ---------------------------------------

function ResumoEdicao({ marcados, total }: { marcados: number; total: number }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge tone="neutral">{total - marcados} mantidas</Badge>
      <Badge tone="warning">{marcados} em edição</Badge>
      <span className="caption text-ink-faint">A quantidade de lançamentos não muda.</span>
    </div>
  )
}

function CabecalhoLancamento({ item, indice }: { item: Lancamento; indice: number }) {
  const info = estadoInfo[item.estado]
  const Icone = info.icone
  return (
    <div className="flex flex-wrap items-center gap-2">
      <p className="label text-ink-soft">Lançamento {indice + 1}</p>
      <Badge variant="tag">{item.modulo}</Badge>
      <Badge tone={info.tone}>
        <Icone strokeWidth={1.7} className="size-3" aria-hidden />
        {info.rotulo}
      </Badge>
    </div>
  )
}

function NotaEstadoLancamento({ item }: { item: Lancamento }) {
  if (item.estado === 'lancado') {
    return (
      <p className="caption text-ink-soft">
        Já lançado no 4R (nº <span className="mono-num">{item.numero}</span>). A edição não é
        reenviada.
      </p>
    )
  }
  if (item.estado === 'erro') {
    return (
      <p className="caption text-ink-soft">
        Com erro: {item.motivo} A edição vale para a próxima tentativa, se ela acontecer.
      </p>
    )
  }
  return <p className="caption text-ink-soft">A lançar. A edição vale para este envio.</p>
}

function EditorResolucao({
  item,
  valor,
  onChange,
}: {
  item: Lancamento
  valor: string
  onChange: (valor: string) => void
}) {
  return (
    <Field>
      <FieldLabel htmlFor={`resolucao-${item.id}`}>Resolução</FieldLabel>
      <Textarea
        id={`resolucao-${item.id}`}
        rows={2}
        value={valor}
        onChange={(event) => onChange(event.target.value)}
      />
      <FieldDescription>
        {item.modulo} · {item.assunto}
      </FieldDescription>
    </Field>
  )
}

function AvisoEdicao() {
  return (
    <div className="flex flex-col gap-1 rounded-(--radius-9) bg-surface-2 px-3 py-2.5">
      <p className="caption text-ink-soft">
        Você pode editar mesmo sem ter sido o responsável pelo atendimento anterior. A auditoria
        registra quem alterou, quando e os valores anteriores.
      </p>
      <p className="caption text-ink-faint">
        Nada é reenviado ao 4R e o cliente não recebe mensagem. Os lançamentos continuam os mesmos.
      </p>
    </div>
  )
}

function JanelaResolucoes({
  variante,
  marcados,
  onMudarMarcado,
  valores,
  onMudarValor,
  etapa,
  onEtapa,
  selecionado,
  onSelecionar,
  onCancelar,
  onMesclar,
}: {
  variante: Variante
  marcados: Set<number>
  onMudarMarcado: (id: number, marcado: boolean) => void
  valores: Record<number, string>
  onMudarValor: (id: number, valor: string) => void
  etapa: EtapaResolucoes
  onEtapa: (etapa: EtapaResolucoes) => void
  selecionado: number
  onSelecionar: (id: number) => void
  onCancelar: () => void
  onMesclar: () => void
}) {
  const total = lancamentosDestino.length
  const n = marcados.size
  const titulo =
    etapa === 'confirmar' ? 'Confirmar a mesclagem' : 'Editar resoluções do atendimento'

  return (
    <Dialog
      open
      onOpenChange={(aberto) => {
        if (!aberto) onCancelar()
      }}
    >
      <DialogContent style={{ width: 'min(720px, 92vw)' }}>
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          <DialogDescription>
            {etapa === 'confirmar'
              ? 'Confira o que vai mudar antes de mesclar. A ação não pode ser desfeita.'
              : 'Escolha as resoluções que quer editar. A quantidade de lançamentos não muda, e os que já foram lançados não são reenviados.'}
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 py-[18px]">
          <div className="flex flex-wrap items-center gap-2 rounded-(--radius-9) border border-line bg-card px-3 py-2">
            <span className="caption text-ink-soft">Destino</span>
            <span className="mono-num body-strong">{destino.protocolo}</span>
            <span className="mono-num caption text-ink-soft">{destino.encerradoEm}</span>
            <span className="ml-auto">
              <Badge tone="success">Encerrado</Badge>
            </span>
          </div>

          {etapa === 'confirmar' ? (
            <>
              <div className="flex flex-col gap-2 rounded-(--radius-9) border border-line bg-card px-3 py-2.5">
                <p className="body-strong">
                  {plural(total, 'lançamento preservado', 'lançamentos preservados')}
                </p>
                <ResumoLancamentos itens={lancamentosDestino} />
                <p className="caption text-ink-soft">
                  {n > 0
                    ? `${plural(n, 'resolução editada', 'resoluções editadas')}:`
                    : 'Nenhuma resolução será editada.'}
                </p>
                {lancamentosDestino
                  .filter((item) => marcados.has(item.id))
                  .map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col gap-0.5 rounded-(--radius-7) bg-surface-2 px-2.5 py-2"
                    >
                      <span className="caption flex items-center gap-1.5 text-ink-soft">
                        <Badge variant="tag">{item.modulo}</Badge>
                        {item.assunto}
                      </span>
                      <span className="caption text-ink-faint">Antes: {item.resolucao}</span>
                      <span className="caption text-ink">Depois: {valores[item.id]}</span>
                    </div>
                  ))}
              </div>
              <ListaEfeitos />
              <p className="caption text-ink-soft">
                A auditoria registra quem alterou, quando e os valores anteriores.
              </p>
            </>
          ) : (
            <>
              {variante !== 'C' && <ResumoEdicao marcados={n} total={total} />}
              {variante === 'A' && (
                <div className="flex flex-col gap-2">
                  {lancamentosDestino.map((item, indice) => {
                    const marcado = marcados.has(item.id)
                    return (
                      <section
                        key={item.id}
                        aria-label={`Lançamento ${indice + 1}`}
                        className={cn(
                          'flex flex-col gap-2 rounded-(--radius-9) border px-3 py-2.5',
                          marcado ? 'border-primary bg-accent-soft/30' : 'border-line bg-card',
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <CabecalhoLancamento item={item} indice={indice} />
                          <label className="flex cursor-pointer items-center gap-1.5">
                            <Checkbox
                              checked={marcado}
                              onCheckedChange={(v) => onMudarMarcado(item.id, v === true)}
                            />
                            <span className="label text-ink-soft">Editar</span>
                          </label>
                        </div>
                        {marcado ? (
                          <EditorResolucao
                            item={item}
                            valor={valores[item.id]}
                            onChange={(valor) => onMudarValor(item.id, valor)}
                          />
                        ) : (
                          <p className="body whitespace-pre-wrap break-words">{item.resolucao}</p>
                        )}
                        <NotaEstadoLancamento item={item} />
                      </section>
                    )
                  })}
                </div>
              )}
              {variante === 'B' && (
                <div className="flex flex-col gap-2">
                  {lancamentosDestino.map((item, indice) => {
                    const editando = marcados.has(item.id)
                    return (
                      <section
                        key={item.id}
                        aria-label={`Lançamento ${indice + 1}`}
                        className={cn(
                          'flex flex-col gap-2 rounded-(--radius-9) border px-3 py-2.5',
                          editando ? 'border-primary bg-accent-soft/30' : 'border-line bg-card',
                        )}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <CabecalhoLancamento item={item} indice={indice} />
                          <div className="flex items-center gap-1">
                            <Button
                              size="sm"
                              variant={editando ? 'outline' : 'default'}
                              aria-pressed={!editando}
                              onClick={() => onMudarMarcado(item.id, false)}
                            >
                              Manter
                            </Button>
                            <Button
                              size="sm"
                              variant={editando ? 'default' : 'outline'}
                              aria-pressed={editando}
                              onClick={() => onMudarMarcado(item.id, true)}
                            >
                              Editar
                            </Button>
                          </div>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2">
                          <div>
                            <p className="label text-ink-soft">Assunto</p>
                            <p className="body break-words">{item.assunto}</p>
                          </div>
                          <div className="flex flex-col gap-0.5">
                            <p className="label text-ink-soft">Resolução atual</p>
                            <p className="caption whitespace-pre-wrap break-words">
                              {item.resolucao}
                            </p>
                          </div>
                        </div>
                        {editando && (
                          <EditorResolucao
                            item={item}
                            valor={valores[item.id]}
                            onChange={(valor) => onMudarValor(item.id, valor)}
                          />
                        )}
                        <NotaEstadoLancamento item={item} />
                      </section>
                    )
                  })}
                </div>
              )}
              {variante === 'C' && (
                <>
                  <div className="flex items-center gap-1.5">
                    <span className="caption whitespace-nowrap text-ink-faint">
                      Passo 2 de 3 · Resoluções
                    </span>
                    <span className="ml-auto">
                      <ResumoEdicao marcados={n} total={total} />
                    </span>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-[210px_minmax(0,1fr)]">
                    <div className="flex flex-col gap-1.5">
                      {lancamentosDestino.map((item, indice) => {
                        const editando = marcados.has(item.id)
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => onSelecionar(item.id)}
                            className={cn(
                              'flex flex-col gap-1 rounded-(--radius-7) border px-2.5 py-2 text-left',
                              selecionado === item.id
                                ? 'border-primary bg-accent-soft/40'
                                : 'border-line bg-card',
                            )}
                          >
                            <span className="flex items-center gap-1.5">
                              <span className="label text-ink-soft">Lançamento {indice + 1}</span>
                              <span className="ml-auto">
                                {editando ? (
                                  <Badge tone="warning">Editar</Badge>
                                ) : (
                                  <Badge tone="neutral">Manter</Badge>
                                )}
                              </span>
                            </span>
                            <span className="caption break-words text-ink">{item.assunto}</span>
                            <span className="caption text-ink-faint">{item.modulo}</span>
                          </button>
                        )
                      })}
                    </div>
                    <div className="flex flex-col gap-2.5 rounded-(--radius-9) border border-line bg-card px-3 py-2.5">
                      {(() => {
                        const item =
                          lancamentosDestino.find((i) => i.id === selecionado) ??
                          lancamentosDestino[0]
                        const editando = marcados.has(item.id)
                        return (
                          <>
                            <CabecalhoLancamento
                              item={item}
                              indice={lancamentosDestino.indexOf(item)}
                            />
                            <div>
                              <p className="label text-ink-soft">Assunto</p>
                              <p className="body break-words">{item.assunto}</p>
                            </div>
                            {editando ? (
                              <EditorResolucao
                                item={item}
                                valor={valores[item.id]}
                                onChange={(valor) => onMudarValor(item.id, valor)}
                              />
                            ) : (
                              <div>
                                <p className="label text-ink-soft">Resolução</p>
                                <p className="caption whitespace-pre-wrap break-words">
                                  {item.resolucao}
                                </p>
                              </div>
                            )}
                            <label className="flex cursor-pointer items-center gap-1.5">
                              <Checkbox
                                checked={editando}
                                onCheckedChange={(v) => onMudarMarcado(item.id, v === true)}
                              />
                              <span className="label text-ink-soft">Editar esta resolução</span>
                            </label>
                            <NotaEstadoLancamento item={item} />
                          </>
                        )
                      })()}
                    </div>
                  </div>
                </>
              )}
              <AvisoEdicao />
            </>
          )}
        </div>

        <DialogFooter className="flex-wrap">
          <Button
            variant="ghost"
            onClick={etapa === 'confirmar' ? () => onEtapa('editar') : onCancelar}
          >
            {etapa === 'confirmar' ? 'Voltar' : 'Cancelar'}
          </Button>
          <span className="flex-1" />
          {etapa === 'confirmar' ? (
            <Button onClick={onMesclar}>
              <MessagesSquare strokeWidth={1.7} aria-hidden />
              {n > 0 ? `Mesclar com ${plural(n, 'edição', 'edições')}` : 'Mesclar sem editar'}
            </Button>
          ) : (
            <>
              <Button variant="outline" onClick={onMesclar}>
                Mesclar sem editar
              </Button>
              {variante === 'C' ? (
                <Button onClick={() => onEtapa('confirmar')}>Continuar</Button>
              ) : (
                <Button disabled={n === 0} onClick={onMesclar}>
                  <MessagesSquare strokeWidth={1.7} aria-hidden />
                  {n > 0
                    ? `Mesclar e editar ${plural(n, 'resolução', 'resoluções')}`
                    : 'Escolha uma resolução'}
                </Button>
              )}
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function TelaResolucoes({
  tema,
  variante,
  etapaInicial,
}: {
  tema: Tema
  variante: Variante
  etapaInicial: EtapaResolucoes
}) {
  const [marcados, setMarcados] = useState<Set<number>>(() => new Set([3]))
  const [valores, setValores] = useState<Record<number, string>>(() =>
    Object.fromEntries(
      lancamentosDestino.map((item) => [
        item.id,
        etapaInicial === 'confirmar' && item.id === 3
          ? `${item.resolucao} Confirmado com a Secretaria de Tributos.`
          : item.resolucao,
      ]),
    ),
  )
  const [etapa, setEtapa] = useState<EtapaResolucoes>(etapaInicial)
  const [selecionado, setSelecionado] = useState(3)
  const mudarMarcado = (id: number, marcado: boolean) => {
    setMarcados((atuais) => {
      const proximo = new Set(atuais)
      if (marcado) proximo.add(id)
      else proximo.delete(id)
      return proximo
    })
  }
  return (
    <TelaChamado tema={tema}>
      <JanelaResolucoes
        variante={variante}
        marcados={marcados}
        onMudarMarcado={mudarMarcado}
        valores={valores}
        onMudarValor={(id, valor) => setValores((atuais) => ({ ...atuais, [id]: valor }))}
        etapa={etapa}
        onEtapa={setEtapa}
        selecionado={selecionado}
        onSelecionar={setSelecionado}
        onCancelar={() => trocarParam('tela', 'destino')}
        onMesclar={() => trocarParam('tela', 'resultado')}
      />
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
                <ResumoLancamentos itens={lancamentosDestino} />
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
const varianteInicial = (params.get('variante') ?? 'A') as Variante
const estadoInicial = (params.get('estado') ?? 'ok') as EstadoJanela
const etapaInicial = (params.get('etapa') ?? 'editar') as EtapaResolucoes
const temaInicial = (params.get('tema') ?? 'claro') as Tema
const captura = params.get('captura') === '1'

const nomesTela: Record<Tela, string> = {
  fila: 'Fila e janela do ×',
  destino: 'Mesclar depois de assumir',
  resolucoes: 'Editar resoluções',
  resultado: 'Resultado da mesclagem',
}

const nomesVariante: Record<Variante, string> = {
  A: 'A (cartão do destino)',
  B: 'B (duas opções lado a lado)',
  C: 'C (resumo compacto + detalhes)',
}

const nomesEstado: Record<EstadoJanela, string> = {
  ok: 'Com o último encerrado',
  'sem-destino': 'Sem encerrado',
  enviando: 'Destino sendo enviado ao 4R',
  'outro-encerrado': 'Outro encerrado com a janela aberta',
  cancelar: 'Confirmar cancelamento',
}

function trocarParam(chave: string, valor: string) {
  const url = new URL(window.location.href)
  if (valor) url.searchParams.set(chave, valor)
  else url.searchParams.delete(chave)
  window.location.href = url.toString()
}

export default function Prototype653() {
  const [tema] = useState<Tema>(temaInicial)

  useEffect(() => {
    document.documentElement.dataset.theme = tema === 'escuro' ? 'dark' : 'light'
  }, [tema])

  return (
    <>
      {telaInicial === 'fila' && (
        <TelaFila tema={tema} variante={varianteInicial} estado={estadoInicial} />
      )}
      {telaInicial === 'destino' && <TelaDestino tema={tema} />}
      {telaInicial === 'resolucoes' && (
        <TelaResolucoes tema={tema} variante={varianteInicial} etapaInicial={etapaInicial} />
      )}
      {telaInicial === 'resultado' && <TelaResultado tema={tema} />}

      {!captura && (
        <div className="fixed bottom-3 left-1/2 z-[60] flex max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-lg border border-line bg-card p-2 text-xs shadow-lg">
          <strong>Protótipo #653</strong>
          <label className="flex items-center gap-1">
            Tela
            <select
              aria-label="Tela"
              className="rounded-(--radius-7) border border-line bg-card px-1.5 py-1"
              value={telaInicial}
              onChange={(event) => trocarParam('tela', event.target.value)}
            >
              {(Object.keys(nomesTela) as Tela[]).map((chave) => (
                <option key={chave} value={chave}>
                  {nomesTela[chave]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1">
            Variante
            <select
              aria-label="Variante"
              className="rounded-(--radius-7) border border-line bg-card px-1.5 py-1"
              value={varianteInicial}
              onChange={(event) => trocarParam('variante', event.target.value)}
            >
              {(Object.keys(nomesVariante) as Variante[]).map((chave) => (
                <option key={chave} value={chave}>
                  {nomesVariante[chave]}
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
              onChange={(event) => trocarParam('estado', event.target.value)}
            >
              {(Object.keys(nomesEstado) as EstadoJanela[]).map((chave) => (
                <option key={chave} value={chave}>
                  {nomesEstado[chave]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1">
            Tema
            <select
              aria-label="Tema"
              className="rounded-(--radius-7) border border-line bg-card px-1.5 py-1"
              value={temaInicial}
              onChange={(event) => trocarParam('tema', event.target.value)}
            >
              <option value="claro">Claro</option>
              <option value="escuro">Escuro</option>
            </select>
          </label>
          <span className="basis-full text-center text-ink-faint">
            {telaInicial === 'fila'
              ? 'O × mostra o último encerrado e oferece mesclar ou cancelar. Sem destino, só cancelar.'
              : telaInicial === 'destino'
                ? 'Depois de assumir, o responsável escolhe entre os encerrados e decide se edita as resoluções.'
                : telaInicial === 'resolucoes'
                  ? 'Escolha as resoluções. A quantidade de lançamentos não muda e nada é reenviado ao 4R.'
                  : 'O destino continua encerrado, com a conversa incorporada e o fim atualizado.'}
          </span>
        </div>
      )}
    </>
  )
}
