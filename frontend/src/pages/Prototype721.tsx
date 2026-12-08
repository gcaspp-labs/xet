// PROTÓTIPO #721 — descartável, não vai para a main.
// Contatos: lista responsiva (tabela no computador, cartões no celular) sem rolagem
// horizontal, com nome e as três ações à vista, e Novo chamado a partir da linha.
//   ?prototype=721&variante=A|B|C&tela=lista|novo|chamado
//   &estado=normal|ja-aberto|atendente|admin|admin-escolhido|sem-telefone|surgiu|sucesso|aberto
//   &tema=claro|escuro&captura=1
// Dados fictícios (o repositório é público).
import {
  ArrowUp,
  Bell,
  BookUser,
  Boxes,
  Building2,
  Check,
  ClipboardCheck,
  Download,
  Info,
  Landmark,
  LayoutDashboard,
  Menu,
  MessageSquarePlus,
  MessagesSquare,
  Plus,
  QrCode,
  Tags,
  TriangleAlert,
} from 'lucide-react'
import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useState,
  useSyncExternalStore,
} from 'react'
import symbol from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo.svg'
import symbolDark from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo-escuro.svg'
import { ContactAvatar } from '@/components/ContactAvatar'
import { Pagination } from '@/components/Pagination'
import { SearchBox } from '@/components/SearchBox'
import { SortableTableHead } from '@/components/SortableTableHead'
import { FormDialog } from '@/components/FormDialog'
import { PageContent, Topbar } from '@/components/Topbar'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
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
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'
import { formatCnpj, formatPhone } from '@/lib/format'
import { cn } from '@/lib/utils'

type Variante = 'A' | 'B' | 'C'
type Tela = 'lista' | 'novo' | 'chamado'
type Estado =
  | 'normal'
  | 'ja-aberto'
  | 'atendente'
  | 'admin'
  | 'admin-escolhido'
  | 'sem-telefone'
  | 'surgiu'
  | 'sucesso'
  | 'aberto'
type Tema = 'claro' | 'escuro'

// Ponto de troca entre a tabela e os cartões, em largura de janela: com a barra lateral
// (258px) e o recuo da página (60px), é a menor largura em que as colunas cabem sem
// rolagem horizontal. Vale para A e B; a C já é cartão em qualquer largura.
const LARGURA_TABELA = 1080

const params = new URLSearchParams(window.location.search)
const varianteInicial = (params.get('variante') ?? 'A') as Variante
const telaInicial = (params.get('tela') ?? 'lista') as Tela
const estadoInicial = (params.get('estado') ?? 'atendente') as Estado
const contatoInicial = Number(params.get('contato') ?? '1')
const temaInicial = (params.get('tema') ?? 'claro') as Tema
const captura = params.get('captura') === '1'

// --- dados fictícios -------------------------------------------------------

type Contato = {
  id: number
  nome: string
  telefone: string | null
  orgao: string | null
  municipio: string | null
  cnpj: string | null
  setores: { nome: string; modulo?: string }[]
}

