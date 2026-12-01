// PROTÓTIPO #606 — descartável, não vai para a main.
// Plano: uma versão da tela Atendimentos com a busca pelo conteúdo (spec #606). O
// termo é digitável; a linha do achado sai do padrão aprovado no Histórico do
// contato (MatchLine, versão B), como sub-linha da largura toda.
// Telas: /atendimentos?prototype=606&termo=souza&tema=claro
// Dados fictícios (o repositório é público).
import {
  Bell,
  BookUser,
  Boxes,
  Building2,
  CircleCheck,
  ClipboardCheck,
  Inbox,
  Landmark,
  LayoutDashboard,
  MessageSquare,
  MessagesSquare,
  Mic,
  Plus,
  QrCode,
  Tag,
  Tags,
} from 'lucide-react'
import { Fragment, type CSSProperties, type ReactNode, useEffect, useState } from 'react'
import { Link } from 'react-router'
import symbol from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo.svg'
import symbolDark from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo-escuro.svg'
import { PhoneTag } from '@/components/TicketChannel'
import { Pagination } from '@/components/Pagination'
import { SearchBox } from '@/components/SearchBox'
import { Topbar } from '@/components/Topbar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyMedia } from '@/components/ui/empty'
import { Field, FieldLabel } from '@/components/ui/field'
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
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import {
  closureTypeLabels,
  formatDateTime,
  formatPhone,
  normalizeSearch,
  organizationLabel,
} from '@/lib/format'
import { cn } from '@/lib/utils'

// --- dados fictícios -------------------------------------------------------

type Origem = 'mensagem' | 'transcricao' | 'assunto' | 'resolucao'
type Encerramento = 'resolved' | 'transferred' | 'cancelled' | 'merged'

type Atendimento = {
  id: number
  protocolo: string
  encerramento: Encerramento
  canal: 'whatsapp' | 'phone'
  // Momento real do encerramento, como a lista recebe.
  encerradoEm: string
  contato: { nome: string; telefone: string }
  orgao: { nome: string; municipio: string }
  setor: string
  transferidoPara?: string
  responsavel: string | null
  assunto: string | null
  modulos: string[]
  mensagens?: string[]
  transcricao?: string
  resolucao?: string
}

// Do mais recente ao mais antigo, como a lista de Atendimentos recebe.
const atendimentos: Atendimento[] = [
  {
    id: 318,
    protocolo: '2026-000318',
    encerramento: 'resolved',
    canal: 'whatsapp',
    encerradoEm: '2026-11-30T16:20',
    contato: { nome: 'Maria Souza Oliveira', telefone: '5519997552310' },
    orgao: { nome: 'Prefeitura Municipal de Hortolândia', municipio: 'Hortolândia' },
    setor: 'Suporte Sistemas',
    responsavel: 'Ana Paula Ferreira',
    assunto: 'Segunda via do IPTU 2026',
    modulos: ['Tributos'],
    mensagens: [
      'Bom dia! O boleto do IPTU veio no nome do meu marido, o Souza, e não consigo pagar.',
      'Consegui pagar, obrigada pela ajuda!',
    ],
  },
  {
    id: 301,
    protocolo: '2026-000301',
    encerramento: 'resolved',
    canal: 'whatsapp',
    encerradoEm: '2026-11-29T10:12',
    contato: { nome: 'João Batista dos Santos', telefone: '5519977124088' },
    orgao: { nome: 'Prefeitura Municipal de Sumaré', municipio: 'Sumaré' },
    setor: 'Tributos',
    responsavel: 'Bruno Lima',
    assunto: 'Isenção do IPTU para aposentado',
    modulos: ['Tributos', 'Cadastro'],
    transcricao:
      'Bom dia, queria saber se o senhor Souza do cadastro precisa vir presencialmente ou se eu posso enviar os documentos pelo WhatsApp.',
  },
  {
    id: 287,
    protocolo: '2026-000287',
    encerramento: 'transferred',
    canal: 'phone',
    encerradoEm: '2026-11-27T15:40',
    contato: { nome: 'Rita de Cássia Alves', telefone: '5519966408821' },
    orgao: { nome: 'Prefeitura Municipal de Hortolândia', municipio: 'Hortolândia' },
    setor: 'Suporte Sistemas',
    transferidoPara: 'Protocolo',
    responsavel: 'Você',
    assunto: 'Cadastro do Souza na taxa de lixo',
    modulos: ['Cadastro'],
  },
  {
    id: 265,
    protocolo: '2026-000265',
    encerramento: 'resolved',
    canal: 'whatsapp',
    encerradoEm: '2026-11-25T09:05',
    contato: { nome: 'Antônio Ferreira Nunes', telefone: '5519988410027' },
    orgao: { nome: 'Prefeitura Municipal de Monte Mor', municipio: 'Monte Mor' },
    setor: 'Protocolo',
    responsavel: 'Carla Menezes',
    assunto: 'Taxa de coleta de lixo',
    modulos: ['Tributos'],
    mensagens: ['Recebi uma cobrança da taxa de lixo que não era para vir.'],
    resolucao:
      'Orientado que o imóvel do Souza está isento da taxa de coleta; protocolo interno registrado.',
  },
  {
    id: 244,
    protocolo: '2026-000244',
    encerramento: 'resolved',
    canal: 'whatsapp',
    encerradoEm: '2026-11-22T11:30',
    contato: { nome: 'Carlos Eduardo Souza', telefone: '5519977341905' },
    orgao: { nome: 'Prefeitura Municipal de Hortolândia', municipio: 'Hortolândia' },
    setor: 'Suporte Sistemas',
    responsavel: 'Ana Paula Ferreira',
    assunto: 'Certidão negativa de débitos',
    modulos: ['Financeiro'],
    mensagens: ['Preciso da certidão para participar de uma licitação.'],
  },
]

