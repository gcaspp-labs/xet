// PROTÓTIPO #582 — descartável, não vai para a main.
// Plano: três versões da aba Histórico do contato no painel da direita da tela Chamados,
// trocáveis por ?variant=A|B|C, com os estados por ?estado=lista|busca|vazio|primeiro.
// A diferença entre as versões é onde e como aparece o trecho do resultado da busca.
// Telas: /chamados?prototype=582&variant=A&estado=busca&termo=boleto&tema=claro&bloco=queue
// Dados fictícios (o repositório é público).
import {
  AudioLines,
  Bell,
  BookUser,
  Boxes,
  Building2,
  ChevronDown,
  CircleCheck,
  ClipboardCheck,
  Inbox,
  Landmark,
  LayoutDashboard,
  MessageSquare,
  MessagesSquare,
  Paperclip,
  Plus,
  QrCode,
  Search,
  SearchX,
  SendHorizontal,
  Smile,
  Tag,
  Tags,
  UserCheck,
  X,
} from 'lucide-react'
import { type CSSProperties, type ReactNode, useEffect, useState } from 'react'
import { Link } from 'react-router'
import symbol from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo.svg'
import symbolDark from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo-escuro.svg'
import { PhoneTag } from '@/components/TicketChannel'
import { Topbar } from '@/components/Topbar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyMedia } from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formatDateTime, normalizeSearch, organizationLabel, ticketStatusLabel } from '@/lib/format'
import { cn } from '@/lib/utils'

// --- dados fictícios -------------------------------------------------------

type Situacao = 'queued' | 'in_progress' | 'pending' | 'closed'
type Origem = 'assunto' | 'mensagem' | 'resolucao' | 'transcricao'

type Chamado = {
  id: number
  protocolo: string
  situacao: Situacao
  encerramento: 'resolved' | 'transferred' | 'cancelled' | 'merged' | null
  canal: 'whatsapp' | 'phone'
  setor: string
  chegada: string
  assunto: string | null
  responsavel: string | null
  atual?: boolean
  mensagens?: string[]
  resolucao?: string
  transcricao?: string
}

const orgao = { nome: 'Prefeitura Municipal de Hortolândia', municipio: 'Hortolândia' }

// Do mais recente ao mais antigo, como o panel recebe do backend.
const chamados: Chamado[] = [
  {
    id: 145,
    protocolo: '2026-000145',
    situacao: 'in_progress',
    encerramento: null,
    canal: 'whatsapp',
    setor: 'Suporte Sistemas',
    chegada: '2026-12-01T09:38',
    assunto: 'Boleto do IPTU com data de vencimento errada',
    responsavel: 'Você',
    atual: true,
  },
  {
    id: 132,
    protocolo: '2026-000132',
    situacao: 'closed',
    encerramento: 'resolved',
    canal: 'whatsapp',
    setor: 'Suporte Sistemas',
    chegada: '2026-11-24T15:10',
    assunto: 'Cadastro desatualizado no portal do cidadão',
    responsavel: 'Ana Paula Ferreira',
    mensagens: [
      'Boa tarde! O e-mail do meu cadastro está errado e por isso não recebo o código.',
      'Consegui trocar a senha pelo aplicativo, obrigada!',
    ],
  },
  {
    id: 88,
    protocolo: '2026-000088',
    situacao: 'closed',
    encerramento: 'resolved',
    canal: 'whatsapp',
    setor: 'Tributos',
    chegada: '2026-11-12T14:02',
    assunto: 'Segunda via do IPTU 2026',
    responsavel: 'Bruno Lima',
    mensagens: [
      'Boa tarde, preciso da segunda via do boleto do IPTU 2026. O que chegou no meu e-mail é do ano passado e não consigo pagar.',
    ],
    resolucao: 'Segunda via enviada pelo WhatsApp. Vencimento confirmado em 10/02/2027.',
  },
  {
    id: 41,
    protocolo: '2026-000041',
    situacao: 'closed',
    encerramento: 'transferred',
    canal: 'phone',
    setor: 'Tributos',
    chegada: '2026-10-03T10:21',
    assunto: 'Isenção de IPTU para aposentado',
    responsavel: 'Bruno Lima',
    mensagens: ['Atendimento por telefone: a senhora trouxe o comprovante de aposentadoria.'],
    resolucao:
      'Isenção concedida a partir do exercício de 2027; o boleto do IPTU sai zerado para a senhora.',
  },
  {
    id: 12,
    protocolo: '2026-000012',
    situacao: 'closed',
    encerramento: 'resolved',
    canal: 'phone',
    setor: 'Suporte Sistemas',
    chegada: '2026-09-18T08:15',
    assunto: 'Acesso ao portal do cidadão',
    responsavel: 'Carla Souza',
    mensagens: ['Atendimento por telefone: não consegue entrar no portal do cidadão.'],
    transcricao:
      'Eu não consigo entrar no portal porque esqueci a senha e o e-mail de recuperação é aquele antigo, que eu não uso mais.',
    resolucao: 'Acesso restabelecido no atendimento, com o e-mail do cadastro atualizado.',
  },
  {
    id: 934,
    protocolo: '2025-000934',
    situacao: 'closed',
    encerramento: 'resolved',
    canal: 'whatsapp',
    setor: 'Tributos',
    chegada: '2025-07-22T11:40',
    assunto: 'Dúvida sobre a taxa de lixo',
    responsavel: 'Carla Souza',
    mensagens: ['A taxa de lixo vem junto com o IPTU ou é separada?'],
  },
  {
    id: 812,
    protocolo: '2025-000812',
    situacao: 'closed',
    encerramento: 'cancelled',
    canal: 'phone',
    setor: 'Suporte Sistemas',
    chegada: '2025-06-04T16:33',
    assunto: null,
    responsavel: null,
    mensagens: ['Ligação caiu antes do atendimento.'],
  },
  {
    id: 700,
    protocolo: '2025-000700',
    situacao: 'closed',
    encerramento: 'resolved',
    canal: 'whatsapp',
    setor: 'Protocolo',
    chegada: '2025-05-19T09:05',
    assunto: 'Certidão negativa de débitos',
    responsavel: 'Diego Martins',
    mensagens: ['Preciso da certidão negativa para um financiamento.'],
  },
]

