// PROTÓTIPO #857 — descartável, não vai para a main.
// Redesenho da janela "Encerrar chamado" (ClosingSheet) e das outras duas que usam
// ClosingFields: "Corrigir atendimento" (CorrectionSheet) e "Registrar atendimento avulso"
// (PhoneRegistrationSheet). Ver: https://github.com/gcaspp-labs/xet/issues/857
//
// Versão única da janela (largura 720px, até 92vw; Resolução mais alta; sem as duas frases
// de dica; campos reorganizados lado a lado mantendo a ordem lógica) e três versões para o
// campo Módulos, escolhidas por ?variant=:
//   A — combo com caixas de marcar dentro e os escolhidos como etiquetas no campo
//   B — etiquetas clicáveis lado a lado, quebrando linha
//   C — caixas de marcar em 3 colunas
// Parâmetros: ?prototype=857&variant=A|B|C&janela=encerrar|corrigir|avulso&tema=claro|escuro&captura=1
// Dados fictícios (o repositório é público).
import {
  Bell,
  BookUser,
  Boxes,
  Building2,
  Check,
  ChevronDown,
  ClipboardCheck,
  Landmark,
  LayoutDashboard,
  MessagesSquare,
  Plus,
  QrCode,
  Tags,
  TriangleAlert,
  X,
} from 'lucide-react'
import { type CSSProperties, type ReactNode, useEffect, useMemo, useState } from 'react'
import symbol from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo.svg'
import symbolDark from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo-escuro.svg'
import { Topbar } from '@/components/Topbar'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

// --- parâmetros -------------------------------------------------------------

type Tema = 'claro' | 'escuro'
type Variante = 'A' | 'B' | 'C'
type Janela = 'encerrar' | 'corrigir' | 'avulso'

const params = new URLSearchParams(window.location.search)
const captura = params.get('captura') === '1'
const tema = (params.get('tema') ?? 'claro') as Tema
const varianteParam = params.get('variant')
const varianteInicial: Variante = varianteParam === 'B' || varianteParam === 'C' ? varianteParam : 'A'
const janelaParam = params.get('janela')
const janelaInicial: Janela =
  janelaParam === 'corrigir' || janelaParam === 'avulso' ? janelaParam : 'encerrar'

if (typeof document !== 'undefined') {
  document.documentElement.dataset.theme = tema === 'escuro' ? 'dark' : 'light'
}

const variantes: { id: Variante; label: string }[] = [
  { id: 'A', label: 'A (combo com caixas de marcar)' },
  { id: 'B', label: 'B (etiquetas clicáveis)' },
  { id: 'C', label: 'C (caixas em 3 colunas)' },
]

const janelas: { id: Janela; label: string }[] = [
  { id: 'encerrar', label: 'Encerrar chamado' },
  { id: 'corrigir', label: 'Corrigir atendimento' },
  { id: 'avulso', label: 'Registrar atendimento avulso' },
]

// --- dados fictícios --------------------------------------------------------

type Modulo = { id: number; name: string }

// Setor com muitos módulos (15), para testar a lista comprida.
const modulos: Modulo[] = [
  { id: 1, name: 'Protocolo' },
  { id: 2, name: 'Chamados' },
  { id: 3, name: 'Frotas' },
  { id: 4, name: 'Almoxarifado' },
  { id: 5, name: 'Compras' },
  { id: 6, name: 'Licitações' },
  { id: 7, name: 'Contratos' },
  { id: 8, name: 'Patrimônio' },
  { id: 9, name: 'Recursos Humanos' },
  { id: 10, name: 'Folha de pagamento' },
  { id: 11, name: 'Ponto eletrônico' },
  { id: 12, name: 'Portal do servidor' },
  { id: 13, name: 'Ouvidoria' },
  { id: 14, name: 'Tributos' },
  { id: 15, name: 'Educação' },
]

const assuntos = [
  {
    moduleId: 2,
    name: 'Erro ao entrar no sistema',
    solutions: [
      {
        id: 1,
        body: 'Orientado o usuário a limpar o cache do navegador e entrar novamente pelo endereço novo do portal.',
      },
      {
        id: 2,
        body: 'Redefinida a senha e confirmado o acesso pela equipe de suporte.',
      },
    ],
  },
  {
    moduleId: 12,
    name: 'Solicitação de acesso ao portal do servidor',
    solutions: [{ id: 3, body: 'Acesso liberado após confirmação do setor de Recursos Humanos.' }],
  },
  {
    moduleId: 10,
    name: 'Divergência na folha de pagamento',
    solutions: [{ id: 4, body: 'Encaminhado ao setor de Folha para conferência da rubrica.' }],
  },
]