// --- busca pelo conteúdo (o que a #606 vai devolver) -----------------------

// Índice do termo no texto, sem diferenciar maiúscula nem acento, com a posição
// de volta no texto original (que tem acentos).
function acharNoTexto(texto: string, termo: string): { inicio: number; fim: number } | null {
  const alvo = normalizeSearch(termo.trim())
  if (!alvo) return null
  const mapa: number[] = []
  let normalizado = ''
  for (let i = 0; i < texto.length; i++) {
    const letra = normalizeSearch(texto[i])
    for (let j = 0; j < letra.length; j++) mapa.push(i)
    normalizado += letra
  }
  const indice = normalizado.indexOf(alvo)
  if (indice < 0) return null
  return { inicio: mapa[indice], fim: mapa[indice + alvo.length - 1] + 1 }
}

// Trecho com 30 caracteres antes do termo e até 120 no total, cortado em palavra
// inteira, como o backend do Histórico monta (historyExcerptLead/HistoryExcerptLimit).
function recorte(texto: string, termo: string) {
  const achado = acharNoTexto(texto, termo)
  if (!achado) return texto
  let inicio = Math.max(0, achado.inicio - 30)
  let fim = Math.min(texto.length, inicio + 120)
  if (inicio > 0) {
    const espaco = texto.indexOf(' ', inicio)
    if (espaco !== -1 && espaco < achado.inicio) inicio = espaco + 1
  }
  if (fim < texto.length) {
    const espaco = texto.lastIndexOf(' ', fim)
    if (espaco > achado.fim) fim = espaco
  }
  return `${inicio > 0 ? '…' : ''}${texto.slice(inicio, fim).trim()}${fim < texto.length ? '…' : ''}`
}

// A partir de 3 letras a busca olha o conteúdo; com 1 ou 2, só protocolo, nome,
// órgão e telefone.
const buscaNoConteudo = (termo: string) => normalizeSearch(termo.trim()).length >= 3

// O achado do atendimento, na ordem que a #606 define: mensagem (a mais recente)
// → transcrição → assunto → resolução. Um só por atendimento.
function achadoDoAtendimento(
  atendimento: Atendimento,
  termo: string,
): { origem: Origem; texto: string } | null {
  if (!buscaNoConteudo(termo)) return null
  for (const mensagem of [...(atendimento.mensagens ?? [])].reverse()) {
    if (acharNoTexto(mensagem, termo)) return { origem: 'mensagem', texto: mensagem }
  }
  if (atendimento.transcricao && acharNoTexto(atendimento.transcricao, termo)) {
    return { origem: 'transcricao', texto: atendimento.transcricao }
  }
  if (atendimento.assunto && acharNoTexto(atendimento.assunto, termo)) {
    return { origem: 'assunto', texto: atendimento.assunto }
  }
  if (atendimento.resolucao && acharNoTexto(atendimento.resolucao, termo)) {
    return { origem: 'resolucao', texto: atendimento.resolucao }
  }
  return null
}