// O outro chamado aberto da fila de "Meus chamados": trocar de chamado muda o
// contato e limpa a busca.
const joao: Chamado[] = [
  {
    id: 150,
    protocolo: '2026-000150',
    situacao: 'in_progress',
    encerramento: null,
    canal: 'whatsapp',
    setor: 'Suporte Sistemas',
    chegada: '2026-12-01T09:12',
    assunto: 'Código de acesso não chega por e-mail',
    responsavel: 'Você',
  },
  {
    id: 121,
    protocolo: '2026-000121',
    situacao: 'closed',
    encerramento: 'resolved',
    canal: 'whatsapp',
    setor: 'Protocolo',
    chegada: '2026-11-20T10:44',
    assunto: 'Alvará de funcionamento 2026',
    responsavel: 'Diego Martins',
    mensagens: ['O alvará venceu e preciso renovar antes da fiscalização.'],
  },
  {
    id: 96,
    protocolo: '2025-000096',
    situacao: 'closed',
    encerramento: 'cancelled',
    canal: 'phone',
    setor: 'Tributos',
    chegada: '2025-08-02T16:10',
    assunto: null,
    responsavel: null,
    mensagens: ['Ligação sobre a taxa de licença, sem continuidade.'],
  },
]

const rita: Chamado[] = [
  {
    id: 143,
    protocolo: '2026-000143',
    situacao: 'in_progress',
    encerramento: null,
    canal: 'whatsapp',
    setor: 'Protocolo',
    chegada: '2026-12-01T08:47',
    assunto: 'Alvará de funcionamento vencido',
    responsavel: 'Você',
  },
  {
    id: 111,
    protocolo: '2026-000111',
    situacao: 'closed',
    encerramento: 'resolved',
    canal: 'whatsapp',
    setor: 'Tributos',
    chegada: '2026-11-18T13:25',
    assunto: 'Taxa de licença 2026',
    responsavel: 'Bruno Lima',
    mensagens: ['A taxa de licença veio em duas parcelas, está certo?'],
  },
]

const historicosPorContato: Record<number, Chamado[]> = { 145: chamados, 150: joao, 143: rita }

const contatos = [
  {
    id: 145,
    nome: 'Maria Aparecida Oliveira',
    telefone: '(19) 99812-4477',
    setor: 'Suporte Sistemas',
  },
  {
    id: 150,
    nome: 'João Batista dos Santos',
    telefone: '(19) 99755-2310',
    setor: 'Suporte Sistemas',
  },
  { id: 143, nome: 'Rita de Cássia Alves', telefone: '(19) 99640-8821', setor: 'Protocolo' },
]

const primeiro: Chamado[] = [
  {
    id: 903,
    protocolo: '2026-000903',
    situacao: 'in_progress',
    encerramento: null,
    canal: 'whatsapp',
    setor: 'Suporte Sistemas',
    chegada: '2026-12-01T09:38',
    assunto: 'Primeiro acesso ao portal do cidadão',
    responsavel: 'Você',
    atual: true,
  },
]

// --- busca (o que a #581 vai devolver) -------------------------------------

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

