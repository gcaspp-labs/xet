// PROTÓTIPO #652 — descartável, não vai para a main.
// Um chamado com vários lançamentos no 4R: adicionar, remover e preencher no encerramento
// e no registro por telefone; consultar todos na ficha, com situação e Tentar de novo
// individuais; corrigir sem reenviar os já lançados; contagens no lote manual.
// Telas e estados: /atendimentos?prototype=652&tela=ficha|encerrar|telefone|corrigir|lote
//   &cenario=misto|todos|enviando&perfil=supervisor|administrador|atendente&pausa=0|1
//   &lancamentos=1|2|3&validar=0|1&mesclar=0|1&dialogo=0|1&tema=claro|escuro&captura=1
// Dados fictícios (o repositório é público).
import {
  Bell,
  BookUser,
  Boxes,
  Building2,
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
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  SendHorizontal,
  Tags,
  Trash2,
} from 'lucide-react'
import { type CSSProperties, type ReactNode, useEffect, useState } from 'react'
import symbol from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo.svg'
import symbolDark from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo-escuro.svg'
import { FormDialog } from '@/components/FormDialog'
import { MatchLine } from '@/components/SearchMatch'
import { SearchBox } from '@/components/SearchBox'
import { Topbar } from '@/components/Topbar'
import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
} from '@/components/ui/autocomplete'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { normalizeSearch } from '@/lib/format'
import { cn } from '@/lib/utils'

type Tela = 'ficha' | 'encerrar' | 'telefone' | 'corrigir' | 'lote' | 'lista'
type Cenario = 'misto' | 'todos' | 'enviando'
type Perfil = 'supervisor' | 'administrador' | 'atendente'
type Tema = 'claro' | 'escuro'
type Estado = 'lancado' | 'a_lancar' | 'enviando' | 'erro'

// --- dados fictícios -------------------------------------------------------

const protocolo = '2026-000391'
const contato = 'Maria Oliveira'
const organizacao = 'Prefeitura de Hortolândia — Hortolândia'
const setor = 'Suporte Sistemas'
const atendente = 'Ana Paula Souza'

const modulos = ['Protocolo', 'Financeiro', 'Tributos']
const assuntos = [
  'Erro ao emitir boleto no portal',
  'Segunda via de boleto não gerada',
  'Isenção de IPTU não aplicada',
  'Certidão negativa não emitida',
  'Acesso ao portal bloqueado',
]
const sugestoes: Record<string, { modulo: string; assunto: string; solucao: string }[]> = {
  'Erro ao emitir boleto no portal': [
    {
      modulo: 'Protocolo',
      assunto: 'Erro ao emitir boleto no portal',
      solucao: 'Portal normalizado. Orientada a emitir as guias de novo; confirmado que deu certo.',
    },
  ],
  'Segunda via de boleto não gerada': [
    {
      modulo: 'Financeiro',
      assunto: 'Segunda via de boleto não gerada',
      solucao: 'Guia reemitida e enviada por e-mail ao contato.',
    },
  ],
  'Isenção de IPTU não aplicada': [
    {
      modulo: 'Tributos',
      assunto: 'Isenção de IPTU não aplicada',
      solucao: 'Cadastro do imóvel ajustado; isenção passa a valer no próximo exercício.',
    },
  ],
}

type FormLancamento = {
  modulo: string
  assunto: string
  resolucao: string
}

const preenchidos: FormLancamento[] = [
  {
    modulo: 'Protocolo',
    assunto: 'Erro ao emitir boleto no portal',
    resolucao: 'Portal normalizado. Orientada a emitir as guias de novo; confirmado que deu certo.',
  },
  {
    modulo: 'Financeiro',
    assunto: 'Segunda via de boleto não gerada',
    resolucao: 'Guia reemitida e enviada por e-mail ao contato.',
  },
  {
    modulo: 'Tributos',
    assunto: 'Isenção de IPTU não aplicada',
    resolucao: 'Cadastro do imóvel ajustado; isenção passa a valer no próximo exercício.',
  },
]

const vazio = (): FormLancamento => ({ modulo: '', assunto: '', resolucao: '' })

function iniciais(qtd: number, validar: boolean): FormLancamento[] {
  const total = Math.max(1, qtd)
  // O formulário abre com um lançamento em branco; os demais entram preenchidos para a captura
  // dos estados de edição.
  if (total === 1) return [{ ...vazio(), modulo: 'Protocolo' }]
  const lista = preenchidos.slice(0, total).map((item) => ({ ...item }))
  while (lista.length < total) lista.push(vazio())
  if (validar && lista.length > 0) {
    lista[lista.length - 1] = { ...lista[lista.length - 1], resolucao: '' }
  }
  return lista
}

type Lancamento = {
  id: number
  modulo: string
  assunto: string
  resolucao: string
  estado: Estado
  numero?: string
  em?: string
  motivo?: string
  tentativas?: number
}

const fichaMista: Lancamento[] = [
  {
    id: 1,
    modulo: 'Protocolo',
    assunto: 'Erro ao emitir boleto no portal',
    resolucao: 'Portal normalizado. Orientada a emitir as guias de novo; confirmado que deu certo.',
    estado: 'lancado',
    numero: '004821',
    em: '03/12/2026 14:12',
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
    tentativas: 2,
  },
]

const fichaTodos: Lancamento[] = fichaMista.map((item, index) => ({
  ...item,
  estado: 'lancado',
  numero: item.numero ?? `00482${index + 2}`,
  em: item.em ?? '03/12/2026 14:2' + (index + 2),
  motivo: undefined,
  tentativas: undefined,
}))

const fichaEnviando: Lancamento[] = fichaMista.map((item, index) =>
  index === 1 ? { ...item, estado: 'enviando' } : item,
)

function fichaDoCenario(cenario: Cenario): Lancamento[] {
  if (cenario === 'todos') return fichaTodos.map((item) => ({ ...item }))
  if (cenario === 'enviando') return fichaEnviando.map((item) => ({ ...item }))
  return fichaMista.map((item) => ({ ...item }))
}

const avisoPausado =
  'O lançamento está pausado por falhas seguidas. Retome em Configurações › Sistema legado.'

const estadoInfo: Record<
  Estado,
  { rotulo: string; tone: 'success' | 'danger' | 'neutral' | 'warning'; icone: typeof CircleCheck }
> = {
  lancado: { rotulo: 'Lançado', tone: 'success', icone: CircleCheck },
  a_lancar: { rotulo: 'A lançar', tone: 'neutral', icone: Clock },
  enviando: { rotulo: 'Enviando', tone: 'warning', icone: SendHorizontal },
  erro: { rotulo: 'Erro', tone: 'danger', icone: CircleAlert },
}