const contatos: Contato[] = [
  {
    id: 1,
    nome: 'Maria Aparecida Oliveira de Souza',
    telefone: '5519999990001',
    orgao: 'Prefeitura Municipal de Hortolândia',
    municipio: 'Hortolândia',
    cnpj: '11222333000181',
    setores: [{ nome: 'Suporte Sistemas', modulo: 'Protocolo' }, { nome: 'Tributos' }],
  },
  {
    id: 2,
    nome: 'João Pereira da Silva Santos Filho',
    telefone: null,
    orgao: 'Prefeitura Municipal de Sumaré',
    municipio: 'Sumaré',
    cnpj: null,
    setores: [{ nome: 'Financeiro', modulo: 'Arrecadação' }],
  },
  {
    id: 3,
    nome: 'Ana Clara Menezes dos Santos',
    telefone: '5519988880042',
    orgao: 'Instituto de Previdência dos Servidores Públicos Municipais de Itupeva',
    municipio: 'Itupeva',
    cnpj: '12ABC34501DE35',
    setores: [{ nome: 'Social', modulo: 'GED' }, { nome: 'Folha de pagamento' }],
  },
  {
    id: 4,
    nome: 'Carlos Eduardo Nogueira',
    telefone: '5519977770033',
    orgao: null,
    municipio: null,
    cnpj: null,
    setores: [{ nome: 'Suporte Sistemas', modulo: 'Protocolo' }],
  },
  {
    id: 5,
    nome: 'Regina da Conceição Albuquerque e Silva',
    telefone: '5519966660022',
    orgao: 'Câmara Municipal de Valinhos',
    municipio: 'Valinhos',
    cnpj: '44555666000177',
    setores: [],
  },
  {
    id: 6,
    nome: 'Paulo Henrique Ferreira Lima',
    telefone: '5519955550011',
    orgao: 'Serviço Autônomo de Água e Esgoto de Indaiatuba',
    municipio: 'Indaiatuba',
    cnpj: '77888999000122',
    setores: [{ nome: 'Saneamento', modulo: 'Protocolo' }, { nome: 'Arrecadação' }],
  },
  {
    id: 7,
    nome: 'Fernanda Souza Batista',
    telefone: '5519944440009',
    orgao: 'Prefeitura Municipal de Monte Mor',
    municipio: 'Monte Mor',
    cnpj: '11223344000155',
    setores: [{ nome: 'Educação' }, { nome: 'Saúde' }],
  },
  {
    id: 8,
    nome: 'Antônio Carlos Rodrigues',
    telefone: '5519933330007',
    orgao: 'Fundação Municipal de Saúde de Campinas',
    municipio: 'Campinas',
    cnpj: '22334455000166',
    setores: [{ nome: 'Saúde', modulo: 'Agendamento' }],
  },
  {
    id: 9,
    nome: 'Juliana Alves Pereira',
    telefone: '5519922220005',
    orgao: 'Prefeitura Municipal de Elias Fausto',
    municipio: 'Elias Fausto',
    cnpj: null,
    setores: [{ nome: 'Administração' }],
  },
  {
    id: 10,
    nome: 'Lucas Martins de Oliveira',
    telefone: '5519911110003',
    orgao: 'Prefeitura Municipal de Hortolândia',
    municipio: 'Hortolândia',
    cnpj: '11222333000181',
    setores: [{ nome: 'Suporte Sistemas', modulo: 'Folha' }],
  },
]

const maria = contatos[0]

const setoresDoUsuario = ['Suporte Sistemas', 'Financeiro', 'Tributos', 'Social']

const mensagemEnviada =
  'Olá, Maria. Sobre o IPTU do imóvel na Rua das Acácias: a guia foi reemitida hoje e já está disponível no portal. Qualquer dúvida, estamos à disposição.'

// --- apoio -----------------------------------------------------------------

function useMinWidth(min: number) {
  const query = `(min-width: ${min}px)`
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query)
      mql.addEventListener('change', onChange)
      return () => mql.removeEventListener('change', onChange)
    },
    () => window.matchMedia(query).matches,
  )
}

function trocarParam(mudancas: Record<string, string>) {
  const url = new URL(window.location.href)
  for (const [chave, valor] of Object.entries(mudancas)) {
    if (valor) url.searchParams.set(chave, valor)
    else url.searchParams.delete(chave)
  }
  window.location.href = url.toString()
}

// --- casca do app ----------------------------------------------------------

function Sidebar({ tema, ativo }: { tema: Tema; ativo: 'Contatos' | 'Atendimentos' }) {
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
      {item('Atendimentos', ClipboardCheck, ativo === 'Atendimentos')}
      {item('Chamados', MessagesSquare)}
      {item('Contatos', BookUser, ativo === 'Contatos')}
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
  ativo = 'Contatos',
}: {
  tema: Tema
  children: ReactNode
  ativo?: 'Contatos' | 'Atendimentos'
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
        <Sidebar tema={tema} ativo={ativo} />
        {/* A Topbar é sticky dentro do main; aqui o main já começa abaixo da barra do app. */}
        <main
          className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto"
          style={{ '--header-height': '0px' } as CSSProperties}
        >
          {children}
        </main>
      </div>
    </div>
  )
}

// --- lista -----------------------------------------------------------------