// O atendimento entra no resultado pelo protocolo, nome, órgão ou telefone, como
// hoje, e também pelo conteúdo quando há 3 letras ou mais.
function combina(atendimento: Atendimento, termo: string) {
  const alvo = normalizeSearch(termo.trim())
  if (!alvo) return true
  const campos = [
    atendimento.protocolo,
    atendimento.contato.nome,
    atendimento.contato.telefone,
    atendimento.orgao.nome,
    atendimento.orgao.municipio,
  ]
  return (
    campos.some((campo) => normalizeSearch(campo).includes(alvo)) ||
    achadoDoAtendimento(atendimento, termo) !== null
  )
}

// --- partes ----------------------------------------------------------------

// O termo destacado dentro do trecho, como no Histórico do contato.
function Destaque({ texto, termo }: { texto: string; termo: string }) {
  const achado = acharNoTexto(texto, termo)
  if (!achado) return <>{texto}</>
  return (
    <>
      {texto.slice(0, achado.inicio)}
      <mark className="rounded-(--radius-6) bg-warning-soft px-0.5 font-medium text-warning-ink">
        {texto.slice(achado.inicio, achado.fim)}
      </mark>
      {texto.slice(achado.fim)}
    </>
  )
}

const origens: Record<Origem, { rotulo: string; Icone: typeof MessageSquare }> = {
  mensagem: { rotulo: 'Mensagem', Icone: MessageSquare },
  transcricao: { rotulo: 'Transcrição', Icone: Mic },
  assunto: { rotulo: 'Assunto', Icone: Tag },
  resolucao: { rotulo: 'Resolução', Icone: CircleCheck },
}

// A linha do achado, no padrão do MatchLine do Histórico: ícone, "Origem: " e o
// trecho cortado em duas linhas. A mensagem vai entre aspas; as outras origens, não.
function LinhaDoAchado({
  achado,
  termo,
  className,
}: {
  achado: { origem: Origem; texto: string }
  termo: string
  className?: string
}) {
  const { rotulo, Icone } = origens[achado.origem]
  return (
    <p className={cn('caption flex items-start gap-1.5 text-ink', className)}>
      <Icone strokeWidth={1.7} aria-hidden className="mt-0.5 size-[13px] shrink-0 text-ink-faint" />
      <span className="line-clamp-2">
        <span className="font-medium text-ink-soft">{rotulo}: </span>
        {achado.origem === 'mensagem' && '“'}
        <Destaque texto={recorte(achado.texto, termo)} termo={termo} />
        {achado.origem === 'mensagem' && '”'}
      </span>
    </p>
  )
}

function Situacao({ atendimento }: { atendimento: Atendimento }) {
  return (
    <span className="flex flex-col items-start gap-(--space-4)">
      <Badge tone={atendimento.encerramento === 'cancelled' ? 'danger' : 'neutral'}>
        {closureTypeLabels[atendimento.encerramento]}
      </Badge>
      {atendimento.canal === 'phone' && <PhoneTag />}
      {atendimento.transferidoPara && (
        <span className="caption text-ink-faint">para {atendimento.transferidoPara}</span>
      )}
    </span>
  )
}

function Modulos({ modulos }: { modulos: string[] }) {
  if (modulos.length === 0) return <span className="text-ink-faint">—</span>
  return (
    <span className="flex max-w-[105px] flex-col gap-(--space-4)">
      {modulos.map((modulo) => (
        <Badge key={modulo} variant="tag" className="block max-w-full truncate" title={modulo}>
          {modulo}
        </Badge>
      ))}
    </span>
  )
}

function ContatoCell({ atendimento }: { atendimento: Atendimento }) {
  return (
    <TableCell className="max-w-[120px]">
      <p className="truncate" title={atendimento.contato.nome}>
        {atendimento.contato.nome}
      </p>
      <p className="mono-num caption text-ink-faint">{formatPhone(atendimento.contato.telefone)}</p>
    </TableCell>
  )
}

// --- a tabela, nas duas versões --------------------------------------------