// Trecho curto em volta do termo, cortado em palavra inteira.
function recorte(texto: string, termo: string, antes = 26, depois = 62) {
  const achado = acharNoTexto(texto, termo)
  if (!achado) return texto
  let inicio = Math.max(0, achado.inicio - antes)
  let fim = Math.min(texto.length, achado.fim + depois)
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

const termosValidos = (termo: string) => normalizeSearch(termo.trim()).length >= 2

// Onde bateu, para mostrar na lista. Um achado por chamado, na ordem assunto,
// mensagem, resolução, transcrição (o backend devolve um `match` só, #581).
function achadoDoChamado(
  chamado: Chamado,
  termo: string,
): { origem: Origem; texto: string } | null {
  if (!termosValidos(termo)) return null
  if (chamado.assunto && acharNoTexto(chamado.assunto, termo)) {
    return { origem: 'assunto', texto: chamado.assunto }
  }
  for (const mensagem of chamado.mensagens ?? []) {
    if (acharNoTexto(mensagem, termo)) return { origem: 'mensagem', texto: mensagem }
  }
  if (chamado.resolucao && acharNoTexto(chamado.resolucao, termo)) {
    return { origem: 'resolucao', texto: chamado.resolucao }
  }
  if (chamado.transcricao && acharNoTexto(chamado.transcricao, termo)) {
    return { origem: 'transcricao', texto: chamado.transcricao }
  }
  return null
}

// --- partes ----------------------------------------------------------------

// O termo destacado dentro do trecho.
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
  assunto: { rotulo: 'Assunto', Icone: Tag },
  mensagem: { rotulo: 'Mensagem', Icone: MessageSquare },
  resolucao: { rotulo: 'Resolução', Icone: CircleCheck },
  transcricao: { rotulo: 'Transcrição', Icone: AudioLines },
}

function IconeDoAchado({ origem, className }: { origem: Origem; className?: string }) {
  const Icone = origens[origem].Icone
  return <Icone strokeWidth={1.7} aria-hidden className={className} />
}

// O protocolo é o link do item, como no TicketHistoryList de hoje. No protótipo
// o clique não sai da tela; na tela real ele leva ao chamado com o "Voltar".
function Protocolo({ chamado, pequeno = false }: { chamado: Chamado; pequeno?: boolean }) {
  return (
    <Link
      to={`/chamados/${chamado.id}`}
      state={{ historyReturn: true }}
      onClick={(evento) => evento.preventDefault()}
      title="Abrir o chamado (no protótipo, sem sair da tela)"
      className={cn(
        'mono-num whitespace-nowrap text-accent-strong underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        pequeno ? 'caption' : 'body-strong',
      )}
    >
      {chamado.protocolo}
    </Link>
  )
}

// O corpo do item, igual ao TicketHistoryList de hoje.
function DadosDoChamado({ chamado }: { chamado: Chamado }) {
  const situacao = ticketStatusLabel(chamado.situacao, chamado.encerramento)
  return (
    <>
      {/* Em 320px, "Este chamado" não cabe na linha do protocolo com a situação:
          vira um rótulo acima, e o protocolo fica sempre inteiro. */}
      {chamado.atual && <span className="overline text-accent-strong">Este chamado</span>}
      <div className="flex items-center gap-2">
        <Protocolo chamado={chamado} />
        <Badge tone={situacao.tone} className="ml-auto">
          {situacao.label}
        </Badge>
      </div>
      <p className="caption flex items-start gap-1.5 text-ink-faint">
        {chamado.canal === 'phone' && <PhoneTag className="mt-px" />}
        <span className="line-clamp-2">
          {chamado.setor} · {organizationLabel(orgao.nome, orgao.municipio)}
        </span>
      </p>
      <p className="caption text-ink-faint">
        <span className="mono-num">{formatDateTime(chamado.chegada)}</span>
        {chamado.responsavel && ` · ${chamado.responsavel}`}
      </p>
      {chamado.assunto && <p className="body-sm line-clamp-2">{chamado.assunto}</p>}
    </>
  )
}

function CampoBusca({
  valor,
  onMudar,
  onLimpar,
}: {
  valor: string
  onMudar: (valor: string) => void
  onLimpar: () => void
}) {
  return (
    <div className="relative">
      <Search
        strokeWidth={1.7}
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-[11px] size-[15px] -translate-y-1/2 text-ink-faint"
      />
      <Input
        type="search"
        aria-label="Buscar no histórico do contato"
        placeholder="Buscar no histórico"
        value={valor}
        onChange={(event) => onMudar(event.target.value)}
        className="pr-8 pl-[32px] [&::-webkit-search-cancel-button]:appearance-none"
      />
      {valor && (
        <button
          type="button"
          aria-label="Limpar busca"
          title="Limpar busca"
          onClick={onLimpar}
          className="absolute top-1/2 right-1.5 flex size-6 -translate-y-1/2 items-center justify-center rounded-(--radius-6) text-ink-faint outline-none hover:bg-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <X strokeWidth={1.7} aria-hidden className="size-[15px]" />
        </button>
      )}
    </div>
  )
}

function NotaPrimeiro({ chamados }: { chamados: Chamado[] }) {
  if (chamados.length !== 1 || !chamados[0].atual) return null
  return (
    <p className="caption -mt-1 text-ink-soft">
      Primeiro chamado deste contato. O histórico começa aqui.
    </p>
  )
}

function CarregarMais({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="outline" className="mt-2 w-full" onClick={onClick}>
      Carregar mais
    </Button>
  )
}

function VazioDaBusca({ termo, onLimpar }: { termo: string; onLimpar: () => void }) {
  return (
    <Empty>
      <EmptyMedia>
        <SearchX strokeWidth={1.7} aria-hidden />
      </EmptyMedia>
      <EmptyDescription>
        <span className="body-strong block text-ink">Nenhum chamado com “{termo}”</span>A busca olha
        as mensagens, as legendas, o assunto e a resolução deste contato.
      </EmptyDescription>
      <Button variant="outline" size="sm" onClick={onLimpar}>
        Limpar busca
      </Button>
    </Empty>
  )
}