function AcoesContato({
  contato,
  onNovo,
  empilhar = false,
  className,
}: {
  contato: Contato
  onNovo: () => void
  // Em espaço apertado, o Novo chamado fica numa linha e Histórico/Editar na de baixo,
  // sempre à vista, sem esconder nada em menu.
  empilhar?: boolean
  className?: string
}) {
  const secundarias = (
    <div className="flex items-center gap-1">
      <Button size="sm" variant="ghost" aria-label={`Histórico de ${contato.nome}`}>
        Histórico
      </Button>
      <Button size="sm" variant="ghost" aria-label={`Editar ${contato.nome}`}>
        Editar
      </Button>
    </div>
  )
  return (
    <div
      className={cn(
        'flex items-center gap-1',
        empilhar ? 'flex-col items-end xl:flex-row' : 'flex-wrap',
        className,
      )}
    >
      <Button
        size="sm"
        variant="outline"
        aria-label={`Novo chamado para ${contato.nome}`}
        onClick={onNovo}
      >
        Novo chamado
      </Button>
      {secundarias}
    </div>
  )
}

// O órgão na lista de Contatos (spec #718): o nome em cima e, abaixo, "município · CNPJ";
// sem CNPJ, só o município; sem órgão, "Sem órgão".
function Orgao({ contato }: { contato: Contato }) {
  if (!contato.orgao) {
    return <span className="text-ink-faint">Sem órgão</span>
  }
  return (
    <>
      <p className="break-words">{contato.orgao}</p>
      <p className="caption flex flex-wrap gap-x-1 text-ink-faint">
        <span className="min-w-0 break-words">{contato.municipio}</span>
        {contato.cnpj && (
          <span className="mono-num whitespace-nowrap">· {formatCnpj(contato.cnpj)}</span>
        )}
      </p>
    </>
  )
}

function Setores({ contato }: { contato: Contato }) {
  if (contato.setores.length === 0) {
    return <span className="text-ink-faint">Sem setor</span>
  }
  return (
    <ul className="flex flex-col gap-1">
      {contato.setores.map((setor) => (
        <li key={setor.nome} className="flex flex-wrap items-center gap-2">
          {setor.nome}
          {setor.modulo && <Badge variant="tag">{setor.modulo}</Badge>}
        </li>
      ))}
    </ul>
  )
}

function ContatoNome({ contato }: { contato: Contato }) {
  return (
    <div className="flex items-start gap-2.5">
      <ContactAvatar contact={{ id: contato.id, name: contato.nome, photoVersion: null }} />
      <div className="min-w-0">
        <p className="body-strong break-words">{contato.nome}</p>
        <p className="mono-num caption text-ink-faint">
          {contato.telefone ? formatPhone(contato.telefone) : 'Sem telefone'}
        </p>
      </div>
    </div>
  )
}

// A tabela de A: quatro colunas com largura fixa, o órgão na segunda linha e as ações à
// direita, quebrando para duas linhas se faltar espaço, nunca para fora da largura.
function LinhaA({ contato, onNovo }: { contato: Contato; onNovo: () => void }) {
  return (
    <TableRow>
      <TableCell className="px-3 py-3 align-top whitespace-normal">
        <ContatoNome contato={contato} />
      </TableCell>
      <TableCell className="px-3 py-3 align-top whitespace-normal">
        <Orgao contato={contato} />
      </TableCell>
      <TableCell className="px-3 py-3 align-top whitespace-normal">
        <Setores contato={contato} />
      </TableCell>
      <TableCell className="px-3 py-3 align-top whitespace-normal">
        <AcoesContato contato={contato} onNovo={onNovo} empilhar className="justify-end" />
      </TableCell>
    </TableRow>
  )
}

// A tabela de B: o nome e as ações na mesma célula, lado a lado (ou empilhados quando a
// largura aperta), e depois órgão e setores.
function LinhaB({ contato, onNovo }: { contato: Contato; onNovo: () => void }) {
  return (
    <TableRow>
      <TableCell className="px-3 py-3 align-top whitespace-normal">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
          <div className="min-w-[9rem] flex-1">
            <ContatoNome contato={contato} />
          </div>
          <AcoesContato contato={contato} onNovo={onNovo} />
        </div>
      </TableCell>
      <TableCell className="px-3 py-3 align-top whitespace-normal">
        <Orgao contato={contato} />
      </TableCell>
      <TableCell className="px-3 py-3 align-top whitespace-normal">
        <Setores contato={contato} />
      </TableCell>
    </TableRow>
  )
}