const setores = [
  { id: 1, name: 'Suporte Sistemas' },
  { id: 2, name: 'Recursos Humanos' },
  { id: 3, name: 'Tributos' },
]

const orgaos = ['Prefeitura de Itupeva · Itupeva', 'Itupeva Previdência · Itupeva']

// --- campo Módulos: as três versões ----------------------------------------

const nomeModulo = (id: number) => modulos.find((item) => item.id === id)?.name ?? ''

function ComboModulos({
  selecionados,
  onToggle,
  onLimpar,
}: {
  selecionados: Set<number>
  onToggle: (id: number) => void
  onLimpar: () => void
}) {
  const [aberto, setAberto] = useState(false)
  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <Field>
        <FieldLabel htmlFor="modulos-combo">Módulos</FieldLabel>
        <PopoverTrigger
          nativeButton={false}
          render={
            <div
              id="modulos-combo"
              role="button"
              tabIndex={0}
              aria-label="Módulos"
              aria-expanded={aberto}
              className="flex min-h-9 w-full cursor-pointer flex-wrap items-center gap-1.5 rounded-(--radius-7) border border-input bg-card px-[11px] py-1.5 text-left transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          }
        >
          {selecionados.size === 0 ? (
            <span className="text-[calc(13px*var(--text-scale))] text-ink-faint">
              Escolha os módulos
            </span>
          ) : (
            [...selecionados].map((id) => (
              <Badge key={id} variant="tag" className="gap-1 pr-1">
                {nomeModulo(id)}
                <button
                  type="button"
                  aria-label={`Remover ${nomeModulo(id)}`}
                  className="rounded-(--radius-pill) p-0.5 hover:bg-accent-strong/15"
                  onClick={(event) => {
                    event.stopPropagation()
                    onToggle(id)
                  }}
                >
                  <X strokeWidth={1.7} className="size-3" aria-hidden />
                </button>
              </Badge>
            ))
          )}
          <ChevronDown
            strokeWidth={1.7}
            className="ml-auto size-4 shrink-0 text-ink-faint"
            aria-hidden
          />
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-(--anchor-width) max-w-[calc(100vw-2rem)] gap-0 p-0"
        >
          <div className="max-h-[268px] overflow-y-auto p-1">
            {modulos.map((modulo) => (
              <label
                key={modulo.id}
                className="flex cursor-pointer items-center gap-2 rounded-(--radius-7) px-2 py-1.5 text-[calc(13px*var(--text-scale))] hover:bg-muted"
              >
                <Checkbox
                  checked={selecionados.has(modulo.id)}
                  onCheckedChange={() => onToggle(modulo.id)}
                />
                {modulo.name}
              </label>
            ))}
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-line-soft px-2 py-1.5">
            <span className="caption text-ink-faint">
              {selecionados.size} de {modulos.length} selecionados
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={selecionados.size === 0}
              onClick={onLimpar}
            >
              Limpar
            </Button>
          </div>
        </PopoverContent>
      </Field>
    </Popover>
  )
}

function EtiquetasModulos({
  selecionados,
  onToggle,
}: {
  selecionados: Set<number>
  onToggle: (id: number) => void
}) {
  return (
    <FieldSet>
      <FieldLegend variant="label">Módulos</FieldLegend>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Módulos">
        {modulos.map((modulo) => {
          const ativo = selecionados.has(modulo.id)
          return (
            <button
              key={modulo.id}
              type="button"
              aria-pressed={ativo}
              onClick={() => onToggle(modulo.id)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-(--radius-pill) border px-2.5 py-1 text-[calc(13px*var(--text-scale))] transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                ativo
                  ? 'border-primary bg-primary font-medium text-primary-foreground'
                  : 'border-line bg-card text-ink-soft hover:bg-muted hover:text-foreground',
              )}
            >
              {ativo && <Check strokeWidth={2} className="size-3.5" aria-hidden />}
              {modulo.name}
            </button>
          )
        })}
      </div>
    </FieldSet>
  )
}