const conversa = [
  {
    id: 'm1',
    de: 'Maria Oliveira',
    as: '10:22',
    texto: 'Bom dia! Não consigo emitir o boleto deste mês pelo portal.',
  },
  {
    id: 'm2',
    de: atendente,
    as: '10:24',
    texto: 'Bom dia, Maria! O que aparece na tela quando você tenta emitir?',
  },
  {
    id: 'm3',
    de: 'Maria Oliveira',
    as: '10:26',
    texto:
      'Aparece “Serviço indisponível”. Já tentei pelo celular e pelo computador da secretaria.',
  },
  {
    id: 'm4',
    de: atendente,
    as: '10:31',
    texto:
      'Obrigada. O portal voltou a responder agora há pouco; pode tentar de novo e me confirmar?',
  },
  {
    id: 'm5',
    de: 'Maria Oliveira',
    as: '10:58',
    texto:
      'Deu certo emiti as guias. Também preciso da segunda via do mês passado e da isenção do IPTU.',
  },
  {
    id: 'm6',
    de: atendente,
    as: '11:01',
    texto: 'Vou registrar os três assuntos separados no encerramento. Já te passo os protocolos.',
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

// Contagem por situação, quando a situação é visível (supervisor e administrador).
function ResumoLancamentos({ lancamentos }: { lancamentos: Lancamento[] }) {
  const por = (estado: Estado) => lancamentos.filter((item) => item.estado === estado).length
  const partes = [
    { n: por('lancado'), rotulo: 'lançado', tone: 'success' as const },
    { n: por('a_lancar'), rotulo: 'a lançar', tone: 'neutral' as const },
    { n: por('enviando'), rotulo: 'enviando', tone: 'warning' as const },
    { n: por('erro'), rotulo: 'com erro', tone: 'danger' as const },
  ].filter((item) => item.n > 0)
  return (
    <section
      aria-label="Lançamentos no 4R"
      className="flex flex-col gap-2 rounded-(--radius-9) border border-line-soft bg-surface-2 px-3 py-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="body-strong">Lançamentos no 4R</p>
        <p className="caption text-ink-soft">
          {plural(lancamentos.length, 'lançamento', 'lançamentos')}
        </p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {partes.map((parte) => (
          <Badge key={parte.rotulo} tone={parte.tone}>
            {parte.n} {parte.rotulo}
          </Badge>
        ))}
      </div>
    </section>
  )
}

// --- casca do app ----------------------------------------------------------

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
      {item('Atendimentos', ClipboardCheck, true)}
      {item('Chamados', MessagesSquare)}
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

function Shell({ tema, children }: { tema: Tema; children: ReactNode }) {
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

function Conversa() {
  return (
    <Card role="region" aria-label="Conversa" className="flex min-h-0 flex-col">
      <div className="flex-1 overflow-y-auto px-4 py-4">
        <ol className="flex flex-col gap-2">
          {conversa.map((entrada) => {
            const minha = entrada.de !== 'Maria Oliveira'
            return (
              <li
                key={entrada.id}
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
      </div>
      <div
        role="status"
        className="caption flex items-center gap-2 border-t border-line-soft bg-muted px-4 py-3 text-ink-soft"
      >
        <Lock strokeWidth={1.7} className="size-[15px] shrink-0" aria-hidden />
        <span>
          <span className="font-medium text-foreground">Só leitura.</span> Encerrado em{' '}
          <span className="mono-num">03/12/2026 11:02</span> por {atendente}.
        </span>
      </div>
    </Card>
  )
}

function TelaChamadoBase({ tema, children }: { tema: Tema; children?: ReactNode }) {
  return (
    <Shell tema={tema}>
      <Topbar
        back={{ to: '/atendimentos', label: 'Voltar à lista' }}
        breadcrumb={`${setor} · ${protocolo}`}
        title={contato}
        subtitle={<p className="caption text-ink-soft">{organizacao}</p>}
        action={<Button>Encerrar</Button>}
      />
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,3fr)_minmax(0,2fr)] gap-4 px-4 py-4 md:px-[30px] md:py-[30px] lg:grid-cols-[minmax(0,1fr)_380px] lg:grid-rows-[minmax(0,1fr)]">
        <Conversa />
        <Card className="min-h-0">
          <CardHeader>
            <CardTitle>Atendimento</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <p className="caption text-ink-soft">
              O formulário de encerramento abre por cima desta tela.
            </p>
          </CardContent>
        </Card>
      </div>
      {children}
    </Shell>
  )
}

// --- campo de assunto com sugestões ---------------------------------------

function CampoAssunto({
  id,
  valor,
  onChange,
  invalido,
  modulo,
}: {
  id: string
  valor: string
  onChange: (valor: string) => void
  invalido: boolean
  modulo: string
}) {
  const [aberto, setAberto] = useState(false)
  const doModulo = assuntos.filter((item) =>
    sugestoes[item]?.some((sugestao) => sugestao.modulo === modulo),
  )
  const digitado = normalizeSearch(valor.trim())
  const encontrados = doModulo.filter((item) => normalizeSearch(item).includes(digitado))
  return (
    <Autocomplete
      items={doModulo}
      filteredItems={encontrados}
      value={valor}
      onValueChange={onChange}
      open={aberto && encontrados.length > 0}
      onOpenChange={setAberto}
    >
      <AutocompleteInput
        id={id}
        value={valor}
        onChange={(event) => onChange(event.target.value)}
        maxLength={500}
        placeholder="Assunto do lançamento"
        aria-invalid={invalido ? true : undefined}
      />
      <AutocompleteContent>
        <AutocompleteList>
          {(nome: string) => (
            <AutocompleteItem key={nome} value={nome}>
              <span className="min-w-0 flex-1 break-words">{nome}</span>
            </AutocompleteItem>
          )}
        </AutocompleteList>
      </AutocompleteContent>
    </Autocomplete>
  )
}

function solucoesDo(modulo: string, assunto: string) {
  const lista = sugestoes[assunto] ?? []
  return lista.filter((item) => item.modulo === modulo)
}

// --- um lançamento no formulário ------------------------------------------

function LancamentoForm({
  indice,
  total,
  valor,
  onChange,
  onRemove,
  validar,
  modo,
  estado,
}: {
  indice: number
  total: number
  valor: FormLancamento
  onChange: (campo: keyof FormLancamento, texto: string) => void
  onRemove?: () => void
  validar: boolean
  modo: 'encerrar' | 'telefone' | 'corrigir'
  estado?: Estado
}) {
  const erros = {
    modulo: !valor.modulo ? 'Escolha o módulo.' : undefined,
    assunto: !valor.assunto.trim() ? 'Informe o assunto.' : undefined,
    resolucao: !valor.resolucao.trim() ? 'Informe a resolução.' : undefined,
  }
  const solucoes = solucoesDo(valor.modulo, valor.assunto)
  const numero = indice + 1
  const info = estado ? estadoInfo[estado] : null
  return (
    <section
      aria-label={`Lançamento ${numero}`}
      className="flex flex-col rounded-(--radius-9) border border-line bg-card"
    >
      <header className="flex flex-wrap items-center gap-2 border-b border-line-soft px-3 py-2">
        <p className="label text-ink-soft">Lançamento {numero}</p>
        {valor.modulo && <Badge variant="tag">{valor.modulo}</Badge>}
        {modo !== 'corrigir' && total > 1 && onRemove && (
          <Button type="button" variant="ghost" size="sm" className="ml-auto" onClick={onRemove}>
            <Trash2 strokeWidth={1.7} aria-hidden />
            Remover
          </Button>
        )}
        {modo === 'corrigir' && info && (
          <span className="ml-auto">
            <Badge tone={info.tone}>{info.rotulo}</Badge>
          </span>
        )}
      </header>
      <div className="flex flex-col gap-3 px-3 py-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field data-invalid={validar && !!erros.modulo}>
            <FieldLabel htmlFor={`modulo-${numero}`}>Módulo</FieldLabel>
            <Select
              items={modulos.map((modulo) => ({ value: modulo, label: modulo }))}
              value={valor.modulo || null}
              onValueChange={(modulo) => modulo && onChange('modulo', modulo as string)}
            >
              <SelectTrigger
                id={`modulo-${numero}`}
                className="w-full"
                aria-invalid={validar && erros.modulo ? true : undefined}
              >
                <SelectValue placeholder="Selecione o módulo" />
              </SelectTrigger>
              <SelectContent>
                {modulos.map((modulo) => (
                  <SelectItem key={modulo} value={modulo}>
                    {modulo}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {validar && <FieldError errors={[{ message: erros.modulo }]} />}
          </Field>
          <Field data-invalid={validar && !!erros.assunto}>
            <FieldLabel htmlFor={`assunto-${numero}`}>Assunto</FieldLabel>
            <CampoAssunto
              id={`assunto-${numero}`}
              valor={valor.assunto}
              onChange={(texto) => onChange('assunto', texto)}
              invalido={validar && !!erros.assunto}
              modulo={valor.modulo}
            />
            {validar && <FieldError errors={[{ message: erros.assunto }]} />}
          </Field>
        </div>
        <Field data-invalid={validar && !!erros.resolucao}>
          <FieldLabel htmlFor={`resolucao-${numero}`}>Resolução</FieldLabel>
          <Textarea
            id={`resolucao-${numero}`}
            rows={2}
            value={valor.resolucao}
            onChange={(event) => onChange('resolucao', event.target.value)}
            placeholder="O que foi resolvido neste lançamento"
            aria-invalid={validar && erros.resolucao ? true : undefined}
          />
          {validar && <FieldError errors={[{ message: erros.resolucao }]} />}
        </Field>
        {solucoes.length > 0 && (
          <Field>
            <FieldLabel htmlFor={`solucao-${numero}`}>Soluções sugeridas</FieldLabel>
            <Select
              items={solucoes.map((item) => ({ value: item.solucao, label: item.solucao }))}
              value={null}
              onValueChange={(solucao) => solucao && onChange('resolucao', solucao as string)}
            >
              <SelectTrigger id={`solucao-${numero}`} className="w-full">
                <SelectValue placeholder="Escolha para preencher a resolução" />
              </SelectTrigger>
              <SelectContent>
                {solucoes.map((item) => (
                  <SelectItem key={item.solucao} value={item.solucao}>
                    <span className="line-clamp-3 min-w-0 flex-1 break-words whitespace-normal">
                      {item.solucao}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        )}
        {modo === 'corrigir' && estado === 'lancado' && (
          <p className="caption text-ink-soft">
            Já lançado no 4R. A correção não é reenviada para este lançamento.
          </p>
        )}
        {modo === 'corrigir' && estado === 'erro' && (
          <p className="caption text-ink-soft">
            Com erro. A correção vale para a próxima tentativa, se ela acontecer.
          </p>
        )}
        {modo === 'corrigir' && estado === 'a_lancar' && (
          <p className="caption text-ink-soft">A lançar. A correção vale para este envio.</p>
        )}
      </div>
    </section>
  )
}

// Campos comuns ao chamado: órgão e horários valem para todos os lançamentos.
function DadosComuns({ inicio, fim }: { inicio: string; fim: string }) {
  return (
    <>
      <div className="flex items-center gap-3 pt-1">
        <span className="overline text-ink-faint">Dados do atendimento</span>
        <span className="h-px flex-1 bg-line-soft" />
      </div>
      <p className="caption text-ink-faint">
        Órgão e horários são comuns aos lançamentos; cada um leva o seu módulo, assunto e resolução.
      </p>
      <Field>
        <FieldLabel htmlFor="orgao">Órgão</FieldLabel>
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <Input id="orgao" value={organizacao} readOnly />
          </div>
          <Button type="button" variant="outline" aria-label="Trocar o órgão do atendimento">
            Trocar
          </Button>
        </div>
        <FieldDescription>
          Trocar o órgão vale para todos os lançamentos deste chamado.
        </FieldDescription>
      </Field>
      <div className="grid gap-[15px] sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor="inicio">Início</FieldLabel>
          <Input id="inicio" type="datetime-local" className="mono-num" defaultValue={inicio} />
        </Field>
        <Field>
          <FieldLabel htmlFor="fim">Fim</FieldLabel>
          <Input id="fim" type="datetime-local" className="mono-num" defaultValue={fim} />
        </Field>
      </div>
    </>
  )
}

// --- formulário de encerramento -------------------------------------------

function FormLancamentos({
  inicial,
  modo,
  estados,
  validarInicial,
  aoConcluir,
}: {
  inicial: FormLancamento[]
  modo: 'encerrar' | 'telefone' | 'corrigir'
  estados?: Estado[]
  validarInicial: boolean
  aoConcluir: () => void
}) {
  const [lancamentos, setLancamentos] = useState<FormLancamento[]>(inicial)
  const [validar, setValidar] = useState(validarInicial)
  const [motivo, setMotivo] = useState('')

  const alterar = (indice: number, campo: keyof FormLancamento, texto: string) => {
    setLancamentos((atuais) =>
      atuais.map((item, i) => (i === indice ? { ...item, [campo]: texto } : item)),
    )
  }
  const adicionar = () => setLancamentos((atuais) => [...atuais, vazio()])
  const remover = (indice: number) =>
    setLancamentos((atuais) => (atuais.length > 1 ? atuais.filter((_, i) => i !== indice) : atuais))

  const incompletos = lancamentos.filter(
    (item) => !item.modulo || !item.assunto.trim() || !item.resolucao.trim(),
  ).length
  const motivoVazio = modo === 'corrigir' && !motivo.trim()
  const erroGeral =
    validar && (incompletos > 0 || motivoVazio)
      ? modo === 'corrigir'
        ? 'Preencha os lançamentos e o motivo da correção.'
        : incompletos === 1
          ? 'Preencha o lançamento marcado para concluir.'
          : `Preencha os ${incompletos} lançamentos marcados para concluir.`
      : undefined

  const enviar = () => {
    setValidar(true)
    if (incompletos > 0 || motivoVazio) return
    aoConcluir()
  }

  return (
    <FormDialog
      wide
      locked
      open
      onOpenChange={() => undefined}
      title={
        modo === 'encerrar'
          ? 'Encerrar chamado'
          : modo === 'telefone'
            ? 'Registrar atendimento por telefone'
            : 'Corrigir atendimento'
      }
      description={
        modo === 'encerrar'
          ? 'O chamado só é encerrado depois de salvar os lançamentos do atendimento.'
          : modo === 'telefone'
            ? 'O registro entra em Atendimentos já encerrado, com o protocolo para passar ao cliente.'
            : 'Corrija os dados dos lançamentos já registrados. O motivo fica no histórico.'
      }
      submitLabel={
        modo === 'corrigir'
          ? 'Salvar correção'
          : modo === 'telefone'
            ? lancamentos.length > 1
              ? `Registrar ${lancamentos.length} lançamentos`
              : 'Registrar atendimento'
            : lancamentos.length > 1
              ? `Encerrar ${lancamentos.length} lançamentos`
              : 'Encerrar'
      }
      pending={false}
      error={erroGeral}
      onSubmit={(event) => {
        event.preventDefault()
        enviar()
      }}
    >
      {modo === 'encerrar' && (
        <dl className="grid grid-cols-2 gap-3">
          {campo('Contato', `${contato} · (19) 99999-0001`)}
          {campo('Setor', setor)}
          {campo('Atendente', atendente)}
        </dl>
      )}

      {modo === 'telefone' && (
        <>
          <Field>
            <FieldLabel>Setor</FieldLabel>
            <p className="body-strong">{setor}</p>
            <FieldDescription>
              Atendente e supervisor registram no próprio setor; só o administrador troca.
            </FieldDescription>
          </Field>
          <p className="caption text-ink-soft">
            Atendente: <span className="text-foreground">{atendente}</span>
          </p>
          <Field>
            <FieldLabel>Contato</FieldLabel>
            <div className="flex items-start justify-between gap-2 rounded-(--radius-7) border border-line bg-card px-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="body-strong">{contato}</p>
                <p className="caption text-ink-soft">(19) 99999-0001 · Prefeitura de Hortolândia</p>
              </div>
              <Button type="button" variant="ghost" size="sm">
                Trocar
              </Button>
            </div>
          </Field>
          <div className="flex items-center gap-3 pt-1">
            <span className="overline text-ink-faint">Lançamentos</span>
            <span className="h-px flex-1 bg-line-soft" />
          </div>
          <p className="caption text-ink-faint">
            Cada lançamento vai para o 4R com o seu módulo, assunto e resolução. O contato, o órgão,
            o setor e os horários valem para todos.
          </p>
        </>
      )}

      {modo === 'encerrar' && (
        <>
          <div className="flex items-center gap-3 pt-1">
            <span className="overline text-ink-faint">Lançamentos</span>
            <span className="h-px flex-1 bg-line-soft" />
          </div>
          <p className="caption text-ink-faint">
            Cada lançamento vai para o 4R com o seu módulo, assunto e resolução. O contato, o órgão,
            o setor e os horários valem para todos. Pode repetir o módulo.
          </p>
        </>
      )}

      {modo === 'corrigir' && (
        <p className="caption text-ink-faint">
          A correção mantém a quantidade de lançamentos. Os já lançados não são reenviados; o que
          mudar vale para os próximos envios.
        </p>
      )}

      <div className="flex flex-col gap-3">
        {lancamentos.map((lancamento, indice) => (
          <LancamentoForm
            key={indice}
            indice={indice}
            total={lancamentos.length}
            valor={lancamento}
            onChange={(campo, texto) => alterar(indice, campo, texto)}
            onRemove={modo === 'corrigir' ? undefined : () => remover(indice)}
            validar={validar}
            modo={modo}
            estado={estados?.[indice]}
          />
        ))}
      </div>

      {modo !== 'corrigir' && (
        <Button
          type="button"
          variant="outline"
          className="w-full border-dashed"
          onClick={adicionar}
        >
          <Plus strokeWidth={1.7} aria-hidden />
          Adicionar lançamento
        </Button>
      )}

      <p className="caption text-ink-soft">
        {modo === 'corrigir'
          ? `${plural(lancamentos.length, 'lançamento', 'lançamentos')} · os já lançados não são reenviados`
          : incompletos === 0
            ? `${plural(lancamentos.length, 'lançamento completo', 'lançamentos completos')} · ${lancamentos.length > 1 ? 'todos vão para o 4R' : 'vai para o 4R'}`
            : lancamentos.length === 1
              ? 'Falta preencher o lançamento.'
              : `${lancamentos.length - incompletos} de ${plural(lancamentos.length, 'lançamento completo', 'lançamentos completos')}`}
      </p>

      {modo === 'corrigir' && (
        <Field data-invalid={validar && !motivo.trim()}>
          <FieldLabel htmlFor="motivo-correcao">Motivo da correção</FieldLabel>
          <Textarea
            id="motivo-correcao"
            rows={2}
            value={motivo}
            onChange={(event) => setMotivo(event.target.value)}
            placeholder="Explique por que os dados estão sendo corrigidos"
            aria-invalid={validar && !motivo.trim() ? true : undefined}
          />
          {validar && !motivo.trim() && <FieldError>Informe o motivo da correção.</FieldError>}
        </Field>
      )}

      <DadosComuns
        inicio={modo === 'telefone' ? '2026-12-05T19:45' : '2026-12-03T10:21'}
        fim={modo === 'telefone' ? '2026-12-05T19:52' : '2026-12-03T11:02'}
      />
    </FormDialog>
  )
}

// --- diálogos de abertura --------------------------------------------------

function TelaEncerramento({
  tema,
  lancamentos,
  validar,
}: {
  tema: Tema
  lancamentos: number
  validar: boolean
}) {
  const [aberto, setAberto] = useState(true)
  const [concluido, setConcluido] = useState(false)
  return (
    <TelaChamadoBase tema={tema}>
      {aberto && (
        <FormLancamentos
          inicial={iniciais(lancamentos, validar)}
          modo="encerrar"
          validarInicial={validar}
          aoConcluir={() => {
            setAberto(false)
            setConcluido(true)
          }}
        />
      )}
      {concluido && (
        <div className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-lg border border-line bg-card px-3 py-2 shadow-lg">
          <p className="body">
            Chamado encerrado com {plural(lancamentos, 'lançamento', 'lançamentos')}.
          </p>
        </div>
      )}
    </TelaChamadoBase>
  )
}

function TelaTelefone({ tema, lancamentos }: { tema: Tema; lancamentos: number }) {
  const [aberto, setAberto] = useState(true)
  const [concluido, setConcluido] = useState(false)
  return (
    <Shell tema={tema}>
      <Topbar
        back={{ to: '/atendimentos', label: 'Voltar à lista' }}
        breadcrumb="Helpdesk · Atendimentos"
        title="Atendimentos"
        action={
          <Button variant="outline">
            <Phone strokeWidth={1.7} aria-hidden />
            Registrar atendimento por telefone
          </Button>
        }
      />
      <div className="mx-auto flex w-full max-w-(--content-max) flex-col gap-4 px-4 py-4 md:px-[30px] md:py-[30px]">
        <Card>
          <CardHeader>
            <CardTitle>Atendimentos</CardTitle>
            <CardDescription>Conversas e registros por telefone do setor.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Protocolo</TableHead>
                  <TableHead>Contato</TableHead>
                  <TableHead>Canal</TableHead>
                  <TableHead>Situação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  ['2026-000391', 'Maria Oliveira', 'WhatsApp', 'Em atendimento'],
                  ['2026-000390', 'João Pereira', 'Telefone', 'Encerrado'],
                  ['2026-000389', 'Carla Souza', 'WhatsApp', 'Na fila'],
                ].map(([protocoloItem, nome, canal, situacao]) => (
                  <TableRow key={protocoloItem}>
                    <TableCell className="mono-num">{protocoloItem}</TableCell>
                    <TableCell>{nome}</TableCell>
                    <TableCell>{canal}</TableCell>
                    <TableCell>{situacao}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
      {aberto && (
        <FormLancamentos
          inicial={iniciais(lancamentos, false)}
          modo="telefone"
          validarInicial={false}
          aoConcluir={() => {
            setAberto(false)
            setConcluido(true)
          }}
        />
      )}
      {concluido && (
        <div className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-lg border border-line bg-card px-3 py-2 shadow-lg">
          <p className="body">
            Atendimento registrado · protocolo 2026-000392, com{' '}
            {plural(lancamentos, 'lançamento', 'lançamentos')}.
          </p>
        </div>
      )}
    </Shell>
  )
}

// --- ficha do atendimento --------------------------------------------------

function CartaoLancamento({
  lancamento,
  indice,
  podeVerEstado,
  aviso,
  aoTentar,
}: {
  lancamento: Lancamento
  indice: number
  podeVerEstado: boolean
  aviso: string | null
  aoTentar: () => void
}) {
  const info = estadoInfo[lancamento.estado]
  const Icone = info.icone
  const numero = indice + 1
  return (
    <section
      aria-label={`Lançamento ${numero}`}
      className="flex flex-col rounded-(--radius-9) border border-line bg-card"
    >
      <header className="flex flex-wrap items-center gap-2 border-b border-line-soft px-3 py-2">
        <p className="label text-ink-soft">Lançamento {numero}</p>
        <Badge variant="tag">{lancamento.modulo}</Badge>
        {podeVerEstado && (
          <span className="ml-auto">
            <Badge tone={info.tone}>{info.rotulo}</Badge>
          </span>
        )}
      </header>
      <dl className="grid grid-cols-[58px_minmax(0,1fr)] gap-x-2 gap-y-1.5 px-3 py-2.5">
        <dt className="label text-ink-soft">Assunto</dt>
        <dd className="body-strong break-words">{lancamento.assunto}</dd>
        <dt className="label text-ink-soft">Resolução</dt>
        <dd className="body whitespace-pre-wrap break-words">{lancamento.resolucao}</dd>
      </dl>
      {podeVerEstado && (
        <footer className="flex flex-col gap-1.5 border-t border-line-soft px-3 py-2">
          <p
            className={cn(
              'caption flex items-start gap-1.5 break-words',
              lancamento.estado === 'erro'
                ? 'text-danger'
                : lancamento.estado === 'lancado'
                  ? 'text-success'
                  : 'text-ink-soft',
            )}
          >
            <Icone
              strokeWidth={1.7}
              className={cn(
                'mt-0.5 size-[15px] shrink-0',
                lancamento.estado === 'enviando' && 'animate-spin',
              )}
              aria-hidden
            />
            <span className="min-w-0 flex-1">
              {lancamento.estado === 'lancado' ? (
                <>
                  nº <span className="mono-num">{lancamento.numero}</span> em{' '}
                  <span className="mono-num">{lancamento.em}</span>
                </>
              ) : lancamento.estado === 'a_lancar' ? (
                'Aguardando o lançamento.'
              ) : lancamento.estado === 'enviando' ? (
                'Enviando ao 4R agora…'
              ) : (
                <>
                  {lancamento.motivo}
                  {lancamento.tentativas ? (
                    <span className="text-ink-faint">
                      {' '}
                      · {plural(lancamento.tentativas, 'tentativa', 'tentativas')}
                    </span>
                  ) : null}
                </>
              )}
            </span>
          </p>
          {lancamento.estado === 'erro' && (
            <div className="flex flex-col items-start gap-1.5">
              <Button
                variant="outline"
                size="sm"
                aria-label={`Tentar de novo o lançamento ${numero}`}
                onClick={aoTentar}
              >
                <RotateCcw strokeWidth={1.7} aria-hidden />
                Tentar de novo
              </Button>
              {aviso && (
                <p role="alert" className="caption text-danger">
                  {aviso}
                </p>
              )}
            </div>
          )}
        </footer>
      )}
    </section>
  )
}

function Detalhes({
  lancamentos,
  perfil,
  aviso,
  aoTentar,
  enviando,
}: {
  lancamentos: Lancamento[]
  perfil: Perfil
  aviso: string | null
  aoTentar: (indice: number) => void
  enviando: boolean
}) {
  const podeVerEstado = perfil !== 'atendente'
  return (
    <div className="flex flex-col gap-3">
      {enviando && (
        <Alert variant="warning">
          <RefreshCw strokeWidth={1.7} aria-hidden />
          <AlertDescription>
            Um lançamento está sendo enviado ao 4R. Correção e mesclagem ficam disponíveis quando
            ele terminar.
          </AlertDescription>
        </Alert>
      )}
      {podeVerEstado && <ResumoLancamentos lancamentos={lancamentos} />}
      <div className="flex flex-col gap-2">
        {lancamentos.map((lancamento, indice) => (
          <CartaoLancamento
            key={lancamento.id}
            lancamento={lancamento}
            indice={indice}
            podeVerEstado={podeVerEstado}
            aviso={lancamento.estado === 'erro' ? aviso : null}
            aoTentar={() => aoTentar(indice)}
          />
        ))}
      </div>
      <dl className="flex flex-col gap-3">
        {campo('Protocolo', <span className="mono-num">{protocolo}</span>)}
        {campo('Situação', <Badge tone="success">Concluído</Badge>)}
        {campo('Canal', 'WhatsApp')}
        {campo('Setor', setor)}
        {campo(
          'Contato',
          <span className="flex flex-wrap items-center gap-2">
            {contato}
            <span className="caption flex items-center gap-1 text-ink-soft">
              <Phone strokeWidth={1.7} className="size-3.5" aria-hidden />
              (19) 99999-0001
            </span>
          </span>,
        )}
        {campo('Órgão', organizacao)}
        {campo('Responsável', atendente)}
        {campo('Chegada', <span className="mono-num">03/12/2026 10:18</span>)}
        {campo('Assumido em', <span className="mono-num">03/12/2026 10:21</span>)}
        {campo('Encerrado em', <span className="mono-num">03/12/2026 11:02</span>)}
        {campo('Início', <span className="mono-num">03/12/2026 10:21</span>)}
        {campo('Fim', <span className="mono-num">03/12/2026 11:02</span>)}
      </dl>
    </div>
  )
}

function DialogoMesclar({
  lancamentos,
  aoFechar,
}: {
  lancamentos: Lancamento[]
  aoFechar: () => void
}) {
  const por = (estado: Estado) => lancamentos.filter((item) => item.estado === estado).length
  return (
    <FormDialog
      locked
      open
      onOpenChange={aoFechar}
      title="Mesclar em pendente"
      description="As mensagens deste atendimento passam para o pendente escolhido, que fica com a situação e os dados deste encerramento. Este atendimento fica registrado como Mesclado."
      submitLabel="Mesclar em pendente"
      pending={false}
      onSubmit={(event) => {
        event.preventDefault()
        aoFechar()
      }}
    >
      <fieldset className="flex flex-col gap-2">
        <legend className="label mb-1 text-ink-soft">Chamado pendente deste contato</legend>
        <label className="flex cursor-pointer items-start gap-2.5 rounded-(--radius-9) border border-primary bg-accent-soft px-3 py-2.5">
          <input
            type="radio"
            name="pendente"
            defaultChecked
            className="mt-1 size-4 accent-(--accent)"
          />
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="flex items-center gap-2">
              <span className="body-strong">{contato}</span>
              <span className="mono-num caption text-ink-faint">2026-000387</span>
            </span>
            <span className="caption text-ink">Aguardando retorno sobre a certidão negativa.</span>
            <span className="caption text-ink-faint">por Ana Paula Souza · há 2 horas</span>
          </span>
        </label>
      </fieldset>
      <div className="flex flex-col gap-2 rounded-(--radius-9) bg-surface-2 px-3 py-2.5">
        <p className="body-strong">Os {lancamentos.length} lançamentos vão junto</p>
        <p className="caption text-ink-soft">
          Cada um mantém o módulo, o assunto, a resolução, a situação e a referência no 4R. Nada é
          reenviado.
        </p>
        <div className="flex flex-wrap gap-1.5">
          {por('lancado') > 0 && <Badge tone="success">{por('lancado')} lançado</Badge>}
          {por('a_lancar') > 0 && <Badge tone="neutral">{por('a_lancar')} a lançar</Badge>}
          {por('erro') > 0 && <Badge tone="danger">{por('erro')} com erro</Badge>}
        </div>
      </div>
    </FormDialog>
  )
}

function TelaFicha({
  tema,
  perfil,
  pausa,
  cenario,
  corrigirInicial,
  mesclarInicial,
}: {
  tema: Tema
  perfil: Perfil
  pausa: boolean
  cenario: Cenario
  corrigirInicial: boolean
  mesclarInicial: boolean
}) {
  const [lancamentos, setLancamentos] = useState<Lancamento[]>(() => fichaDoCenario(cenario))
  const [aviso, setAviso] = useState<string | null>(null)
  const [avisoIndice, setAvisoIndice] = useState<number | null>(null)
  const [corrigindo, setCorrigindo] = useState(corrigirInicial)
  const [mesclando, setMesclando] = useState(mesclarInicial)
  const enviando = lancamentos.some((item) => item.estado === 'enviando')

  function tentar(indice: number) {
    if (pausa) {
      setAviso(avisoPausado)
      setAvisoIndice(indice)
      return
    }
    setAviso(null)
    setAvisoIndice(null)
    setLancamentos((atuais) =>
      atuais.map((item, i) =>
        i === indice
          ? { ...item, estado: 'a_lancar', motivo: undefined, tentativas: undefined }
          : item,
      ),
    )
  }

  return (
    <Shell tema={tema}>
      <Topbar
        back={{ to: '/atendimentos', label: 'Voltar à lista' }}
        breadcrumb={`${setor} · ${protocolo}`}
        title={contato}
        subtitle={<p className="caption text-ink-soft">{organizacao}</p>}
        action={
          <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
            <Button variant="outline" disabled={enviando} onClick={() => setMesclando(true)}>
              <MessagesSquare strokeWidth={1.7} aria-hidden />
              Mesclar em pendente
            </Button>
            <Button disabled={enviando} onClick={() => setCorrigindo(true)}>
              <PencilLine strokeWidth={1.7} aria-hidden />
              Corrigir
            </Button>
          </div>
        }
      />
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)_minmax(0,2fr)] gap-4 px-4 py-4 md:px-[30px] md:py-[30px] lg:grid-cols-[minmax(0,1fr)_380px] lg:grid-rows-[minmax(0,1fr)]">
        <Conversa />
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
                lancamentos={lancamentos}
                perfil={perfil}
                aviso={avisoIndice !== null ? aviso : null}
                aoTentar={tentar}
                enviando={enviando}
              />
            </TabsContent>
            <TabsContent value="history" className="min-h-0 overflow-y-auto">
              <p className="caption text-ink-soft">Histórico do atendimento.</p>
            </TabsContent>
          </Tabs>
        </Card>
      </div>
      {corrigindo && (
        <FormLancamentos
          inicial={lancamentos.map((item) => ({
            modulo: item.modulo,
            assunto: item.assunto,
            resolucao: item.resolucao,
          }))}
          modo="corrigir"
          estados={lancamentos.map((item) => item.estado)}
          validarInicial={false}
          aoConcluir={() => setCorrigindo(false)}
        />
      )}
      {mesclando && (
        <DialogoMesclar lancamentos={lancamentos} aoFechar={() => setMesclando(false)} />
      )}
    </Shell>
  )
}

// --- lista de atendimentos -------------------------------------------------

// A busca olha todos os assuntos e resoluções dos lançamentos, mas o resultado continua uma
// linha por chamado. A coluna Assunto mostra o primeiro e conta os demais; a sub-linha diz
// qual lançamento casou.
function TelaLista({ tema, busca }: { tema: Tema; busca: string }) {
  const [texto, setTexto] = useState(busca)
  const termo = texto.trim()
  const achou =
    termo !== '' &&
    normalizeSearch('Lançamento 3 · Isenção de IPTU não aplicada').includes(normalizeSearch(termo))
  return (
    <Shell tema={tema}>
      <Topbar
        breadcrumb="Helpdesk"
        title="Atendimentos"
        action={
          <Button variant="outline">
            <Phone strokeWidth={1.7} aria-hidden />
            Registrar atendimento por telefone
          </Button>
        }
      />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-(--content-max) flex-col gap-4 px-4 py-4 md:px-[30px] md:py-[30px]">
          <Card>
            <CardHeader className="gap-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle>Atendimentos</CardTitle>
                  <CardDescription>Encerrados e registros por telefone do setor.</CardDescription>
                </div>
                <SearchBox
                  value={texto}
                  onChange={setTexto}
                  label="Buscar atendimentos"
                  placeholder="Protocolo, contato, telefone, órgão ou texto"
                />
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Protocolo</TableHead>
                    <TableHead>Encerrado em</TableHead>
                    <TableHead>Contato</TableHead>
                    <TableHead>Órgão</TableHead>
                    <TableHead>Setor</TableHead>
                    <TableHead>Atendente</TableHead>
                    <TableHead>Assunto</TableHead>
                    <TableHead>Módulos</TableHead>
                    <TableHead>Situação</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow className={achou ? 'border-b-0' : undefined}>
                    <TableCell className="mono-num caption whitespace-nowrap">
                      {protocolo}
                    </TableCell>
                    <TableCell className="mono-num caption whitespace-nowrap">
                      03/12/2026 11:02
                    </TableCell>
                    <TableCell className="max-w-[120px]">
                      <p className="truncate">{contato}</p>
                      <p className="mono-num caption text-ink-faint">(19) 99999-0001</p>
                    </TableCell>
                    <TableCell className="max-w-[110px] truncate">Hortolândia</TableCell>
                    <TableCell className="max-w-[110px] truncate">{setor}</TableCell>
                    <TableCell className="max-w-[100px] truncate">{atendente}</TableCell>
                    <TableCell className="max-w-[150px]">
                      <p className="truncate" title="Erro ao emitir boleto no portal">
                        Erro ao emitir boleto no portal
                      </p>
                      <p className="caption text-ink-faint">mais 2 assuntos</p>
                    </TableCell>
                    <TableCell>
                      <span className="flex max-w-[105px] flex-col gap-(--space-4)">
                        <Badge variant="tag">Protocolo</Badge>
                        <Badge variant="tag">Financeiro</Badge>
                        <Badge variant="tag">Tributos</Badge>
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge tone="success">Concluído</Badge>
                    </TableCell>
                  </TableRow>
                  {achou && (
                    <TableRow>
                      <TableCell colSpan={9} className="px-4 pt-0 pb-2.5 whitespace-normal">
                        <MatchLine
                          term={termo}
                          match={{
                            field: 'subject',
                            excerpt: 'Lançamento 3 · Isenção de IPTU não aplicada',
                          }}
                        />
                      </TableCell>
                    </TableRow>
                  )}
                  {[
                    [
                      '2026-000390',
                      '02/12/2026 16:40',
                      'João Pereira',
                      'Guia de ITBI',
                      'Financeiro',
                    ],
                    [
                      '2026-000389',
                      '02/12/2026 15:18',
                      'Carla Souza',
                      'Certidão negativa',
                      'Tributos',
                    ],
                  ].map(([protocoloItem, data, nome, assunto, modulo]) => (
                    <TableRow key={protocoloItem}>
                      <TableCell className="mono-num caption whitespace-nowrap">
                        {protocoloItem}
                      </TableCell>
                      <TableCell className="mono-num caption whitespace-nowrap">{data}</TableCell>
                      <TableCell className="max-w-[120px]">
                        <p className="truncate">{nome}</p>
                        <p className="mono-num caption text-ink-faint">(19) 98888-0002</p>
                      </TableCell>
                      <TableCell className="max-w-[110px] truncate">Hortolândia</TableCell>
                      <TableCell className="max-w-[110px] truncate">{setor}</TableCell>
                      <TableCell className="max-w-[100px] truncate">{atendente}</TableCell>
                      <TableCell className="max-w-[150px] truncate">{assunto}</TableCell>
                      <TableCell>
                        <Badge variant="tag">{modulo}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge tone="success">Concluído</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
          {termo && (
            <p className="caption text-ink-soft">
              A busca em “{termo}” achou o assunto dentro do lançamento 3. O chamado continua numa
              linha só; os outros dois assuntos e as resoluções ficam na ficha.
            </p>
          )}
        </div>
      </div>
    </Shell>
  )
}

// --- lote manual -----------------------------------------------------------

function Metricas({
  rotulo,
  valor,
  cor,
}: {
  rotulo: string
  valor: number
  cor: 'success' | 'danger' | 'neutral'
}) {
  return (
    <div>
      <p className="overline flex items-center gap-1.5 text-ink-faint">
        <span
          className={cn(
            'size-1.5 rounded-full',
            cor === 'success' && 'bg-success',
            cor === 'danger' && 'bg-danger',
            cor === 'neutral' && 'bg-ink-faint',
          )}
          aria-hidden
        />
        {rotulo}
      </p>
      <p className={cn('kpi-value', cor === 'danger' && valor > 0 && 'text-danger')}>{valor}</p>
    </div>
  )
}

function TelaLote({ tema, dialogo }: { tema: Tema; dialogo: boolean }) {
  const [aberto, setAberto] = useState(dialogo)
  return (
    <Shell tema={tema}>
      <Topbar
        back={{ to: '/dashboard', label: 'Voltar ao início' }}
        breadcrumb="Configurações"
        title="Sistema legado"
      />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-(--content-max) flex-col gap-4 px-4 py-4 md:px-[30px] md:py-[30px]">
          <Card>
            <CardHeader>
              <CardTitle>Lançar em lote</CardTitle>
              <CardDescription>
                Escolha desde quando lançar os chamados que já foram encerrados.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <Field>
                <FieldLabel htmlFor="desde">Encerrados desde</FieldLabel>
                <Input id="desde" type="date" defaultValue="2026-12-01" className="w-48" />
              </Field>
              <p className="body">
                <strong className="mono-num font-semibold">12</strong> chamados encerrados desde
                01/12/2026 ainda não lançados, com{' '}
                <strong className="mono-num font-semibold">27</strong> lançamentos ao todo.
              </p>
              <p className="caption text-ink-faint">
                Cada chamado pode ter mais de um lançamento; todos entram no mesmo lote.
              </p>
              <Button className="self-start" onClick={() => setAberto(true)}>
                Subir lote
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Andamento</CardTitle>
              <CardDescription>Atualiza sozinho a cada 5 segundos.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="grid grid-cols-3 gap-3">
                <Metricas rotulo="Lançado" valor={18} cor="success" />
                <Metricas rotulo="Erro" valor={3} cor="danger" />
                <Metricas rotulo="A lançar" valor={6} cor="neutral" />
              </div>
              <div className="flex h-2 w-full overflow-hidden rounded-(--radius-pill) bg-surface-2">
                <div className="h-full bg-success" style={{ width: '66.7%' }} />
                <div className="h-full bg-danger" style={{ width: '11.1%' }} />
              </div>
              <p className="caption text-ink-faint">
                27 lançamentos de 12 chamados · 6 chamados com todos os lançamentos concluídos
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Lançamentos com erro</CardTitle>
              <CardDescription>
                Corrija o cadastro e clique em Tentar de novo. Só aquele lançamento volta para A
                lançar.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Protocolo</TableHead>
                    <TableHead>Lançamento</TableHead>
                    <TableHead>Motivo</TableHead>
                    <TableHead className="w-24">Tentativas</TableHead>
                    <TableHead className="w-0">
                      <span className="sr-only">Ações</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell className="mono-num align-top whitespace-nowrap">
                      <p>2026-000388</p>
                      <p className="caption font-sans text-ink-faint">Maria Oliveira</p>
                    </TableCell>
                    <TableCell className="align-top">
                      <Badge variant="tag">Financeiro</Badge>
                      <p className="caption mt-1 max-w-52 text-ink">
                        Segunda via de boleto não gerada
                      </p>
                    </TableCell>
                    <TableCell className="min-w-64 whitespace-normal align-top">
                      Módulo não configurado: Financeiro sem Sistema no legado.
                    </TableCell>
                    <TableCell className="mono-num align-top text-ink-soft">—</TableCell>
                    <TableCell className="align-top whitespace-nowrap">
                      <Button variant="ghost" size="sm">
                        <RotateCcw strokeWidth={1.7} aria-hidden />
                        Tentar de novo
                      </Button>
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="mono-num align-top whitespace-nowrap">
                      <p>2026-000388</p>
                      <p className="caption font-sans text-ink-faint">Maria Oliveira</p>
                    </TableCell>
                    <TableCell className="align-top">
                      <Badge variant="tag">Tributos</Badge>
                      <p className="caption mt-1 max-w-52 text-ink">Isenção de IPTU não aplicada</p>
                    </TableCell>
                    <TableCell className="min-w-64 whitespace-normal align-top">
                      Órgão sem Código no legado: Prefeitura de Hortolândia.
                    </TableCell>
                    <TableCell className="mono-num align-top text-ink-soft">2</TableCell>
                    <TableCell className="align-top whitespace-nowrap">
                      <Button variant="ghost" size="sm">
                        <RotateCcw strokeWidth={1.7} aria-hidden />
                        Tentar de novo
                      </Button>
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      </div>
      {aberto && (
        <FormDialog
          locked
          open
          onOpenChange={setAberto}
          title="Subir lote"
          description="O lançamento acontece em segundo plano, um lançamento por vez."
          submitLabel="Subir lote"
          pending={false}
          onSubmit={(event) => {
            event.preventDefault()
            setAberto(false)
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-(--radius-9) bg-surface-2 px-3 py-2.5">
              <p className="overline text-ink-faint">Chamados</p>
              <p className="kpi-value">12</p>
            </div>
            <div className="rounded-(--radius-9) bg-surface-2 px-3 py-2.5">
              <p className="overline text-ink-faint">Lançamentos</p>
              <p className="kpi-value">27</p>
            </div>
          </div>
          <p className="body">
            12 chamados encerrados desde 01/12/2026 vão para o 4R, com 27 lançamentos ao todo.
          </p>
          <p className="caption text-ink-soft">
            Os chamados já lançados não entram de novo. Acompanhe o andamento nesta tela.
          </p>
        </FormDialog>
      )}
    </Shell>
  )
}

// --- página ----------------------------------------------------------------

const params = new URLSearchParams(window.location.search)
const telaInicial = (params.get('tela') ?? 'ficha') as Tela
const cenarioInicial = (params.get('cenario') ?? 'misto') as Cenario
const perfilInicial = (params.get('perfil') ?? 'supervisor') as Perfil
const temaInicial = (params.get('tema') ?? 'claro') as Tema
const pausaInicial = params.get('pausa') === '1'
const lancamentosIniciais = Number(params.get('lancamentos') ?? '1')
const validarInicial = params.get('validar') === '1'
const mesclarInicial = params.get('mesclar') === '1'
const dialogoInicial = params.get('dialogo') !== '0'
const buscaInicial = params.get('busca') ?? ''
const captura = params.get('captura') === '1'

const nomesTela: Record<Tela, string> = {
  ficha: 'Ficha com vários lançamentos',
  lista: 'Lista e busca',
  encerrar: 'Encerrar chamado',
  telefone: 'Registrar por telefone',
  corrigir: 'Corrigir atendimento',
  lote: 'Lote manual',
}

const nomesCenario: Record<Cenario, string> = {
  misto: 'Concluído, a lançar e com erro',
  todos: 'Todos lançados',
  enviando: 'Um enviando agora',
}

function trocarParam(chave: string, valor: string) {
  const url = new URL(window.location.href)
  if (valor) url.searchParams.set(chave, valor)
  else url.searchParams.delete(chave)
  window.location.href = url.toString()
}

export default function Prototype652() {
  const [tema] = useState<Tema>(temaInicial)

  useEffect(() => {
    document.documentElement.dataset.theme = tema === 'escuro' ? 'dark' : 'light'
  }, [tema])

  return (
    <>
      {telaInicial === 'ficha' && (
        <TelaFicha
          tema={tema}
          perfil={perfilInicial}
          pausa={pausaInicial}
          cenario={cenarioInicial}
          corrigirInicial={false}
          mesclarInicial={mesclarInicial}
        />
      )}
      {telaInicial === 'corrigir' && (
        <TelaFicha
          tema={tema}
          perfil={perfilInicial}
          pausa={pausaInicial}
          cenario={cenarioInicial}
          corrigirInicial
          mesclarInicial={false}
        />
      )}
      {telaInicial === 'encerrar' && (
        <TelaEncerramento tema={tema} lancamentos={lancamentosIniciais} validar={validarInicial} />
      )}
      {telaInicial === 'telefone' && <TelaTelefone tema={tema} lancamentos={lancamentosIniciais} />}
      {telaInicial === 'lote' && <TelaLote tema={tema} dialogo={dialogoInicial} />}
      {telaInicial === 'lista' && <TelaLista tema={tema} busca={buscaInicial} />}

      {!captura && (
        <div className="fixed bottom-3 left-1/2 z-[60] flex max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-lg border border-line bg-card p-2 text-xs shadow-lg">
          <strong>Protótipo #652</strong>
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
            Cenário
            <select
              aria-label="Cenário"
              className="rounded-(--radius-7) border border-line bg-card px-1.5 py-1"
              value={cenarioInicial}
              onChange={(event) => trocarParam('cenario', event.target.value)}
            >
              {(Object.keys(nomesCenario) as Cenario[]).map((chave) => (
                <option key={chave} value={chave}>
                  {nomesCenario[chave]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1">
            Perfil
            <select
              aria-label="Perfil"
              className="rounded-(--radius-7) border border-line bg-card px-1.5 py-1"
              value={perfilInicial}
              onChange={(event) => trocarParam('perfil', event.target.value)}
            >
              <option value="supervisor">Supervisor</option>
              <option value="administrador">Administrador</option>
              <option value="atendente">Atendente (sem situação)</option>
            </select>
          </label>
          <label className="flex items-center gap-1">
            Lançamentos
            <select
              aria-label="Quantidade de lançamentos"
              className="rounded-(--radius-7) border border-line bg-card px-1.5 py-1"
              value={String(lancamentosIniciais)}
              onChange={(event) => trocarParam('lancamentos', event.target.value)}
            >
              <option value="1">1</option>
              <option value="2">2</option>
              <option value="3">3</option>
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
          <label className="flex items-center gap-1">
            <input
              type="checkbox"
              checked={pausaInicial}
              onChange={(event) => trocarParam('pausa', event.target.checked ? '1' : '')}
            />
            Fila pausada
          </label>
          <span className="basis-full text-center text-ink-faint">
            {telaInicial === 'ficha' || telaInicial === 'corrigir'
              ? 'Cada lançamento tem a sua situação e o seu Tentar de novo. “Mesclar em pendente” mostra os lançamentos preservados.'
              : telaInicial === 'lote'
                ? 'O lote mostra chamados e lançamentos antes de enviar; o erro é por lançamento.'
                : telaInicial === 'lista'
                  ? 'A busca olha todos os assuntos e resoluções e mantém uma linha por chamado.'
                  : 'Adicione, remova e preencha lançamentos. Pelo menos um fica sempre.'}
          </span>
        </div>
      )}
    </>
  )
}