// O cartão usado no celular e, na variante C, em qualquer largura: nome e as três ações
// juntos, o órgão e os setores abaixo.
function CartaoContato({
  contato,
  onNovo,
  largo = false,
}: {
  contato: Contato
  onNovo: () => void
  largo?: boolean
}) {
  return (
    <li
      className={cn(
        'flex flex-col gap-2 border-b border-line-soft px-4 py-3 last:border-0',
        largo && 'md:px-6 md:py-3.5',
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <div className="min-w-[10rem] flex-1">
          <ContatoNome contato={contato} />
        </div>
        <AcoesContato contato={contato} onNovo={onNovo} className="md:justify-end" />
      </div>
      <div className="flex flex-col gap-1 pl-[42px]">
        <Orgao contato={contato} />
        <Setores contato={contato} />
      </div>
    </li>
  )
}

function Cartoes({
  contatosDaLista,
  onNovo,
  largo,
}: {
  contatosDaLista: Contato[]
  onNovo: (contato: Contato) => void
  largo?: boolean
}) {
  return (
    <ul aria-label="Contatos">
      {contatosDaLista.map((contato) => (
        <CartaoContato
          key={contato.id}
          contato={contato}
          largo={largo}
          onNovo={() => onNovo(contato)}
        />
      ))}
    </ul>
  )
}

function BarraOrdenacao() {
  return (
    <div className="flex items-center gap-2 border-b border-line-soft px-4 py-2">
      <label htmlFor="contatos-ordem" className="caption shrink-0 text-ink-faint">
        Ordenar por
      </label>
      <Select items={[{ value: 'nome', label: 'Contato' }]} value="nome" onValueChange={() => {}}>
        <SelectTrigger id="contatos-ordem" size="sm" className="w-[180px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="nome">Contato</SelectItem>
          <SelectItem value="orgao">Órgão</SelectItem>
        </SelectContent>
      </Select>
      <Button variant="outline" size="icon" aria-label="Ordem crescente, inverter para decrescente">
        <ArrowUp strokeWidth={1.7} aria-hidden />
      </Button>
    </div>
  )
}

function TabelaA({ lista, onNovo }: { lista: Contato[]; onNovo: (contato: Contato) => void }) {
  const [coluna, setColuna] = useState('nome')
  const [direcao, setDirecao] = useState<'asc' | 'desc'>('asc')
  const sortList = {
    column: coluna,
    direction: direcao,
    toggleSort: (proxima: string) => {
      if (proxima === coluna) {
        setDirecao(direcao === 'asc' ? 'desc' : 'asc')
      } else {
        setColuna(proxima)
        setDirecao('asc')
      }
    },
  }
  return (
    <Table className="table-fixed">
      <colgroup>
        <col className="w-[26%]" />
        <col className="w-[26%]" />
        <col className="w-[23%]" />
        <col className="w-[25%]" />
      </colgroup>
      <TableHeader>
        <TableRow>
          <SortableTableHead label="Contato" column="nome" list={sortList} />
          <SortableTableHead label="Órgão" column="orgao" list={sortList} />
          <TableHead>Setores e módulos</TableHead>
          <TableHead className="text-right">
            <span className="sr-only">Ações</span>
            <span aria-hidden className="caption text-ink-faint">
              Ações
            </span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {lista.map((contato) => (
          <LinhaA key={contato.id} contato={contato} onNovo={() => onNovo(contato)} />
        ))}
      </TableBody>
    </Table>
  )
}

function TabelaB({ lista, onNovo }: { lista: Contato[]; onNovo: (contato: Contato) => void }) {
  const [coluna, setColuna] = useState('nome')
  const [direcao, setDirecao] = useState<'asc' | 'desc'>('asc')
  const sortList = {
    column: coluna,
    direction: direcao,
    toggleSort: (proxima: string) => {
      if (proxima === coluna) {
        setDirecao(direcao === 'asc' ? 'desc' : 'asc')
      } else {
        setColuna(proxima)
        setDirecao('asc')
      }
    },
  }
  return (
    <Table className="table-fixed">
      <colgroup>
        <col className="w-[52%]" />
        <col className="w-[27%]" />
        <col className="w-[21%]" />
      </colgroup>
      <TableHeader>
        <TableRow>
          <SortableTableHead label="Contato" column="nome" list={sortList} />
          <SortableTableHead label="Órgão" column="orgao" list={sortList} />
          <TableHead>Setores e módulos</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {lista.map((contato) => (
          <LinhaB key={contato.id} contato={contato} onNovo={() => onNovo(contato)} />
        ))}
      </TableBody>
    </Table>
  )
}

function Filtros() {
  const [setor, setSetor] = useState('all')
  return (
    <div className="flex flex-wrap gap-2">
      <Select
        items={[
          { value: 'all', label: 'Todos os setores' },
          ...setoresDoUsuario.map((nome, indice) => ({
            value: String(indice + 1),
            label: nome,
          })),
        ]}
        value={setor}
        onValueChange={(valor) => valor && setSetor(valor)}
      >
        <SelectTrigger aria-label="Filtrar por setor" className="w-[200px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todos os setores</SelectItem>
          {setoresDoUsuario.map((nome, indice) => (
            <SelectItem key={nome} value={String(indice + 1)}>
              {nome}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select
        items={[{ value: 'all', label: 'Todos os módulos' }]}
        value="all"
        onValueChange={() => {}}
      >
        <SelectTrigger aria-label="Filtrar por módulo" className="w-[200px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todos os módulos</SelectItem>
        </SelectContent>
      </Select>
      <Select
        items={[{ value: 'all', label: 'Todos os municípios' }]}
        value="all"
        onValueChange={() => {}}
      >
        <SelectTrigger aria-label="Filtrar por município" className="w-[200px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todos os municípios</SelectItem>
        </SelectContent>
      </Select>
      <Select
        items={[{ value: 'all', label: 'Todos os órgãos' }]}
        value="all"
        onValueChange={() => {}}
      >
        <SelectTrigger aria-label="Filtrar por órgão" className="w-[260px] max-w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todos os órgãos</SelectItem>
        </SelectContent>
      </Select>
    </div>
  )
}

function TelaLista({
  variante,
  estado,
  onNovo,
}: {
  variante: Variante
  estado: Estado
  onNovo: (contato: Contato) => void
}) {
  const larga = useMinWidth(LARGURA_TABELA)
  const [busca, setBusca] = useState('')
  const tabela = variante !== 'C' && larga
  return (
    <PageContent>
      <SearchBox
        value={busca}
        onChange={setBusca}
        label="Buscar contatos"
        placeholder="Nome, município, telefone ou CNPJ"
      />
      <Filtros />
      <Card className="gap-0 py-0">
        {tabela ? (
          variante === 'A' ? (
            <TabelaA lista={contatos} onNovo={onNovo} />
          ) : (
            <TabelaB lista={contatos} onNovo={onNovo} />
          )
        ) : (
          <>
            {variante === 'C' && <BarraOrdenacao />}
            <Cartoes contatosDaLista={contatos} onNovo={onNovo} largo={variante === 'C'} />
          </>
        )}
        <Pagination
          page={1}
          pageSize={20}
          total={137}
          noun={['contato', 'contatos']}
          onPage={() => {}}
        />
      </Card>
      {estado === 'ja-aberto' && (
        <ToastProto tom="neutro">
          O contato já tem um chamado aberto no setor. Abrindo o chamado…
        </ToastProto>
      )}
    </PageContent>
  )
}

// --- janela Novo chamado ---------------------------------------------------

function ResumoContato({ contato }: { contato: Contato }) {
  return (
    <div className="min-w-0">
      <p className="body-strong break-words">{contato.nome}</p>
      <p className="caption break-words text-ink-faint">
        <span className="mono-num">
          {contato.telefone ? formatPhone(contato.telefone) : 'Sem telefone'}
        </span>
        {' · '}
        {contato.orgao ?? 'Sem órgão'}
      </p>
    </div>
  )
}

function JanelaNovoChamado({ estado }: { estado: Estado }) {
  const contatoInicialDoParam = contatos.find((item) => item.id === contatoInicial) ?? maria
  const [setor, setSetor] = useState<string | undefined>(
    estado === 'admin-escolhido' ? '1' : undefined,
  )
  const [contato, setContato] = useState<Contato>(
    contatos.find((item) => item.id === contatoInicial) ?? maria,
  )
  const [trocando, setTrocando] = useState(false)
  const [mensagem, setMensagem] = useState(mensagemEnviada)
  const admin = estado === 'admin' || estado === 'admin-escolhido'
  const semTelefone = estado === 'sem-telefone'
  const surgiu = estado === 'surgiu'

  if (semTelefone) {
    return (
      <FormDialog
        locked
        open
        onOpenChange={() => {}}
        title="Novo chamado"
        description="A mensagem sai pelo número do setor e o chamado fica com você."
        cancelLabel="Fechar"
        pending={false}
        onSubmit={() => {}}
      >
        <Alert variant="warning">
          <TriangleAlert strokeWidth={1.7} aria-hidden />
          <AlertDescription>
            Este contato não tem telefone. Cadastre o telefone no contato para iniciar o chamado.
          </AlertDescription>
        </Alert>
        <Field>
          <FieldLabel>Contato</FieldLabel>
          <ResumoContato contato={contatoInicialDoParam} />
        </Field>
      </FormDialog>
    )
  }

  return (
    <FormDialog
      locked
      open
      onOpenChange={() => {}}
      title="Novo chamado"
      description="A mensagem sai pelo número do setor e o chamado fica com você."
      submitLabel={surgiu ? 'Abrir chamado' : 'Enviar'}
      pending={false}
      submitDisabled={admin && setor === undefined}
      onSubmit={() => {}}
    >
      {surgiu && (
        <Alert variant="warning">
          <TriangleAlert strokeWidth={1.7} aria-hidden />
          <AlertDescription>
            Enquanto você escrevia, abriu-se um chamado para este contato neste setor. A mensagem
            não será enviada.
          </AlertDescription>
        </Alert>
      )}
      {admin && (
        <Field>
          <FieldLabel htmlFor="novo-chamado-setor">Setor</FieldLabel>
          <Select
            items={setoresDoUsuario.map((nome, indice) => ({
              value: String(indice + 1),
              label: nome,
            }))}
            value={setor ?? null}
            onValueChange={(valor) => {
              if (!valor) {
                return
              }
              setSetor(valor)
              // Trocar o setor mantém o contato já escolhido (spec #718).
            }}
          >
            <SelectTrigger id="novo-chamado-setor" className="w-full">
              <SelectValue placeholder="Escolha um setor" />
            </SelectTrigger>
            <SelectContent>
              {setoresDoUsuario.map((nome, indice) => (
                <SelectItem key={nome} value={String(indice + 1)}>
                  {nome}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldDescription>O chamado sai pelo número do setor escolhido.</FieldDescription>
        </Field>
      )}
      <Field>
        <FieldLabel>Contato</FieldLabel>
        {trocando ? (
          <div className="flex flex-col gap-3">
            <SearchBox
              value=""
              onChange={() => {}}
              label="Buscar contato"
              placeholder="Nome, município, telefone ou CNPJ"
              autoFocus
            />
            <ul aria-label="Contatos" className="flex flex-col divide-y divide-line-soft">
              {contatos.slice(0, 3).map((opcao) => (
                <li key={opcao.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setContato(opcao)
                      setTrocando(false)
                    }}
                    className="w-full min-w-0 rounded-(--radius-7) px-2 py-2 text-left transition-colors hover:bg-muted"
                  >
                    <ResumoContato contato={opcao} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <ResumoContato contato={contato} />
            </div>
            <Button type="button" variant="ghost" size="sm" onClick={() => setTrocando(true)}>
              Trocar
            </Button>
          </div>
        )}
      </Field>
      <Field>
        <FieldLabel htmlFor="novo-chamado-mensagem">Mensagem</FieldLabel>
        <Textarea
          id="novo-chamado-mensagem"
          value={mensagem}
          readOnly={surgiu}
          onChange={(event) => setMensagem(event.target.value)}
        />
      </Field>
    </FormDialog>
  )
}

// --- chamado aberto --------------------------------------------------------

function ToastProto({ tom, children }: { tom: 'sucesso' | 'neutro'; children: ReactNode }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[70] flex justify-center px-4">
      <div
        role="status"
        className="flex items-center gap-2 rounded-(--radius-8) border border-line bg-card px-3.5 py-2.5 shadow-lg"
      >
        {tom === 'sucesso' ? (
          <Check strokeWidth={1.7} className="size-[15px] text-success" aria-hidden />
        ) : (
          <Info strokeWidth={1.7} className="size-[15px] text-ink-soft" aria-hidden />
        )}
        <span className="body-sm">{children}</span>
      </div>
    </div>
  )
}

function TelaChamado({ estado }: { estado: Estado }) {
  const aberto = estado === 'aberto'
  const mensagens = aberto
    ? [
        {
          minha: false,
          texto: 'Bom dia! A guia do IPTU não está abrindo no portal.',
          hora: '09:42',
        },
        {
          minha: true,
          texto: 'Bom dia, Maria. Já estou verificando o portal e volto em instantes.',
          hora: '09:48',
        },
        {
          minha: false,
          texto: 'Obrigada!',
          hora: '09:49',
        },
      ]
    : [
        {
          minha: false,
          texto: 'Bom dia! A guia do IPTU não está abrindo no portal.',
          hora: '09:42',
        },
        { minha: true, texto: mensagemEnviada, hora: '10:06' },
      ]
  return (
    <>
      <Topbar
        breadcrumb="Suporte Sistemas"
        wrapTitle
        title="Maria Aparecida Oliveira de Souza"
        subtitle={
          <p className="caption text-ink-faint">
            <span className="mono-num">{formatPhone('5519999990001')}</span> · Prefeitura Municipal
            de Hortolândia
          </p>
        }
        action={
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" size="sm">
              Ver chamado
            </Button>
            <Button size="sm">Encerrar</Button>
          </div>
        }
      />
      <PageContent>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="status" tone="success">
            Em atendimento
          </Badge>
          <p className="caption text-ink-faint">
            Protocolo <span className="mono-num">{aberto ? '2026-000413' : '2026-000421'}</span> ·
            aberto hoje às <span className="mono-num">{aberto ? '10:12' : '10:06'}</span> · com Ana
            Paula Souza
          </p>
        </div>
        <Card className="flex min-h-[420px] flex-col gap-0 py-0">
          <div className="flex flex-1 flex-col gap-2 bg-muted/40 px-4 py-4">
            <ol className="flex flex-col gap-2">
              {mensagens.map((entrada, indice) => (
                <li
                  key={indice}
                  aria-label={entrada.minha ? 'Mensagem enviada' : 'Mensagem recebida'}
                  className={cn(
                    'flex max-w-[78%] flex-col gap-1',
                    entrada.minha ? 'items-end self-end' : 'items-start self-start',
                  )}
                >
                  <div
                    className={cn(
                      'flex min-w-0 flex-col gap-1 rounded-(--radius-12) border px-3 py-2',
                      entrada.minha
                        ? 'rounded-br-(--radius-6) border-primary bg-primary text-primary-foreground'
                        : 'rounded-bl-(--radius-6) border-line bg-card',
                    )}
                  >
                    <p className="break-words whitespace-pre-wrap">{entrada.texto}</p>
                    <span
                      className={cn(
                        'mono-num caption self-end',
                        entrada.minha ? 'text-primary-foreground' : 'text-ink-soft',
                      )}
                    >
                      {entrada.hora}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <div className="flex items-center gap-2 border-t border-line-soft bg-muted px-4 py-3">
            <p className="caption flex-1 text-ink-soft">Escreva uma mensagem…</p>
            <Button size="icon" aria-label="Enviar mensagem" disabled>
              <MessageSquarePlus strokeWidth={1.7} aria-hidden />
            </Button>
          </div>
        </Card>
      </PageContent>
      <ToastProto tom={aberto ? 'neutro' : 'sucesso'}>
        {aberto ? 'O contato já tem um chamado aberto no setor.' : 'Chamado iniciado'}
      </ToastProto>
    </>
  )
}

// --- seletor do protótipo --------------------------------------------------

const nomesVariante: Record<Variante, string> = {
  A: 'A (tabela, ações à direita)',
  B: 'B (tabela, ações junto ao nome)',
  C: 'C (cartões em qualquer largura)',
}

const nomesTela: Record<Tela, string> = {
  lista: 'Lista de Contatos',
  novo: 'Janela Novo chamado',
  chamado: 'Chamado aberto',
}

const nomesEstado: Record<Estado, string> = {
  normal: 'Lista normal',
  'ja-aberto': 'Já tem chamado (aviso)',
  atendente: 'Novo chamado · atendente',
  admin: 'Novo chamado · administrador sem setor',
  'admin-escolhido': 'Novo chamado · administrador com setor',
  'sem-telefone': 'Novo chamado · contato sem telefone',
  surgiu: 'Novo chamado · chamado surgiu enquanto escrevia',
  sucesso: 'Chamado aberto após o envio',
  aberto: 'Chamado já aberto no setor',
}

export default function Prototype721() {
  const [tema] = useState<Tema>(temaInicial)
  useEffect(() => {
    document.documentElement.dataset.theme = tema === 'escuro' ? 'dark' : 'light'
  }, [tema])

  const abrirNovo = (contato: Contato) => {
    // Sem telefone, a janela explica o motivo em vez de deixar a ação sem resposta.
    trocarParam({
      tela: 'novo',
      estado: contato.telefone ? 'atendente' : 'sem-telefone',
      contato: String(contato.id),
    })
  }

  return (
    <>
      <Shell tema={tema} ativo={telaInicial === 'chamado' ? 'Atendimentos' : 'Contatos'}>
        {telaInicial === 'chamado' ? (
          <TelaChamado estado={estadoInicial} />
        ) : (
          <>
            <Topbar
              breadcrumb="Helpdesk"
              title="Contatos"
              action={
                <div className="flex flex-wrap justify-end gap-2">
                  <Button variant="outline">
                    <Download strokeWidth={1.7} aria-hidden />
                    Importar contatos
                  </Button>
                  <Button>
                    <Plus strokeWidth={1.7} aria-hidden />
                    Novo contato
                  </Button>
                </div>
              }
            />
            <TelaLista variante={varianteInicial} estado={estadoInicial} onNovo={abrirNovo} />
          </>
        )}
      </Shell>
      {telaInicial === 'novo' && <JanelaNovoChamado estado={estadoInicial} />}

      {!captura && (
        <div className="fixed bottom-3 left-1/2 z-[60] flex max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-lg border border-line bg-card p-2 text-xs shadow-lg">
          <strong>Protótipo #721 · spec #718</strong>
          <label className="flex items-center gap-1">
            Variante
            <select
              aria-label="Variante"
              className="rounded-(--radius-7) border border-line bg-card px-1.5 py-1"
              value={varianteInicial}
              onChange={(event) => trocarParam({ variante: event.target.value })}
            >
              {(Object.keys(nomesVariante) as Variante[]).map((chave) => (
                <option key={chave} value={chave}>
                  {nomesVariante[chave]}
                </option>
              ))}
            </select>
          </label>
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
              aria-label="Estado"
              className="rounded-(--radius-7) border border-line bg-card px-1.5 py-1"
              value={estadoInicial}
              onChange={(event) => trocarParam({ estado: event.target.value })}
            >
              {(Object.keys(nomesEstado) as Estado[]).map((chave) => (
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
              onChange={(event) => trocarParam({ tema: event.target.value })}
            >
              <option value="claro">Claro</option>
              <option value="escuro">Escuro</option>
            </select>
          </label>
          <span className="basis-full text-center text-ink-faint">
            Tabela acima de {LARGURA_TABELA}px de janela; abaixo disso, cartões. Clique em “Novo
            chamado” numa linha para abrir a janela.
          </span>
        </div>
      )}
    </>
  )
}