function ColunasModulos({
  selecionados,
  onToggle,
}: {
  selecionados: Set<number>
  onToggle: (id: number) => void
}) {
  return (
    <FieldSet>
      <FieldLegend variant="label">Módulos</FieldLegend>
      <div className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-3">
        {modulos.map((modulo) => (
          <label
            key={modulo.id}
            className="flex min-w-0 cursor-pointer items-center gap-2 text-[calc(13px*var(--text-scale))]"
          >
            <Checkbox
              checked={selecionados.has(modulo.id)}
              onCheckedChange={() => onToggle(modulo.id)}
            />
            <span className="min-w-0 break-words">{modulo.name}</span>
          </label>
        ))}
      </div>
    </FieldSet>
  )
}

// --- campos compartilhados --------------------------------------------------

function OrgaoField() {
  const [orgao, setOrgao] = useState(orgaos[0])
  return (
    <Field>
      <FieldLabel htmlFor="orgao">Órgão</FieldLabel>
      <Select
        items={orgaos.map((item) => ({ value: item, label: item }))}
        value={orgao}
        onValueChange={(value) => value && setOrgao(value)}
      >
        <SelectTrigger id="orgao" className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {orgaos.map((item) => (
            <SelectItem key={item} value={item}>
              {item}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  )
}

function AssuntoField({
  selecionados,
  valor,
  onChange,
  comSolucoes,
}: {
  selecionados: Set<number>
  valor: string
  onChange: (valor: string) => void
  comSolucoes: boolean
}) {
  const nomes = useMemo(
    () => assuntos.filter((item) => selecionados.has(item.moduleId)).map((item) => item.name),
    [selecionados],
  )
  const solucoes = useMemo(
    () =>
      assuntos
        .filter((item) => selecionados.has(item.moduleId) && item.name === valor)
        .flatMap((item) => item.solutions),
    [selecionados, valor],
  )
  return (
    <div className={cn('grid gap-[15px]', comSolucoes && 'sm:grid-cols-2')}>
      <Field>
        <FieldLabel htmlFor="assunto">Assunto</FieldLabel>
        <Input
          id="assunto"
          list="assuntos-lista"
          value={valor}
          onChange={(event) => onChange(event.target.value)}
          placeholder={selecionados.size === 0 ? 'Marque um módulo para ver os assuntos' : undefined}
          aria-invalid={false}
        />
        <datalist id="assuntos-lista">
          {nomes.map((nome) => (
            <option key={nome} value={nome} />
          ))}
        </datalist>
      </Field>
      {solucoes.length > 0 && (
        <Field>
          <FieldLabel htmlFor="solucoes">Soluções sugeridas</FieldLabel>
          <Select
            items={solucoes.map((item) => ({ value: item.body, label: item.body }))}
            value={null}
            onValueChange={() => undefined}
          >
            <SelectTrigger id="solucoes" className="w-full">
              <SelectValue placeholder="Escolha para preencher a resolução" />
            </SelectTrigger>
            <SelectContent>
              {solucoes.map((item) => (
                <SelectItem key={item.id} value={item.body}>
                  <span className="line-clamp-3 min-w-0 flex-1 break-words whitespace-normal">
                    {item.body}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      )}
    </div>
  )
}

function PeriodoFields() {
  return (
    <div className="grid gap-[15px] sm:grid-cols-2">
      <Field>
        <FieldLabel htmlFor="inicio">Início</FieldLabel>
        <Input id="inicio" type="datetime-local" className="mono-num" defaultValue="2026-12-14T09:12" />
      </Field>
      <Field>
        <FieldLabel htmlFor="fim">Fim</FieldLabel>
        <Input id="fim" type="datetime-local" className="mono-num" defaultValue="2026-12-14T10:05" />
      </Field>
    </div>
  )
}

function ResolucaoField({
  valor,
  onChange,
}: {
  valor: string
  onChange: (valor: string) => void
}) {
  return (
    <Field>
      <FieldLabel htmlFor="resolucao">Resolução</FieldLabel>
      <Textarea
        id="resolucao"
        className="min-h-40"
        maxLength={4000}
        value={valor}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Descreva o que foi feito no atendimento"
      />
    </Field>
  )
}

function BlocoAtendimento({
  variante,
  selecionados,
  onToggle,
  onLimpar,
  assunto,
  setAssunto,
  resolucao,
  setResolucao,
  orgaoPrimeiro = false,
  comSolucoes = true,
}: {
  variante: Variante
  selecionados: Set<number>
  onToggle: (id: number) => void
  onLimpar: () => void
  assunto: string
  setAssunto: (valor: string) => void
  resolucao: string
  setResolucao: (valor: string) => void
  orgaoPrimeiro?: boolean
  comSolucoes?: boolean
}) {
  const campoModulos =
    variante === 'A' ? (
      <ComboModulos
        selecionados={selecionados}
        onToggle={onToggle}
        onLimpar={onLimpar}
      />
    ) : variante === 'B' ? (
      <EtiquetasModulos selecionados={selecionados} onToggle={onToggle} />
    ) : (
      <ColunasModulos selecionados={selecionados} onToggle={onToggle} />
    )
  return (
    <>
      {orgaoPrimeiro && <OrgaoField />}
      {campoModulos}
      {selecionados.size === 0 && variante !== 'A' && (
        <FieldDescription>Marque um módulo para ver os assuntos.</FieldDescription>
      )}
      <AssuntoField
        selecionados={selecionados}
        valor={assunto}
        onChange={setAssunto}
        comSolucoes={comSolucoes && selecionados.size > 0}
      />
      <ResolucaoField valor={resolucao} onChange={setResolucao} />
      {!orgaoPrimeiro && (
        <div className="grid gap-[15px] sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <OrgaoField />
          <Field>
            <FieldLabel htmlFor="inicio">Início</FieldLabel>
            <Input
              id="inicio"
              type="datetime-local"
              className="mono-num"
              defaultValue="2026-12-14T09:12"
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="fim">Fim</FieldLabel>
            <Input
              id="fim"
              type="datetime-local"
              className="mono-num"
              defaultValue="2026-12-14T10:05"
            />
          </Field>
        </div>
      )}
      {orgaoPrimeiro && <PeriodoFields />}
    </>
  )
}

// --- as três janelas --------------------------------------------------------

const sheetWidth = 'w-[min(720px,92vw)] max-w-[92vw]'

function JanelaEncerrar({ variante, onClose }: { variante: Variante; onClose: () => void }) {
  const [selecionados, setSelecionados] = useState<Set<number>>(new Set([2, 10, 12]))
  const [assunto, setAssunto] = useState('Erro ao entrar no sistema')
  const [resolucao, setResolucao] = useState(
    'Orientado o usuário a limpar o cache do navegador e entrar novamente pelo endereço novo do portal. Confirmado o acesso em seguida.',
  )
  const toggle = (id: number) =>
    setSelecionados((atual) => {
      const proximo = new Set(atual)
      if (proximo.has(id)) proximo.delete(id)
      else proximo.add(id)
      return proximo
    })
  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className={sheetWidth} showCloseButton>
        <DialogHeader>
          <DialogTitle>Encerrar chamado</DialogTitle>
          <DialogDescription>
            O chamado só é encerrado depois de salvar o registro do atendimento.
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-[18px]">
          <FieldGroup className="gap-[15px]">
            <dl className="grid grid-cols-3 gap-3">
              <div>
                <dt className="label text-ink-soft">Contato</dt>
                <dd>Ana Clara Menezes · (19) 97777-0033</dd>
              </div>
              <div>
                <dt className="label text-ink-soft">Setor</dt>
                <dd>Suporte Sistemas</dd>
              </div>
              <div>
                <dt className="label text-ink-soft">Atendente</dt>
                <dd>Thiago Calazans</dd>
              </div>
            </dl>
            <BlocoAtendimento
              variante={variante}
              selecionados={selecionados}
              onToggle={toggle}
              onLimpar={() => setSelecionados(new Set())}
              assunto={assunto}
              setAssunto={setAssunto}
              resolucao={resolucao}
              setResolucao={setResolucao}
            />
          </FieldGroup>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button>Encerrar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function JanelaCorrigir({ variante, onClose }: { variante: Variante; onClose: () => void }) {
  const [selecionados, setSelecionados] = useState<Set<number>>(new Set([2, 10, 12]))
  const [assunto, setAssunto] = useState('Erro ao entrar no sistema')
  const [resolucao, setResolucao] = useState(
    'Orientado o usuário a limpar o cache do navegador e entrar novamente pelo endereço novo do portal.',
  )
  const [invalido, setInvalido] = useState(true)
  const toggle = (id: number) =>
    setSelecionados((atual) => {
      const proximo = new Set(atual)
      if (proximo.has(id)) proximo.delete(id)
      else proximo.add(id)
      return proximo
    })
  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className={sheetWidth} showCloseButton>
        <DialogHeader>
          <DialogTitle>Corrigir atendimento</DialogTitle>
          <DialogDescription>
            A correção fica registrada no histórico de alterações, com o motivo.
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-[18px]">
          <FieldGroup className="gap-[15px]">
            <BlocoAtendimento
              variante={variante}
              selecionados={selecionados}
              onToggle={toggle}
              onLimpar={() => setSelecionados(new Set())}
              assunto={assunto}
              setAssunto={setAssunto}
              resolucao={resolucao}
              setResolucao={setResolucao}
            />
            <Field data-invalid={invalido}>
              <FieldLabel htmlFor="motivo">Motivo da correção</FieldLabel>
              <Textarea
                id="motivo"
                maxLength={2000}
                aria-invalid={invalido}
                value=""
                onChange={(event) => setInvalido(event.target.value.trim().length === 0)}
              />
              {invalido && <FieldError errors={[{ message: 'Informe o motivo da correção.' }]} />}
            </Field>
          </FieldGroup>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button>Salvar correção</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function JanelaAvulso({ variante, onClose }: { variante: Variante; onClose: () => void }) {
  const [selecionados, setSelecionados] = useState<Set<number>>(new Set([2, 12]))
  const [assunto, setAssunto] = useState('')
  const [resolucao, setResolucao] = useState('')
  const toggle = (id: number) =>
    setSelecionados((atual) => {
      const proximo = new Set(atual)
      if (proximo.has(id)) proximo.delete(id)
      else proximo.add(id)
      return proximo
    })
  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className={sheetWidth} showCloseButton>
        <DialogHeader>
          <DialogTitle>Registrar atendimento avulso</DialogTitle>
          <DialogDescription>
            O registro entra em Atendimentos já encerrado, com o protocolo para passar ao cliente.
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-[18px]">
          <FieldGroup className="gap-[15px]">
            <div className="grid gap-[15px] sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
              <Field>
                <FieldLabel htmlFor="setor">Setor</FieldLabel>
                <Select
                  items={setores.map((item) => ({ value: String(item.id), label: item.name }))}
                  value="1"
                  onValueChange={() => undefined}
                >
                  <SelectTrigger id="setor" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {setores.map((item) => (
                      <SelectItem key={item.id} value={String(item.id)}>
                        {item.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldDescription>
                  Atendente e supervisor registram no próprio setor; só o administrador troca.
                </FieldDescription>
              </Field>
              <Field>
                <FieldLabel>Contato</FieldLabel>
                <div className="flex items-center justify-between gap-2 rounded-(--radius-7) border border-line bg-card px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="body-strong truncate">Carlos Eduardo Nogueira</p>
                    <p className="caption truncate text-ink-soft">
                      (19) 96666-0022 · Prefeitura de Itupeva
                    </p>
                  </div>
                  <Button type="button" variant="ghost" size="sm">
                    Trocar
                  </Button>
                </div>
              </Field>
            </div>
            <div className="flex items-center gap-3 pt-1">
              <span className="overline text-ink-faint">Atendimento</span>
              <span className="h-px flex-1 bg-line-soft" />
            </div>
            <BlocoAtendimento
              variante={variante}
              selecionados={selecionados}
              onToggle={toggle}
              onLimpar={() => setSelecionados(new Set())}
              assunto={assunto}
              setAssunto={setAssunto}
              resolucao={resolucao}
              setResolucao={setResolucao}
              orgaoPrimeiro
              comSolucoes={false}
            />
            {selecionados.size === 0 && (
              <Alert variant="warning">
                <TriangleAlert strokeWidth={1.7} aria-hidden />
                <AlertDescription>Confira os campos marcados.</AlertDescription>
              </Alert>
            )}
          </FieldGroup>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button>Registrar atendimento</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// --- casca do app -----------------------------------------------------------

function Sidebar({ tema }: { tema: Tema }) {
  const item = (label: string, Icon: typeof MessagesSquare, ativo = false) => (
    <p
      key={label}
      className={cn(
        'flex items-center gap-2 rounded-(--radius-7) px-2 py-2 text-[calc(13px*var(--text-scale))]',
        ativo ? 'bg-accent-soft font-medium text-accent-strong' : 'text-ink-soft',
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
          <p className="body-strong truncate">Thiago Calazans</p>
          <p className="caption truncate text-ink-soft">Atendente · Suporte Sistemas</p>
        </div>
      </div>
    </aside>
  )
}

function Shell({ tema, children }: { tema: Tema; children: ReactNode }) {
  return (
    <div
      className="flex h-dvh flex-col bg-background text-foreground"
      style={{ '--header-height': '3.5rem', '--content-max': '1180px' } as CSSProperties}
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
        <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  )
}

// --- página do protótipo ----------------------------------------------------

export default function Prototype857() {
  const [variante, setVariante] = useState<Variante>(varianteInicial)
  const [janela, setJanela] = useState<Janela>(janelaInicial)
  const [open, setOpen] = useState(true)
  const [key, setKey] = useState(0)

  const trocarVariante = (next: Variante) => {
    const url = new URL(window.location.href)
    url.searchParams.set('variant', next)
    window.history.replaceState(null, '', url)
    setVariante(next)
  }

  const trocarJanela = (next: Janela) => {
    const url = new URL(window.location.href)
    url.searchParams.set('janela', next)
    window.history.replaceState(null, '', url)
    setJanela(next)
    setOpen(true)
    setKey((value) => value + 1)
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable ||
          target.closest('[role="dialog"], [data-slot="popover-content"]'))
      ) {
        return
      }
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      const index = variantes.findIndex((item) => item.id === variante)
      const next = (index + (event.key === 'ArrowRight' ? 1 : variantes.length - 1)) % variantes.length
      trocarVariante(variantes[next].id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const currentIndex = variantes.findIndex((item) => item.id === variante)
  const current = variantes[currentIndex] ?? variantes[0]

  return (
    <Shell tema={tema}>
      <Topbar
        breadcrumb="Helpdesk"
        title="Chamados"
        action={
          <Button>
            <Plus strokeWidth={1.7} aria-hidden />
            Novo chamado
          </Button>
        }
      />
      <div className="flex flex-1 flex-col gap-3 px-4 py-4 md:px-[30px] md:py-[30px]">
        {!open && (
          <Card className="mx-auto flex w-full max-w-[480px] flex-col gap-2 p-5">
            <p className="overline text-ink-faint">Protótipo #857</p>
            <p className="title-panel">Janelas de encerramento e correção</p>
            <p className="caption text-ink-soft">
              Ao reabrir, o conteúdo digitado recomeça.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {janelas.map((item) => (
                <Button key={item.id} variant="outline" onClick={() => trocarJanela(item.id)}>
                  {item.label}
                </Button>
              ))}
            </div>
          </Card>
        )}
        {open && key >= 0 && janela === 'encerrar' && (
          <JanelaEncerrar key={`encerrar-${key}`} variante={variante} onClose={() => setOpen(false)} />
        )}
        {open && janela === 'corrigir' && (
          <JanelaCorrigir key={`corrigir-${key}`} variante={variante} onClose={() => setOpen(false)} />
        )}
        {open && janela === 'avulso' && (
          <JanelaAvulso key={`avulso-${key}`} variante={variante} onClose={() => setOpen(false)} />
        )}
      </div>
      {!captura && (
        <div className="fixed bottom-4 left-1/2 z-[70] flex -translate-x-1/2 flex-wrap items-center justify-center gap-1 rounded-(--radius-pill) border border-line bg-foreground px-1.5 py-1 text-background shadow-(--shadow)">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Versão anterior"
            className="text-background hover:bg-background/15 hover:text-background"
            onClick={() => {
              const prev = (currentIndex + variantes.length - 1) % variantes.length
              trocarVariante(variantes[prev].id)
            }}
          >
            <span aria-hidden>←</span>
          </Button>
          <span className="caption px-1 font-medium whitespace-nowrap">
            Protótipo #857 · {currentIndex + 1}/{variantes.length} · {current.label}
          </span>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Próxima versão"
            className="text-background hover:bg-background/15 hover:text-background"
            onClick={() => {
              const next = (currentIndex + 1) % variantes.length
              trocarVariante(variantes[next].id)
            }}
          >
            <span aria-hidden>→</span>
          </Button>
          <span className="mx-1 h-4 w-px bg-background/25" aria-hidden />
          {janelas.map((item) => (
            <button
              key={item.id}
              type="button"
              className={cn(
                'caption rounded-(--radius-pill) px-2 py-0.5 whitespace-nowrap transition-colors',
                janela === item.id
                  ? 'bg-background text-foreground'
                  : 'text-background hover:bg-background/15',
              )}
              onClick={() => trocarJanela(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </Shell>
  )
}