// A: o achado numa sub-linha da largura toda, embaixo da linha do atendimento. A
// linha do atendimento perde a borda de baixo, e o par fica com uma borda só.
function Tabela({ lista, termo }: { lista: Atendimento[]; termo: string }) {
  const colunas = 9
  return (
    <Table containerClassName="min-h-0 flex-1 overflow-y-auto">
      <TableHeader className="sticky top-0 z-10 in-data-[contrast=high]:bg-background">
        <TableRow>
          <Cabecalhos />
        </TableRow>
      </TableHeader>
      <TableBody>
        {lista.map((atendimento) => {
          const achado = achadoDoAtendimento(atendimento, termo)
          return (
            <Fragment key={atendimento.id}>
              <TableRow className={cn('relative', achado && 'border-b-0')}>
                <Celulas atendimento={atendimento} />
              </TableRow>
              {achado && (
                <TableRow className="relative hover:bg-transparent">
                  <TableCell colSpan={colunas} className="px-4 pt-0 pb-2.5">
                    <LinhaDoAchado achado={achado} termo={termo} />
                    {/* O trecho faz parte do resultado: o clique nele também abre o
                        atendimento, sem virar um segundo link para o leitor de tela. */}
                    <Link
                      to={`/atendimentos/${atendimento.id}`}
                      aria-hidden
                      tabIndex={-1}
                      onClick={(evento) => evento.preventDefault()}
                      className="absolute inset-0"
                    />
                  </TableCell>
                </TableRow>
              )}
            </Fragment>
          )
        })}
      </TableBody>
    </Table>
  )
}

function Cabecalhos() {
  return (
    <>
      <TableHead>Protocolo</TableHead>
      <TableHead>Data</TableHead>
      <TableHead>Contato</TableHead>
      <TableHead>Órgão</TableHead>
      <TableHead>Setor</TableHead>
      <TableHead>Responsável</TableHead>
      <TableHead>Assunto</TableHead>
      <TableHead>Módulos</TableHead>
      <TableHead>Situação</TableHead>
    </>
  )
}

function Celulas({ atendimento }: { atendimento: Atendimento }) {
  return (
    <>
      <TableCell className="mono-num caption whitespace-nowrap">
        <Link
          to={`/atendimentos/${atendimento.id}`}
          onClick={(evento) => evento.preventDefault()}
          title="Abrir o atendimento (no protótipo, sem sair da tela)"
          className="body-strong underline-offset-2 after:absolute after:inset-0 hover:text-accent-strong hover:underline"
        >
          {atendimento.protocolo}
        </Link>
      </TableCell>
      <TableCell className="mono-num caption whitespace-nowrap">
        {formatDateTime(atendimento.encerradoEm)}
      </TableCell>
      <ContatoCell atendimento={atendimento} />
      <TableCell
        className="max-w-[110px] truncate"
        title={organizationLabel(atendimento.orgao.nome, atendimento.orgao.municipio)}
      >
        {atendimento.orgao.nome}
      </TableCell>
      <TableCell className="max-w-[110px] truncate" title={atendimento.setor}>
        {atendimento.setor}
      </TableCell>
      <TableCell className="max-w-[100px] truncate" title={atendimento.responsavel ?? undefined}>
        {atendimento.responsavel ?? <span className="text-ink-faint">—</span>}
      </TableCell>
      <TableCell className="max-w-[110px] truncate" title={atendimento.assunto ?? undefined}>
        {atendimento.assunto ?? <span className="text-ink-faint">—</span>}
      </TableCell>
      <TableCell>
        <Modulos modulos={atendimento.modulos} />
      </TableCell>
      <TableCell>
        <Situacao atendimento={atendimento} />
      </TableCell>
    </>
  )
}

// --- a lista do celular ----------------------------------------------------