function Fila() {
  const itens = [
    { nome: 'João Batista', protocolo: '2026-000150', assunto: 'Nota fiscal do alvará' },
    { nome: 'Rita de Cássia', protocolo: '2026-000149', assunto: 'Senha do portal' },
  ]
  return (
    <ul className="flex flex-col divide-y divide-line-soft border-t border-line-soft">
      {itens.map((item) => (
        <li key={item.protocolo} className="flex flex-col gap-2 py-3">
          <div className="flex flex-col gap-0.5">
            <span className="body-strong truncate">{item.nome}</span>
            <span className="caption truncate text-ink-soft">{item.assunto}</span>
            <span className="mono-num caption text-ink-faint">{item.protocolo}</span>
          </div>
          <div>
            <Button size="sm">
              <UserCheck strokeWidth={1.7} aria-hidden />
              Assumir
            </Button>
          </div>
        </li>
      ))}
    </ul>
  )
}

function Pendentes() {
  return (
    <Empty className="border-0">
      <EmptyMedia>
        <Inbox strokeWidth={1.7} aria-hidden />
      </EmptyMedia>
      <EmptyDescription>Nenhum chamado pendente.</EmptyDescription>
    </Empty>
  )
}

function Assuntos() {
  return (
    <Empty className="border-0">
      <EmptyMedia>
        <Tags strokeWidth={1.7} aria-hidden />
      </EmptyMedia>
      <EmptyDescription>Os assuntos do atendimento aparecem aqui.</EmptyDescription>
    </Empty>
  )
}

// --- a aba Histórico, nas três versões --------------------------------------

type Versao = 'A' | 'B' | 'C'

type PropsHistorico = {
  chamados: Chamado[]
  termo: string
  onTermo: (valor: string) => void
  mostrarMais: number
  onMais: () => void
}

// O resultado: sempre no formato "Origem: trecho", com o termo destacado. A
// mensagem vai entre aspas; assunto, resolução e transcrição vão como são.
function TrechoDoAchado({
  origem,
  texto,
  termo,
  className,
}: {
  origem: Origem
  texto: string
  termo: string
  className?: string
}) {
  return (
    <span className={className}>
      <span className="font-medium text-ink-soft">{origens[origem].rotulo}: </span>
      {origem === 'mensagem' && '“'}
      <Destaque texto={recorte(texto, termo)} termo={termo} />
      {origem === 'mensagem' && '”'}
    </span>
  )
}

// O que as três versões têm em comum: o campo, a contagem, o vazio e a lista.
// Muda só como cada item mostra o achado.
function useHistorico(itens: Chamado[], termo: string, mostrarMais: number) {
  const valido = termosValidos(termo)
  const comAchado = itens.map((chamado) => ({ chamado, achado: achadoDoChamado(chamado, termo) }))
  const resultados = valido ? comAchado.filter((item) => item.achado) : comAchado
  return { valido, resultados, visiveis: valido ? resultados : resultados.slice(0, mostrarMais) }
}

function Contagem({ termo, total }: { termo: string; total: number }) {
  return (
    <p className="caption -mt-1 text-ink-soft" aria-live="polite">
      {total === 1 ? '1 chamado' : `${total} chamados`} com{' '}
      <strong className="font-medium text-ink">“{termo.trim()}”</strong>
    </p>
  )
}