// No celular a mesma lista vira cartões. O achado fica onde ele fica no desktop de
// cada versão: no fim do cartão (A) ou logo abaixo do contato (B).
function Cartao({ atendimento, termo }: { atendimento: Atendimento; termo: string }) {
  const achado = achadoDoAtendimento(atendimento, termo)
  const linha = achado && <LinhaDoAchado achado={achado} termo={termo} className="mt-0.5" />
  return (
    <li className="relative flex flex-col gap-1 border-b border-line-soft px-4 py-3 last:border-0">
      <div className="flex items-center gap-2">
        <Link
          to={`/atendimentos/${atendimento.id}`}
          onClick={(evento) => evento.preventDefault()}
          title="Abrir o atendimento (no protótipo, sem sair da tela)"
          className="mono-num body-strong text-accent-strong underline-offset-2 after:absolute after:inset-0 hover:underline"
        >
          {atendimento.protocolo}
        </Link>
        <span className="ml-auto flex items-center gap-1.5">
          {atendimento.canal === 'phone' && <PhoneTag />}
          <Badge tone={atendimento.encerramento === 'cancelled' ? 'danger' : 'neutral'}>
            {closureTypeLabels[atendimento.encerramento]}
          </Badge>
        </span>
      </div>
      <p className="body-strong truncate">{atendimento.contato.nome}</p>
      <p className="caption text-ink-faint">
        <span className="mono-num">{formatPhone(atendimento.contato.telefone)}</span>
        {' · '}
        {atendimento.orgao.municipio}
        {atendimento.transferidoPara && ` · para ${atendimento.transferidoPara}`}
      </p>
      <div className="caption flex flex-wrap items-center gap-x-1.5 text-ink-faint">
        <span className="mono-num">{formatDateTime(atendimento.encerradoEm)}</span>
        {atendimento.responsavel && <span>· {atendimento.responsavel}</span>}
        <span>· {atendimento.setor}</span>
      </div>
      {atendimento.assunto && <p className="body-sm line-clamp-2">{atendimento.assunto}</p>}
      {linha}
    </li>
  )
}

function ListaCelular({ lista, termo }: { lista: Atendimento[]; termo: string }) {
  if (lista.length === 0) {
    return (
      <Empty>
        <EmptyMedia>
          <Inbox strokeWidth={1.7} aria-hidden />
        </EmptyMedia>
        <EmptyDescription>Nenhum chamado encontrado.</EmptyDescription>
      </Empty>
    )
  }
  return (
    <ul aria-label="Atendimentos">
      {lista.map((atendimento) => (
        <Cartao key={atendimento.id} atendimento={atendimento} termo={termo} />
      ))}
    </ul>
  )
}

// --- a tela ----------------------------------------------------------------

const periodos = ['Todo o período', 'Hoje', '7 dias', '30 dias', 'Datas']

const canalItens = [
  { value: 'all', label: 'Todos' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'telefone', label: 'Telefone' },
]

const larguraCampo = 'w-full sm:w-[calc(190px*var(--text-scale))]'