// A: o trecho em bloco abaixo do item, com a origem como título do bloco. O
// item é o histórico de hoje; o resultado ganha só o bloco.
function HistoricoA({ chamados: itens, termo, onTermo, mostrarMais, onMais }: PropsHistorico) {
  const { valido, resultados, visiveis } = useHistorico(itens, termo, mostrarMais)
  return (
    <div id="painel-historico" className="flex min-h-0 flex-1 flex-col gap-3">
      <CampoBusca valor={termo} onMudar={onTermo} onLimpar={() => onTermo('')} />
      <NotaPrimeiro chamados={itens} />
      {valido && resultados.length > 0 && <Contagem termo={termo} total={resultados.length} />}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {resultados.length === 0 ? (
          <VazioDaBusca termo={termo.trim()} onLimpar={() => onTermo('')} />
        ) : (
          <>
            <ul aria-label="Chamados do contato" className="divide-y divide-line-soft">
              {visiveis.map(({ chamado, achado }) => (
                <li key={chamado.id} className="flex flex-col gap-1 py-2.5">
                  <DadosDoChamado chamado={chamado} />
                  {achado && (
                    <div className="mt-1 flex gap-2 rounded-(--radius-7) border-l-2 border-primary bg-muted px-2.5 py-1.5">
                      <IconeDoAchado
                        origem={achado.origem}
                        className="mt-0.5 size-[13px] shrink-0 text-ink-soft"
                      />
                      <p className="caption text-ink">
                        <TrechoDoAchado origem={achado.origem} texto={achado.texto} termo={termo} />
                      </p>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {!valido && itens.length > mostrarMais && <CarregarMais onClick={onMais} />}
          </>
        )}
      </div>
    </div>
  )
}

// B: o trecho numa linha só, sem caixa, e a lista mais compacta. O resultado se
// distingue pela linha do trecho, não por um bloco novo.
function HistoricoB({ chamados: itens, termo, onTermo, mostrarMais, onMais }: PropsHistorico) {
  const { valido, resultados, visiveis } = useHistorico(itens, termo, mostrarMais)
  return (
    <div id="painel-historico" className="flex min-h-0 flex-1 flex-col gap-2">
      <CampoBusca valor={termo} onMudar={onTermo} onLimpar={() => onTermo('')} />
      <NotaPrimeiro chamados={itens} />
      {valido && resultados.length > 0 && <Contagem termo={termo} total={resultados.length} />}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {resultados.length === 0 ? (
          <VazioDaBusca termo={termo.trim()} onLimpar={() => onTermo('')} />
        ) : (
          <>
            <ul aria-label="Chamados do contato" className="divide-y divide-line-soft">
              {visiveis.map(({ chamado, achado }) => (
                <li key={chamado.id} className="flex flex-col gap-1 py-2.5">
                  <DadosDoChamado chamado={chamado} />
                  {achado && (
                    <p className="caption flex items-start gap-1.5 text-ink">
                      <IconeDoAchado
                        origem={achado.origem}
                        className="mt-0.5 size-[13px] shrink-0 text-ink-faint"
                      />
                      <TrechoDoAchado
                        origem={achado.origem}
                        texto={achado.texto}
                        termo={termo}
                        className="line-clamp-2"
                      />
                    </p>
                  )}
                </li>
              ))}
            </ul>
            {!valido && itens.length > mostrarMais && (
              <div className="flex justify-center pt-2">
                <Button variant="ghost" size="sm" onClick={onMais}>
                  Carregar mais
                  <ChevronDown strokeWidth={1.7} aria-hidden />
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

// C: com termo, a lista vira "resultados": cada um é um cartão com o trecho no
// topo e os dados do chamado no rodapé. Sem termo, é o histórico de hoje.
function HistoricoC({ chamados: itens, termo, onTermo, mostrarMais, onMais }: PropsHistorico) {
  const { valido, resultados } = useHistorico(itens, termo, mostrarMais)
  const achados = resultados.filter((item) => item.achado)
  return (
    <div id="painel-historico" className="flex min-h-0 flex-1 flex-col gap-3">
      <CampoBusca valor={termo} onMudar={onTermo} onLimpar={() => onTermo('')} />
      {!valido && <NotaPrimeiro chamados={itens} />}
      {valido && achados.length > 0 && (
        <div className="flex items-center gap-2 border-b border-line-soft pb-2">
          <p className="caption min-w-0 flex-1 text-ink-soft">
            {achados.length === 1 ? '1 resultado' : `${achados.length} resultados`} para{' '}
            <strong className="font-medium text-ink">“{termo.trim()}”</strong>
          </p>
          <Button variant="ghost" size="sm" onClick={() => onTermo('')}>
            Limpar
          </Button>
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {valido && achados.length === 0 ? (
          <VazioDaBusca termo={termo.trim()} onLimpar={() => onTermo('')} />
        ) : valido ? (
          <ul aria-label="Resultados da busca" className="flex flex-col gap-2">
            {achados.map(({ chamado, achado }) => (
              <li
                key={chamado.id}
                className="flex flex-col gap-2 rounded-(--radius-7) border border-line bg-card p-2.5"
              >
                {achado && (
                  <p className="body-sm flex items-start gap-1.5">
                    <IconeDoAchado
                      origem={achado.origem}
                      className="mt-0.5 size-[13px] shrink-0 text-ink-soft"
                    />
                    <TrechoDoAchado
                      origem={achado.origem}
                      texto={achado.texto}
                      termo={termo}
                      className="line-clamp-3"
                    />
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-line-soft pt-2">
                  <Protocolo chamado={chamado} pequeno />
                  <Badge tone={ticketStatusLabel(chamado.situacao, chamado.encerramento).tone}>
                    {ticketStatusLabel(chamado.situacao, chamado.encerramento).label}
                  </Badge>
                  {chamado.atual && <span className="caption text-ink-faint">Este chamado</span>}
                  {chamado.canal === 'phone' && <PhoneTag />}
                </div>
                <p className="caption line-clamp-2 text-ink-faint">
                  {chamado.setor} ·{' '}
                  <span className="mono-num">{formatDateTime(chamado.chegada)}</span>
                  {chamado.responsavel && ` · ${chamado.responsavel}`}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <>
            <ul aria-label="Chamados do contato" className="divide-y divide-line-soft">
              {itens.slice(0, mostrarMais).map((chamado) => (
                <li key={chamado.id} className="flex flex-col gap-1 py-2.5">
                  <DadosDoChamado chamado={chamado} />
                </li>
              ))}
            </ul>
            {itens.length > mostrarMais && <CarregarMais onClick={onMais} />}
          </>
        )}
      </div>
    </div>
  )
}

// --- o painel da direita ---------------------------------------------------

function Painel({
  versao,
  termo,
  onTermo,
  mostrarMais,
  onMais,
  historicos,
}: {
  versao: Versao
  termo: string
  onTermo: (valor: string) => void
  mostrarMais: number
  onMais: () => void
  historicos: Chamado[]
}) {
  const Historico = versao === 'A' ? HistoricoA : versao === 'B' ? HistoricoB : HistoricoC
  return (
    <Card role="region" aria-label="Fila, pendentes, assuntos e histórico" className="min-h-0">
      <Tabs defaultValue="history" className="min-h-0 flex-1 p-5">
        {/* Quatro abas em 320px: os contadores ficam menores e o espaço entre elas é 12px. */}
        <TabsList className="gap-3">
          <TabsTrigger value="queue" aria-label="Fila, 2 a assumir" className="gap-1 [&>span]:ml-0">
            Fila
            <span
              aria-hidden
              className="mono-num flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[calc(10px*var(--text-scale))] leading-none font-medium text-primary-foreground"
            >
              2
            </span>
          </TabsTrigger>
          <TabsTrigger
            value="pending"
            aria-label="Pendentes, 1 para retomar"
            className="gap-1 [&>span]:ml-0"
          >
            Pendentes
            <span
              aria-hidden
              className="mono-num flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[calc(10px*var(--text-scale))] leading-none font-medium text-primary-foreground"
            >
              1
            </span>
          </TabsTrigger>
          <TabsTrigger value="subjects">Assuntos</TabsTrigger>
          <TabsTrigger value="history">Histórico</TabsTrigger>
        </TabsList>
        <TabsContent value="queue" className="min-h-0 overflow-y-auto">
          <Fila />
        </TabsContent>
        <TabsContent value="pending" className="min-h-0 overflow-y-auto">
          <Pendentes />
        </TabsContent>
        <TabsContent value="subjects" className="min-h-0 overflow-y-auto">
          <Assuntos />
        </TabsContent>
        <TabsContent value="history" className="flex min-h-0 flex-col">
          <Historico
            chamados={historicos}
            termo={termo}
            onTermo={onTermo}
            mostrarMais={mostrarMais}
            onMais={onMais}
          />
        </TabsContent>
      </Tabs>
    </Card>
  )
}

// --- o resto da tela -------------------------------------------------------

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

const conversa = [
  {
    id: 1,
    de: 'contato',
    texto:
      'Bom dia! O boleto do IPTU deste ano veio com o vencimento em 10 de fevereiro, mas no site de vocês aparece 15 de fevereiro.',
    hora: '09:38',
  },
  {
    id: 2,
    de: 'atendente',
    texto: 'Bom dia! Vou conferir aqui no sistema qual é a data correta e já te respondo.',
    hora: '09:40',
  },
  {
    id: 3,
    de: 'contato',
    texto: 'Eu paguei no dia 12, então estou com medo de ter pago depois do prazo e vir multa.',
    hora: '09:41',
  },
]

function Conversa() {
  return (
    <Card role="region" aria-label="Conversa" className="min-h-0">
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <ol className="flex flex-col gap-2">
          {conversa.map((mensagem) => {
            const enviada = mensagem.de === 'atendente'
            return (
              <li
                key={mensagem.id}
                aria-label={enviada ? 'Mensagem enviada' : 'Mensagem recebida'}
                className={cn(
                  'flex max-w-[78%] flex-col',
                  enviada ? 'items-end self-end' : 'items-start self-start',
                )}
              >
                <div
                  className={cn(
                    'flex flex-col gap-1 rounded-(--radius-12) border px-3 py-2',
                    enviada
                      ? 'rounded-br-(--radius-6) border-primary bg-primary text-primary-foreground'
                      : 'rounded-bl-(--radius-6) border-line bg-card',
                  )}
                >
                  <p className="whitespace-pre-wrap break-words">{mensagem.texto}</p>
                  <span
                    className={cn(
                      'mono-num caption text-right',
                      enviada ? 'text-primary-foreground' : 'text-ink-soft',
                    )}
                  >
                    {mensagem.hora}
                  </span>
                </div>
              </li>
            )
          })}
        </ol>
      </div>
      <div className="flex items-end gap-2 border-t border-line-soft px-4 py-3">
        <Button variant="ghost" size="icon" aria-label="Anexar arquivo">
          <Paperclip strokeWidth={1.7} aria-hidden />
        </Button>
        <Button variant="ghost" size="icon" aria-label="Escolher emoji">
          <Smile strokeWidth={1.7} aria-hidden />
        </Button>
        <Input aria-label="Mensagem" placeholder="Escreva a mensagem" />
        <Button size="icon" aria-label="Enviar mensagem">
          <SendHorizontal strokeWidth={1.7} aria-hidden />
        </Button>
      </div>
    </Card>
  )
}

function MeusChamados({ atual, onEscolher }: { atual: number; onEscolher: (id: number) => void }) {
  const itens = [
    {
      id: 145,
      nome: 'Maria Aparecida Oliveira',
      protocolo: '2026-000145',
      hora: '09:38',
      previa: 'Bom dia! O boleto do IPTU veio com outra data…',
    },
    {
      id: 150,
      nome: 'João Batista dos Santos',
      protocolo: '2026-000150',
      hora: '09:12',
      previa: 'O código de acesso não chega no meu e-mail…',
    },
    {
      id: 143,
      nome: 'Rita de Cássia Alves',
      protocolo: '2026-000143',
      hora: '08:47',
      previa: 'Preciso renovar o alvará antes da fiscalização…',
    },
  ]
  return (
    <Card className="min-h-0">
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle>Meus chamados (3)</CardTitle>
        <Button variant="ghost" size="icon" aria-label="Novo chamado" title="Novo chamado">
          <Plus strokeWidth={1.7} aria-hidden />
        </Button>
      </CardHeader>
      <nav aria-label="Meus chamados" className="flex-1 overflow-y-auto">
        <ul className="flex flex-col divide-y divide-line-soft border-t border-line-soft">
          {itens.map((item) => (
            <li key={item.protocolo}>
              <button
                type="button"
                onClick={() => onEscolher(item.id)}
                aria-current={item.id === atual ? 'page' : undefined}
                className={cn(
                  'flex w-full flex-col gap-0.5 border-l-3 px-4 py-2.5 text-left outline-none focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring',
                  item.id === atual
                    ? 'border-primary bg-accent-soft'
                    : 'border-transparent hover:bg-muted',
                )}
              >
                <span className="flex items-baseline gap-2">
                  <span className="body-strong min-w-0 flex-1 truncate">{item.nome}</span>
                  <span className="mono-num caption shrink-0 text-ink-soft">{item.hora}</span>
                </span>
                <span className="caption truncate text-ink-soft">{item.previa}</span>
                <span className="mono-num caption text-ink-faint">{item.protocolo}</span>
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </Card>
  )
}

// --- tela ------------------------------------------------------------------

type Tema = 'claro' | 'escuro'
type Bloco = 'mine' | 'conversation' | 'queue' | 'pending'
type Estado = 'lista' | 'busca' | 'vazio' | 'primeiro'

const params = new URLSearchParams(window.location.search)
const temaParam = (params.get('tema') ?? 'claro') as Tema
const versaoParam = (params.get('variant') ?? 'A') as Versao
const estadoParam = (params.get('estado') ?? 'lista') as Estado
const termoParam = params.get('termo') ?? (estadoParam === 'busca' ? 'boleto' : '')
const blocoParam = (params.get('bloco') ?? 'conversation') as Bloco
const captura = params.get('captura') === '1'

const versoes: { id: Versao; titulo: string }[] = [
  { id: 'A', titulo: 'A (trecho em bloco)' },
  { id: 'B', titulo: 'B (trecho na linha)' },
  { id: 'C', titulo: 'C (resultado em cartão)' },
]

const estados: { id: Estado; titulo: string }[] = [
  { id: 'lista', titulo: 'Lista, sem busca' },
  { id: 'busca', titulo: 'Busca com resultados' },
  { id: 'vazio', titulo: 'Busca sem resultado' },
  { id: 'primeiro', titulo: 'Primeiro chamado do contato' },
]

export default function Prototype582() {
  const [tema, setTema] = useState<Tema>(temaParam)
  const [versao, setVersao] = useState<Versao>(versaoParam)
  const [estado, setEstado] = useState<Estado>(estadoParam)
  const [termo, setTermo] = useState(termoParam)
  const [mostrarMais, setMostrarMais] = useState(5)
  const [bloco, setBloco] = useState<Bloco>(blocoParam)
  const [chamadoAtual, setChamadoAtual] = useState(145)

  useEffect(() => {
    document.documentElement.dataset.theme = tema === 'escuro' ? 'dark' : 'light'
  }, [tema])

  // Troca de estado e tema pela URL, para o endereço ser compartilhável.
  useEffect(() => {
    const url = new URL(window.location.href)
    url.searchParams.set('variant', versao)
    url.searchParams.set('estado', estado)
    url.searchParams.set('tema', tema)
    if (termo) url.searchParams.set('termo', termo)
    else url.searchParams.delete('termo')
    url.searchParams.set('bloco', bloco)
    window.history.replaceState(null, '', url)
  }, [versao, estado, tema, termo, bloco])

  // As setas trocam de versão, menos quando o campo de busca tem foco.
  useEffect(() => {
    const aoTeclar = (evento: KeyboardEvent) => {
      const alvo = evento.target as HTMLElement
      if (alvo.closest('input, textarea, [contenteditable]')) return
      if (evento.key !== 'ArrowLeft' && evento.key !== 'ArrowRight') return
      const indice = versoes.findIndex((item) => item.id === versao)
      const passo = evento.key === 'ArrowRight' ? 1 : -1
      setVersao(versoes[(indice + passo + versoes.length) % versoes.length].id)
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [versao])

  // O estado de exemplo do print, aplicado de uma vez.
  const trocarEstado = (proximo: Estado) => {
    setEstado(proximo)
    setMostrarMais(5)
    if (proximo === 'busca') setTermo('boleto')
    else if (proximo === 'vazio') setTermo('iptu 2019')
    else setTermo('')
  }

  // Trocar de chamado na lista de "Meus chamados" muda o contato e limpa a busca.
  const contato = contatos.find((item) => item.id === chamadoAtual) ?? contatos[0]
  const base = estado === 'primeiro' ? primeiro : (historicosPorContato[chamadoAtual] ?? chamados)
  const lista = base.map((item) => ({
    ...item,
    atual: estado === 'primeiro' ? true : item.id === chamadoAtual,
  }))

  const show = (qual: Bloco) => (bloco === qual ? undefined : 'max-xl:hidden')
  const painelDaDireita = bloco === 'queue' || bloco === 'pending'

  return (
    <Shell tema={tema}>
      <Topbar
        wrapTitle
        breadcrumb={`Chamados · ${contato.setor} · ${lista.find((item) => item.atual)?.protocolo ?? ''}`}
        title={contato.nome}
        subtitle={<p className="caption text-ink-soft">{contato.telefone}</p>}
        action={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button variant="outline">Transferir</Button>
            <Button variant="outline">Encerrar</Button>
          </div>
        }
      />
      <div className="flex min-h-0 w-full flex-1 flex-col gap-3 px-4 py-3 md:px-[30px] md:py-[30px]">
        <Tabs
          value={bloco}
          onValueChange={(valor) => setBloco(valor as Bloco)}
          className="shrink-0 xl:hidden"
        >
          <TabsList aria-label="Mostrar" className="w-full">
            <TabsTrigger value="mine" className="flex-1">
              Meus
            </TabsTrigger>
            <TabsTrigger value="conversation" className="flex-1">
              Conversa
            </TabsTrigger>
            <TabsTrigger value="queue" className="flex-1">
              Fila <span className="mono-num ml-1">(2)</span>
            </TabsTrigger>
            <TabsTrigger value="pending" className="flex-1">
              Pendentes <span className="mono-num ml-1">(1)</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] gap-4 xl:grid-cols-[260px_minmax(0,1fr)_320px]">
          <div className={cn('flex min-h-0 flex-col', show('mine'))}>
            <MeusChamados
              atual={chamadoAtual}
              onEscolher={(id) => {
                setChamadoAtual(id)
                setTermo('')
                setEstado('lista')
                setMostrarMais(5)
              }}
            />
          </div>
          <div className={cn('flex min-h-0 flex-col', show('conversation'))}>
            <Conversa />
          </div>
          <div
            className={cn('flex min-h-0 flex-col', painelDaDireita ? undefined : 'max-xl:hidden')}
          >
            <Painel
              versao={versao}
              termo={termo}
              onTermo={(valor) => {
                setEstado(valor ? 'busca' : 'lista')
                setTermo(valor)
              }}
              mostrarMais={mostrarMais}
              onMais={() => setMostrarMais((n) => n + 5)}
              historicos={lista}
            />
          </div>
        </div>
      </div>

      {!captura && (
        <div className="fixed bottom-3 left-1/2 z-40 flex max-w-[calc(100vw-24px)] -translate-x-1/2 flex-wrap items-center justify-center gap-3 rounded-lg border border-line bg-card p-2 text-xs shadow-lg">
          <Button
            variant="outline"
            size="icon"
            aria-label="Versão anterior"
            onClick={() => {
              const indice = versoes.findIndex((item) => item.id === versao)
              setVersao(versoes[(indice - 1 + versoes.length) % versoes.length].id)
            }}
          >
            <span aria-hidden>←</span>
          </Button>
          <span className="min-w-40 text-center font-medium">
            {versoes.find((item) => item.id === versao)?.titulo}
          </span>
          <Button
            variant="outline"
            size="icon"
            aria-label="Próxima versão"
            onClick={() => {
              const indice = versoes.findIndex((item) => item.id === versao)
              setVersao(versoes[(indice + 1) % versoes.length].id)
            }}
          >
            <span aria-hidden>→</span>
          </Button>
          <label className="flex items-center gap-1">
            Estado
            <select
              aria-label="Estado"
              className="rounded-(--radius-7) border border-line bg-card px-1.5 py-1"
              value={estado}
              onChange={(evento) => trocarEstado(evento.target.value as Estado)}
            >
              {estados.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.titulo}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1">
            Tema
            <select
              aria-label="Tema"
              className="rounded-(--radius-7) border border-line bg-card px-1.5 py-1"
              value={tema}
              onChange={(evento) => setTema(evento.target.value as Tema)}
            >
              <option value="claro">Claro</option>
              <option value="escuro">Escuro</option>
            </select>
          </label>
          <p className="caption text-ink-faint">
            {termo ? `termo: “${termo}”` : 'sem busca'} · as setas do teclado trocam de versão
          </p>
        </div>
      )}
    </Shell>
  )
}