// Os filtros de hoje, sem ação no protótipo: o que muda nesta tela é a busca.
function CamposDeFiltro() {
  return (
    <>
      <Field className={larguraCampo}>
        <FieldLabel htmlFor="prototipo-canal">Canal</FieldLabel>
        <Select items={canalItens} value="all" onValueChange={() => {}}>
          <SelectTrigger id="prototipo-canal">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {canalItens.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field className={larguraCampo}>
        <FieldLabel htmlFor="prototipo-setor">Setor</FieldLabel>
        <Select
          items={[{ value: 'all', label: 'Todos os setores' }]}
          value="all"
          onValueChange={() => {}}
        >
          <SelectTrigger id="prototipo-setor">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os setores</SelectItem>
          </SelectContent>
        </Select>
      </Field>
      <Field className={larguraCampo}>
        <FieldLabel htmlFor="prototipo-responsavel">Responsável</FieldLabel>
        <Select
          items={[{ value: 'all', label: 'Todos os responsáveis' }]}
          value="all"
          onValueChange={() => {}}
        >
          <SelectTrigger id="prototipo-responsavel">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os responsáveis</SelectItem>
          </SelectContent>
        </Select>
      </Field>
      <Field className={larguraCampo}>
        <FieldLabel htmlFor="prototipo-modulo">Módulo</FieldLabel>
        <Input id="prototipo-modulo" placeholder="Parte do módulo" readOnly />
      </Field>
      <Field className="w-full sm:w-[calc(220px*var(--text-scale))]">
        <FieldLabel htmlFor="prototipo-assunto">Assunto</FieldLabel>
        <Input id="prototipo-assunto" placeholder="Parte do assunto" readOnly />
      </Field>
    </>
  )
}

const periodosChips = (
  <ToggleGroup aria-label="Período" value={['all']} onValueChange={() => {}}>
    {periodos.map((periodo, indice) => (
      <ToggleGroupItem key={periodo} value={indice === 0 ? 'all' : periodo}>
        {periodo}
      </ToggleGroupItem>
    ))}
  </ToggleGroup>
)

function Filtros({
  termo,
  onTermo,
  total,
}: {
  termo: string
  onTermo: (valor: string) => void
  total: number
}) {
  return (
    <>
      {/* Celular: a busca, o período e o Novo atendimento ficam à vista; só os campos
          de filtro rolam, como na regra 34. */}
      <div className="flex flex-col gap-(--space-12) md:hidden">
        <div className="flex items-center gap-2">
          <SearchBox
            value={termo}
            onChange={onTermo}
            onClear={() => onTermo('')}
            label="Buscar chamados"
            placeholder="Protocolo, contato, telefone, órgão ou texto"
            className="max-w-none flex-1"
          />
          <Button size="icon" aria-label="Novo atendimento" title="Novo atendimento">
            <Plus strokeWidth={1.7} aria-hidden />
          </Button>
        </div>
        <div className="overflow-x-auto [&_[data-slot=toggle-group]]:flex-nowrap">
          {periodosChips}
        </div>
        <div className="flex max-h-[130px] min-h-0 flex-wrap items-end gap-(--space-12) overflow-y-auto">
          <CamposDeFiltro />
        </div>
        {termo.trim() && (
          <p className="caption text-ink-soft" aria-live="polite">
            {total === 1 ? '1 chamado' : `${total} chamados`} para{' '}
            <strong className="font-medium text-ink">“{termo.trim()}”</strong>
          </p>
        )}
      </div>

      {/* Desktop: a busca, o período e o Novo atendimento, e os filtros embaixo. */}
      <div className="hidden flex-col gap-(--space-12) md:flex">
        <div className="flex flex-wrap items-center justify-between gap-(--space-12)">
          <SearchBox
            value={termo}
            onChange={onTermo}
            onClear={() => onTermo('')}
            label="Buscar chamados"
            placeholder="Protocolo, contato, telefone, órgão ou texto"
          />
          <div className="flex flex-wrap items-center gap-(--space-12)">
            {periodosChips}
            <Button>
              <Plus strokeWidth={1.7} aria-hidden />
              Novo atendimento
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-(--space-12)">
          <CamposDeFiltro />
        </div>
      </div>
    </>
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
          <p className="body-strong truncate">Thiago</p>
          <p className="caption truncate text-ink-soft">Administrador</p>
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

type Tema = 'claro' | 'escuro'

const params = new URLSearchParams(window.location.search)
const temaParam = (params.get('tema') ?? 'claro') as Tema
const termoParam = params.get('termo') ?? 'souza'

export default function Prototype606() {
  const tema: Tema = temaParam === 'escuro' ? 'escuro' : 'claro'
  const [termo, setTermo] = useState(termoParam)

  useEffect(() => {
    document.documentElement.dataset.theme = tema === 'escuro' ? 'dark' : 'light'
  }, [tema])

  // O termo fica no endereço, para o link do print abrir o mesmo resultado.
  useEffect(() => {
    const url = new URL(window.location.href)
    if (termo) url.searchParams.set('termo', termo)
    else url.searchParams.delete('termo')
    window.history.replaceState(null, '', url)
  }, [termo])

  const lista = atendimentos.filter((atendimento) => combina(atendimento, termo))

  return (
    <Shell tema={tema}>
      <div className="flex min-h-0 flex-1 flex-col overflow-clip [&>header]:shrink-0">
        <Topbar breadcrumb="Suporte Sistemas" title="Atendimentos" />
        <div className="mx-auto flex min-h-0 w-full max-w-(--content-max) flex-1 flex-col gap-4 overflow-hidden px-4 py-4 md:px-[30px] md:py-[30px]">
          <Filtros termo={termo} onTermo={setTermo} total={lista.length} />

          <Card className="min-h-0 flex-1 gap-0 py-0">
            {lista.length > 0 ? (
              <>
                <div className="hidden min-h-0 flex-1 md:flex">
                  <Tabela lista={lista} termo={termo} />
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto md:hidden">
                  <ListaCelular lista={lista} termo={termo} />
                </div>
              </>
            ) : (
              <Empty>
                <EmptyMedia>
                  <Inbox strokeWidth={1.7} aria-hidden />
                </EmptyMedia>
                <EmptyDescription>Nenhum chamado encontrado.</EmptyDescription>
              </Empty>
            )}
            <Pagination
              page={1}
              pageSize={20}
              total={37}
              noun={['chamado', 'chamados']}
              onPage={() => {}}
            />
          </Card>
        </div>
      </div>
    </Shell>
  )
}
