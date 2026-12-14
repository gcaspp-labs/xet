// PROTÓTIPO #853 — descartável, não vai para a main.
// Seletor de contato das janelas Novo chamado, Enviar contato e cadastro de telefone
// (Registrar atendimento avulso) vira tabela paginada com filtro no cabeçalho e foto do perfil,
// no padrão aprovado da #837 (versão A) e com os filtros da #838 (Contatos).
// Versão única (ajuste de telas existentes): as três janelas usam o mesmo seletor.
// A janela alarga para caber a tabela (880px, até 92vw); no celular vira cartões com foto e
// botão Filtros com contagem. Filtro no cabeçalho de Órgão (Município + Órgão) e de
// Setores e módulos (Setor + Módulo); Contato só ordena. Etiquetas e Limpar filtros acima da
// tabela, 10/20/50/100 por página começando em 10.
//   ?prototype=853&janela=novo|enviar|telefone&perfil=atendente|admin&tema=claro|escuro&captura=1
// Dados fictícios (o repositório é público).
import {
  ArrowDown,
  ArrowUp,
  Bell,
  BookUser,
  Boxes,
  Building2,
  Check,
  ChevronDown,
  ClipboardCheck,
  Funnel,
  Landmark,
  LayoutDashboard,
  ListFilter,
  MessagesSquare,
  Plus,
  QrCode,
  Search,
  Tags,
  UserRound,
  X,
} from 'lucide-react'
import { type CSSProperties, type ReactNode, useEffect, useMemo, useState } from 'react'
import symbol from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo.svg'
import symbolDark from '@gcaspp-labs/glab-design-system/assets/logos/gcaspp-simbolo-escuro.svg'
import { Pagination } from '@/components/Pagination'
import { SearchBox } from '@/components/SearchBox'
import { Topbar } from '@/components/Topbar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/components/ui/popover'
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
import { Textarea } from '@/components/ui/textarea'
import { useIsMobile } from '@/hooks/use-mobile'
import { formatCnpj, formatPhone, organizationLabel } from '@/lib/format'
import type { PageSize } from '@/lib/paging'
import { cn } from '@/lib/utils'

// --- parâmetros -------------------------------------------------------------

type Tema = 'claro' | 'escuro'
type Perfil = 'admin' | 'atendente'
type Janela = 'novo' | 'enviar' | 'telefone'

const params = new URLSearchParams(window.location.search)
const captura = params.get('captura') === '1'
const tema = (params.get('tema') ?? 'claro') as Tema
const perfil = (params.get('perfil') ?? 'atendente') as Perfil

if (typeof document !== 'undefined') {
  document.documentElement.dataset.theme = tema === 'escuro' ? 'dark' : 'light'
}

const janelas: { id: Janela; label: string }[] = [
  { id: 'novo', label: 'Novo chamado' },
  { id: 'enviar', label: 'Enviar contato' },
  { id: 'telefone', label: 'Registrar atendimento avulso' },
]

const janelaParam = params.get('janela')
const janelaInicial: Janela = janelas.some((item) => item.id === janelaParam)
  ? (janelaParam as Janela)
  : 'novo'

// --- dados fictícios --------------------------------------------------------

type Municipality = { id: number; name: string }
type Org = { id: number; name: string; cnpj: string | null; municipality: Municipality }
type Sector = { id: number; name: string }
type Module = { id: number; sectorId: number; name: string }
type Contact = {
  id: number
  name: string
  phone: string | null
  photo: number | null
  organization: Org | null
  sectors: Sector[]
  modules: Module[]
}

const setores: Sector[] = [
  { id: 1, name: 'Suporte Sistemas' },
  { id: 2, name: 'Tributos' },
  { id: 3, name: 'Financeiro' },
  { id: 4, name: 'Protocolo' },
  { id: 5, name: 'Social' },
]

const modulos: Module[] = [
  { id: 1, sectorId: 1, name: 'Protocolo' },
  { id: 2, sectorId: 1, name: 'Chamados' },
  { id: 3, sectorId: 1, name: 'Frotas' },
  { id: 4, sectorId: 2, name: 'IPTU' },
  { id: 5, sectorId: 2, name: 'Arrecadação' },
  { id: 6, sectorId: 2, name: 'Tributário' },
  { id: 7, sectorId: 3, name: 'Folha de pagamento' },
  { id: 8, sectorId: 3, name: 'Contabilidade' },
  { id: 9, sectorId: 4, name: 'Certidões' },
  { id: 10, sectorId: 5, name: 'Social' },
  { id: 11, sectorId: 5, name: 'GED' },
]

const municipios: Municipality[] = [
  { id: 1, name: 'Itupeva' },
  { id: 2, name: 'Indaiatuba' },
  { id: 3, name: 'Valinhos' },
  { id: 4, name: 'Hortolândia' },
]

const orgaos: Org[] = [
  {
    id: 1,
    name: 'Prefeitura de Itupeva',
    cnpj: '12345678000101',
    municipality: municipios[0],
  },
  {
    id: 2,
    name: 'Itupeva Previdência',
    cnpj: '23456789000102',
    municipality: municipios[0],
  },
  {
    id: 3,
    name: 'Prefeitura de Indaiatuba',
    cnpj: '34567890000103',
    municipality: municipios[1],
  },
  {
    id: 4,
    name: 'Câmara de Valinhos',
    cnpj: '45678901000104',
    municipality: municipios[2],
  },
  {
    id: 5,
    name: 'Prefeitura de Hortolândia',
    cnpj: '56789012000105',
    municipality: municipios[3],
  },
  {
    id: 6,
    name: 'Câmara de Indaiatuba',
    cnpj: '67890123000106',
    municipality: municipios[1],
  },
]

function criarContato(
  id: number,
  name: string,
  phone: string | null,
  photo: number | null,
  orgId: number | null,
  pairs: [sectorId: number, moduleId?: number][],
): Contact {
  const sectors: Sector[] = []
  const modules: Module[] = []
  for (const [sectorId, moduleId] of pairs) {
    const sector = setores.find((item) => item.id === sectorId)
    if (sector && !sectors.some((item) => item.id === sectorId)) {
      sectors.push(sector)
    }
    if (moduleId) {
      const module = modulos.find((item) => item.id === moduleId)
      if (module) {
        modules.push(module)
      }
    }
  }
  return {
    id,
    name,
    phone,
    photo,
    organization: orgId === null ? null : (orgaos.find((item) => item.id === orgId) ?? null),
    sectors,
    modules,
  }
}

const contatos: Contact[] = [
  criarContato(1, 'Ana Clara Menezes dos Santos', '5519977770033', 1, 2, [[1, 2]]),
  criarContato(2, 'Beatriz Almeida Rocha', null, null, 1, [[1, 1]]),
  criarContato(3, 'Carlos Eduardo Nogueira', '5519966660022', 2, 4, [
    [1, 2],
    [2, 4],
  ]),
  criarContato(4, 'Daniela Souza Prado', '5519955510011', 3, 1, [[1, 1]]),
  criarContato(5, 'Eduardo Martins Lima', '5519944420022', null, 3, [[1, 3]]),
  criarContato(6, 'Fernanda Souza Lima', '5519911110066', 4, 3, [[1, 1]]),
  criarContato(7, 'Gabriel Antunes Pereira', '5519933310033', 5, 5, [[1, 2]]),
  criarContato(8, 'Helena Ribeiro Castro', '5519922220044', null, 2, [[1, 3]]),
  criarContato(9, 'Igor Vasconcelos Rocha', '5519988810055', 1, 6, [[1, 1]]),
  criarContato(10, 'Juliana Prado', '5519977720066', 2, 1, [[1, 2]]),
  criarContato(11, 'Kleber Nogueira dos Reis', '5519966630077', null, 5, [[1, 1]]),
  criarContato(12, 'Larissa Mendes', '5519955540088', 3, 1, [[1, 2]]),
  criarContato(13, 'Marcos Vinícius Teixeira', '5519944450099', 4, 3, [
    [1, 1],
    [2, 5],
  ]),
  criarContato(14, 'Natália Campos Ferreira', '5519933360011', null, 4, [[1, 3]]),
  criarContato(15, 'Patrícia Gomes Ribeiro', '5519910000055', 5, 6, [[2, 4]]),
  criarContato(16, 'Roberto Alves Pinheiro', '5519921110066', null, 4, [[2, 5]]),
  criarContato(17, 'Regina da Conceição Albuquerque e Silva', '5519955550011', 1, 1, [
    [2, 4],
    [5, 10],
  ]),
  criarContato(18, 'Paulo Henrique Martins', '5519944440099', 2, 2, [[3, 7]]),
  criarContato(19, 'Luciana Ferreira dos Santos', '5519933330088', 3, 5, [[3, 8]]),
  criarContato(20, 'Rodrigo Mendes Teixeira', '5519921110077', null, 2, [[3, 7]]),
  criarContato(21, 'Vanessa Cristina Lopes', '5519932220077', 4, 5, [[5, 10]]),
  criarContato(22, 'Wagner José da Silva', '5519987770033', 5, 1, [[5, 11]]),
  criarContato(23, 'Cleide Ferreira dos Anjos', '5519976660022', null, 2, [[3, 8]]),
  criarContato(24, 'Jonas Prado de Oliveira', '5519965550011', null, 3, [[4, 9]]),
  criarContato(25, 'Mariana Alves Barbosa', '5519954440099', 1, 4, [[4, 9]]),
  criarContato(26, 'Sérgio Matos Pinheiro', '5519943330088', 2, 1, [
    [5, 10],
    [4, 9],
  ]),
  criarContato(27, 'Antônio Carlos Ferreira', '5519900000055', null, 5, [[4, 9]]),
  criarContato(28, 'Marta Regina Alves', '5519912345678', 3, null, [[5, 10]]),
  criarContato(29, 'Camila Duarte Moreira', '5519923456789', 4, 1, [[2, 6]]),
  criarContato(30, 'Osvaldo Pereira Lima', null, null, 6, [[3, 8]]),
]

const userSector = setores[0]

// --- avatar -----------------------------------------------------------------

const paletasFoto = [
  { bg: '#b7c7e8', skin: '#e7b58f', hair: '#3b2a20', shirt: '#5b6b8c' },
  { bg: '#d7c4ad', skin: '#c98e68', hair: '#1f1a17', shirt: '#7c4a3a' },
  { bg: '#b9d3c6', skin: '#f0c4a4', hair: '#6b4a2f', shirt: '#3f5e54' },
  { bg: '#e0c3cf', skin: '#8d5a3b', hair: '#12100f', shirt: '#6d4c7d' },
  { bg: '#cfc9e6', skin: '#d9a27e', hair: '#4a3527', shirt: '#475569' },
]

function fotoSrc(variant: number) {
  const p = paletasFoto[variant % paletasFoto.length]
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="${p.bg}"/><path d="M12 80c2-18 13-26 28-26s26 8 28 26z" fill="${p.shirt}"/><circle cx="40" cy="33" r="14" fill="${p.skin}"/><path d="M26 31c0-10 6-16 14-16s14 6 14 16c0-5-5-8-14-8s-14 3-14 8z" fill="${p.hair}"/></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

function iniciais(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean)
  return ((words[0]?.[0] ?? '') + (words[1]?.[0] ?? '')).toUpperCase()
}

function ProtoAvatar({ contact, size = 32 }: { contact: Contact; size?: number }) {
  const [failed, setFailed] = useState(false)
  const phoneName = !/\p{L}/u.test(contact.name)
  const photo = contact.photo !== null && !failed
  const kind = photo ? 'photo' : phoneName ? 'icon' : 'initials'
  return (
    <span
      data-testid="contact-avatar"
      data-kind={kind}
      className="flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      {photo ? (
        <img
          src={fotoSrc(contact.photo as number)}
          alt={contact.name}
          width={size}
          height={size}
          onError={() => setFailed(true)}
          className="size-full rounded-full border border-line-soft object-cover"
        />
      ) : phoneName ? (
        <span
          aria-hidden
          className="flex size-full items-center justify-center rounded-full border border-line-soft bg-muted text-ink-soft"
        >
          <UserRound strokeWidth={1.7} style={{ width: size * 0.55, height: size * 0.55 }} />
        </span>
      ) : (
        <span
          aria-hidden
          className="flex size-full items-center justify-center rounded-full border border-line-soft bg-accent-soft font-semibold text-accent-strong select-none"
          style={{ fontSize: `calc(${size * 0.36}px * var(--text-scale))` }}
        >
          {iniciais(contact.name)}
        </span>
      )}
    </span>
  )
}

// --- filtros ----------------------------------------------------------------

type ContactFilterValues = {
  sectorIds: number[]
  moduleIds: number[]
  municipalityIds: number[]
  organizationIds: number[]
}

type FilterName = 'setor' | 'modulo' | 'municipio' | 'orgao'

const filterLabels: Record<FilterName, string> = {
  setor: 'Setor',
  modulo: 'Módulo',
  municipio: 'Município',
  orgao: 'Órgão',
}

const filterOrder: FilterName[] = ['setor', 'modulo', 'municipio', 'orgao']

function valoresVazios(): ContactFilterValues {
  return { sectorIds: [], moduleIds: [], municipalityIds: [], organizationIds: [] }
}

function copiarValores(values: ContactFilterValues): ContactFilterValues {
  return {
    sectorIds: [...values.sectorIds],
    moduleIds: [...values.moduleIds],
    municipalityIds: [...values.municipalityIds],
    organizationIds: [...values.organizationIds],
  }
}

function alternar(list: number[], value: number) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value]
}

function normalizar(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

function passaNoFiltro(contact: Contact, values: ContactFilterValues) {
  if (values.sectorIds.length > 0) {
    if (!contact.sectors.some((sector) => values.sectorIds.includes(sector.id))) {
      return false
    }
  }
  if (values.moduleIds.length > 0) {
    if (!contact.modules.some((module) => values.moduleIds.includes(module.id))) {
      return false
    }
  }
  if (values.municipalityIds.length > 0) {
    if (
      !contact.organization ||
      !values.municipalityIds.includes(contact.organization.municipality.id)
    ) {
      return false
    }
  }
  if (values.organizationIds.length > 0) {
    if (!contact.organization || !values.organizationIds.includes(contact.organization.id)) {
      return false
    }
  }
  return true
}

function passaNaBusca(contact: Contact, query: string) {
  const termo = normalizar(query.trim())
  if (termo === '') {
    return true
  }
  const texto = normalizar(
    [
      contact.name,
      contact.organization?.name ?? '',
      contact.organization?.municipality.name ?? '',
    ].join(' '),
  )
  if (texto.includes(termo)) {
    return true
  }
  const digitos = termo.replace(/\D/g, '')
  if (digitos !== '') {
    const telefone = contact.phone ?? ''
    const cnpj = contact.organization?.cnpj ?? ''
    if (telefone.includes(digitos) || cnpj.includes(digitos)) {
      return true
    }
  }
  return false
}

function entradasAtivas(values: ContactFilterValues) {
  const entries: { name: FilterName; label: string; text: string }[] = []
  if (values.sectorIds.length > 0) {
    entries.push({
      name: 'setor',
      label: filterLabels.setor,
      text: values.sectorIds
        .map((id) => setores.find((sector) => sector.id === id)?.name ?? `#${id}`)
        .join(', '),
    })
  }
  if (values.moduleIds.length > 0) {
    entries.push({
      name: 'modulo',
      label: filterLabels.modulo,
      text: values.moduleIds
        .map((id) => modulos.find((module) => module.id === id)?.name ?? `#${id}`)
        .join(', '),
    })
  }
  if (values.municipalityIds.length > 0) {
    entries.push({
      name: 'municipio',
      label: filterLabels.municipio,
      text: values.municipalityIds
        .map((id) => municipios.find((item) => item.id === id)?.name ?? `#${id}`)
        .join(', '),
    })
  }
  if (values.organizationIds.length > 0) {
    entries.push({
      name: 'orgao',
      label: filterLabels.orgao,
      text: values.organizationIds
        .map((id) => {
          const org = orgaos.find((item) => item.id === id)
          return org ? organizationLabel(org.name, org.municipality.name) : `#${id}`
        })
        .join(', '),
    })
  }
  return entries
}

type SortColumn = 'nome' | 'orgao'
type SortState = { column: SortColumn; direction: 'asc' | 'desc' }

// --- controles do filtro ----------------------------------------------------

function FilterCheckRow({
  checked,
  onToggle,
  children,
}: {
  checked: boolean
  onToggle: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onToggle}
      className="flex w-full items-center gap-2 rounded-(--radius-7) px-1.5 py-1.5 text-left outline-none hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
    >
      <span
        aria-hidden
        className={cn(
          'flex size-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors',
          checked ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-card',
        )}
      >
        {checked && <Check className="size-3.5" strokeWidth={1.7} />}
      </span>
      <span
        className="body-sm min-w-0 flex-1 truncate"
        title={typeof children === 'string' ? children : undefined}
      >
        {children}
      </span>
    </button>
  )
}

type Option = { value: string; label: string }

function FilterListField({
  label,
  options,
  selected,
  onToggle,
  emptyLabel,
}: {
  label: string
  options: Option[]
  selected: string[]
  onToggle: (value: string) => void
  emptyLabel: string
}) {
  const [search, setSearch] = useState('')
  const filtradas = options.filter((option) =>
    normalizar(option.label).includes(normalizar(search.trim())),
  )
  return (
    <div className="flex min-h-0 flex-col gap-2">
      <div className="relative">
        <Search
          strokeWidth={1.7}
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-[11px] size-[15px] -translate-y-1/2 text-ink-faint"
        />
        <Input
          type="search"
          aria-label={`Buscar valor de ${label}`}
          placeholder="Buscar valor"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="pl-[32px] [&::-webkit-search-cancel-button]:appearance-none"
        />
      </div>
      <div className="-mx-1 min-h-0 overflow-y-auto px-1" style={{ maxHeight: 170 }}>
        {filtradas.length === 0 ? (
          <p className="caption px-1.5 py-2 text-ink-faint">{emptyLabel}</p>
        ) : (
          filtradas.map((option) => (
            <FilterCheckRow
              key={option.value}
              checked={selected.includes(option.value)}
              onToggle={() => onToggle(option.value)}
            >
              {option.label}
            </FilterCheckRow>
          ))
        )}
      </div>
    </div>
  )
}

function FieldSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="overline text-ink-faint">{title}</p>
      {children}
    </div>
  )
}

function ConteudoOrgao({
  draft,
  onChange,
}: {
  draft: ContactFilterValues
  onChange: (values: ContactFilterValues) => void
}) {
  return (
    <div className="flex flex-col gap-4">
      <FieldSection title="Município">
        <FilterListField
          label="Município"
          options={municipios.map((item) => ({ value: String(item.id), label: item.name }))}
          selected={draft.municipalityIds.map(String)}
          emptyLabel="Nenhum município encontrado."
          onToggle={(value) => {
            const municipalityIds = alternar(draft.municipalityIds, Number(value))
            const organizationIds = draft.organizationIds.filter((id) => {
              const org = orgaos.find((item) => item.id === id)
              return !org || municipalityIds.includes(org.municipality.id)
            })
            onChange({ ...draft, municipalityIds, organizationIds })
          }}
        />
      </FieldSection>
      <FieldSection title="Órgão">
        <FilterListField
          label="Órgão"
          options={orgaos
            .filter(
              (org) =>
                draft.municipalityIds.length === 0 ||
                draft.municipalityIds.includes(org.municipality.id),
            )
            .map((org) => ({
              value: String(org.id),
              label: organizationLabel(org.name, org.municipality.name),
            }))}
          selected={draft.organizationIds.map(String)}
          emptyLabel="Nenhum órgão encontrado."
          onToggle={(value) =>
            onChange({ ...draft, organizationIds: alternar(draft.organizationIds, Number(value)) })
          }
        />
      </FieldSection>
    </div>
  )
}

function ConteudoSetores({
  draft,
  onChange,
}: {
  draft: ContactFilterValues
  onChange: (values: ContactFilterValues) => void
}) {
  return (
    <div className="flex flex-col gap-4">
      <FieldSection title="Setor">
        <FilterListField
          label="Setor"
          options={setores.map((item) => ({ value: String(item.id), label: item.name }))}
          selected={draft.sectorIds.map(String)}
          emptyLabel="Nenhum setor encontrado."
          onToggle={(value) =>
            onChange({ ...draft, sectorIds: alternar(draft.sectorIds, Number(value)) })
          }
        />
      </FieldSection>
      <FieldSection title="Módulo">
        <FilterListField
          label="Módulo"
          options={modulos.map((item) => ({ value: String(item.id), label: item.name }))}
          selected={draft.moduleIds.map(String)}
          emptyLabel="Nenhum módulo encontrado."
          onToggle={(value) =>
            onChange({ ...draft, moduleIds: alternar(draft.moduleIds, Number(value)) })
          }
        />
      </FieldSection>
    </div>
  )
}

function Ordenacao({
  sorted,
  direction,
  onSort,
}: {
  sorted: boolean
  direction: 'asc' | 'desc'
  onSort: (direction: 'asc' | 'desc') => void
}) {
  return (
    <div className="flex flex-col gap-1">
      <p className="overline mb-1 text-ink-faint">Ordenar</p>
      {(['asc', 'desc'] as const).map((item) => {
        const checked = sorted && direction === item
        const Icon = item === 'asc' ? ArrowUp : ArrowDown
        return (
          <button
            key={item}
            type="button"
            role="radio"
            aria-checked={checked}
            onClick={() => onSort(item)}
            className={cn(
              'flex items-center gap-2 rounded-(--radius-7) px-1.5 py-1.5 text-left outline-none hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring',
              checked ? 'text-ink' : 'text-ink-soft',
            )}
          >
            <span
              aria-hidden
              className={cn(
                'flex size-4 shrink-0 items-center justify-center rounded-full border',
                checked ? 'border-primary' : 'border-input',
              )}
            >
              {checked && <span className="size-2 rounded-full bg-primary" />}
            </span>
            <Icon strokeWidth={1.7} aria-hidden className="size-[14px]" />
            <span className="body-sm">{item === 'asc' ? 'Crescente' : 'Decrescente'}</span>
          </button>
        )
      })}
    </div>
  )
}

function ColumnMenu({
  label,
  columnKey,
  active,
  sorted,
  direction,
  sortable = true,
  filterKind,
  values,
  onApply,
  onClear,
  onSort,
}: {
  label: string
  columnKey: string
  active: boolean
  sorted: boolean
  direction: 'asc' | 'desc'
  sortable?: boolean
  filterKind?: 'orgao' | 'setores'
  values: ContactFilterValues
  onApply?: (draft: ContactFilterValues) => void
  onClear?: () => void
  onSort?: (direction: 'asc' | 'desc') => void
}) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<ContactFilterValues>(() => copiarValores(values))
  const DirectionIcon = direction === 'asc' ? ArrowUp : ArrowDown
  const filterable = filterKind !== undefined

  const handleOpen = (next: boolean) => {
    setOpen(next)
    if (next) {
      setDraft(copiarValores(values))
    }
  }

  const aplicar = () => {
    onApply?.(draft)
    setOpen(false)
  }

  const trigger = (
    <button
      type="button"
      data-proto={`menu-${columnKey}`}
      data-filtered={active ? 'true' : 'false'}
      className={cn(
        'table-head -ml-2 inline-flex items-center gap-1 rounded-(--radius-7) px-2 py-1 outline-none transition-colors',
        active ? 'bg-accent-soft text-accent-strong' : 'text-ink-soft hover:bg-muted',
      )}
    >
      {label}
      {sortable && sorted && (
        <DirectionIcon strokeWidth={1.7} aria-hidden className="size-[13px] text-accent-strong" />
      )}
      {filterable && (
        <Funnel
          strokeWidth={1.7}
          aria-hidden
          className={cn('size-[13px]', active ? 'text-accent-strong' : 'text-ink-faint')}
        />
      )}
    </button>
  )

  return (
    <TableHead
      aria-sort={
        sortable
          ? sorted
            ? direction === 'asc'
              ? 'ascending'
              : 'descending'
            : 'none'
          : undefined
      }
    >
      <Popover open={open} onOpenChange={handleOpen}>
        <PopoverTrigger render={trigger} />
        <PopoverContent align="start" className="w-[calc(300px*var(--text-scale))] gap-0 p-0">
          <div className="shrink-0 border-b border-line-soft px-4 pt-3 pb-2">
            <PopoverTitle>{label}</PopoverTitle>
          </div>
          {filterable && (
            <div
              className="min-h-0 flex-1 overflow-y-auto px-4 py-3"
              onKeyDown={(event) => {
                if (event.key !== 'Enter' || event.defaultPrevented) {
                  return
                }
                const target = event.target as HTMLElement
                if (target.closest('input, button, [role="checkbox"], [role="radio"]')) {
                  return
                }
                event.preventDefault()
                aplicar()
              }}
            >
              {filterKind === 'orgao' ? (
                <ConteudoOrgao draft={draft} onChange={setDraft} />
              ) : (
                <ConteudoSetores draft={draft} onChange={setDraft} />
              )}
            </div>
          )}
          {sortable && (
            <div className="shrink-0 border-t border-line-soft px-4 py-2">
              <Ordenacao sorted={sorted} direction={direction} onSort={(next) => onSort?.(next)} />
            </div>
          )}
          {filterable && (
            <div className="flex shrink-0 items-center justify-between gap-2 border-t border-line-soft px-4 py-2.5">
              <Button
                variant="ghost"
                size="sm"
                data-proto={`limpar-${columnKey}`}
                disabled={!active}
                onClick={() => {
                  onClear?.()
                  setOpen(false)
                }}
              >
                Limpar
              </Button>
              <Button size="sm" data-proto={`aplicar-${columnKey}`} onClick={aplicar}>
                Aplicar
              </Button>
            </div>
          )}
        </PopoverContent>
      </Popover>
    </TableHead>
  )
}

function EtiquetaFiltro({
  name,
  label,
  text,
  onRemove,
}: {
  name: FilterName
  label: string
  text: string
  onRemove: () => void
}) {
  return (
    <span
      data-proto={`tag-${name}`}
      className="inline-flex max-w-full items-center gap-1 rounded-(--radius-pill) border border-line bg-card py-0.5 pr-1 pl-2 caption"
    >
      <span className="truncate">
        <span className="text-ink-soft">{label}:</span> {text}
      </span>
      <button
        type="button"
        aria-label={`Remover filtro ${label}`}
        title={`Remover filtro ${label}`}
        onClick={onRemove}
        className="flex size-4 shrink-0 items-center justify-center rounded-full text-ink-faint outline-none hover:bg-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
      >
        <X strokeWidth={1.7} aria-hidden className="size-3" />
      </button>
    </span>
  )
}

// --- painel de filtros do celular -------------------------------------------

type FiltroPainelProps = {
  values: ContactFilterValues
  sort: SortState
  onApply: (values: ContactFilterValues, sort: SortState) => void
  onClose: () => void
}

function PainelFiltros({ values, sort, onApply, onClose }: FiltroPainelProps) {
  const [draft, setDraft] = useState<ContactFilterValues>(() => copiarValores(values))
  const [order, setOrder] = useState<SortState>(() => ({ ...sort }))
  const [expanded, setExpanded] = useState<FilterName | null>(null)
  const activeEntries = entradasAtivas(draft)
  const activeCount = activeEntries.length
  const sortChoices = [
    { value: 'nome', label: 'Contato' },
    { value: 'orgao', label: 'Órgão' },
  ]

  const conteudo: Record<FilterName, ReactNode> = {
    setor: (
      <FilterListField
        label="Setor"
        options={setores.map((item) => ({ value: String(item.id), label: item.name }))}
        selected={draft.sectorIds.map(String)}
        emptyLabel="Nenhum setor encontrado."
        onToggle={(value) =>
          setDraft({ ...draft, sectorIds: alternar(draft.sectorIds, Number(value)) })
        }
      />
    ),
    modulo: (
      <FilterListField
        label="Módulo"
        options={modulos.map((item) => ({ value: String(item.id), label: item.name }))}
        selected={draft.moduleIds.map(String)}
        emptyLabel="Nenhum módulo encontrado."
        onToggle={(value) =>
          setDraft({ ...draft, moduleIds: alternar(draft.moduleIds, Number(value)) })
        }
      />
    ),
    municipio: (
      <FilterListField
        label="Município"
        options={municipios.map((item) => ({ value: String(item.id), label: item.name }))}
        selected={draft.municipalityIds.map(String)}
        emptyLabel="Nenhum município encontrado."
        onToggle={(value) => {
          const municipalityIds = alternar(draft.municipalityIds, Number(value))
          const organizationIds = draft.organizationIds.filter((id) => {
            const org = orgaos.find((item) => item.id === id)
            return !org || municipalityIds.includes(org.municipality.id)
          })
          setDraft({ ...draft, municipalityIds, organizationIds })
        }}
      />
    ),
    orgao: (
      <FilterListField
        label="Órgão"
        options={orgaos
          .filter(
            (org) =>
              draft.municipalityIds.length === 0 ||
              draft.municipalityIds.includes(org.municipality.id),
          )
          .map((org) => ({
            value: String(org.id),
            label: organizationLabel(org.name, org.municipality.name),
          }))}
        selected={draft.organizationIds.map(String)}
        emptyLabel="Nenhum órgão encontrado."
        onToggle={(value) =>
          setDraft({ ...draft, organizationIds: alternar(draft.organizationIds, Number(value)) })
        }
      />
    ),
  }

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="w-[min(420px,92vw)] gap-0 p-0">
        <DialogHeader>
          <DialogTitle>Filtros</DialogTitle>
          <p className="caption text-ink-faint">
            {activeCount === 0
              ? 'Nenhum filtro ativo'
              : `${activeCount} ${activeCount === 1 ? 'ativo' : 'ativos'}`}
          </p>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          <div className="flex flex-col gap-2 pb-3">
            <p className="overline text-ink-faint">Ordenar por</p>
            <div className="flex gap-2">
              <Select
                items={sortChoices}
                value={order.column}
                onValueChange={(value) =>
                  value && setOrder((current) => ({ ...current, column: value as SortColumn }))
                }
              >
                <SelectTrigger className="min-w-0 flex-1" aria-label="Ordenar por">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {sortChoices.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                variant="outline"
                size="icon"
                aria-label={order.direction === 'asc' ? 'Ordem crescente' : 'Ordem decrescente'}
                title={order.direction === 'asc' ? 'Ordem crescente' : 'Ordem decrescente'}
                onClick={() =>
                  setOrder((current) => ({
                    ...current,
                    direction: current.direction === 'asc' ? 'desc' : 'asc',
                  }))
                }
              >
                {order.direction === 'asc' ? (
                  <ArrowUp strokeWidth={1.7} aria-hidden />
                ) : (
                  <ArrowDown strokeWidth={1.7} aria-hidden />
                )}
              </Button>
            </div>
          </div>
          <div className="flex flex-col">
            {filterOrder.map((name) => {
              const open = expanded === name
              const entry = activeEntries.find((item) => item.name === name)
              return (
                <div key={name} className="border-t border-line-soft">
                  <button
                    type="button"
                    data-proto={`painel-${name}`}
                    aria-expanded={open}
                    onClick={() => setExpanded(open ? null : name)}
                    className="flex w-full items-center gap-2 py-2.5 text-left outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                  >
                    <span className="body-sm min-w-0 flex-1">
                      <span className={cn('block', entry ? 'text-ink' : 'text-ink-soft')}>
                        {filterLabels[name]}
                      </span>
                      {entry && (
                        <span className="caption block truncate text-accent-strong">
                          {entry.text}
                        </span>
                      )}
                    </span>
                    {entry && (
                      <span className="caption text-ink-faint" aria-hidden>
                        •
                      </span>
                    )}
                    <ChevronDown
                      strokeWidth={1.7}
                      aria-hidden
                      className={cn(
                        'size-[15px] text-ink-faint transition-transform',
                        open && 'rotate-180',
                      )}
                    />
                  </button>
                  {open && <div className="pb-3">{conteudo[name]}</div>}
                </div>
              )
            })}
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setDraft(valoresVazios())}>
            Limpar filtros
          </Button>
          <Button
            data-proto="painel-aplicar"
            onClick={() => {
              onApply(draft, order)
              onClose()
            }}
          >
            Aplicar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// --- células ----------------------------------------------------------------

function ContactIdentity({ contact }: { contact: Contact }) {
  return (
    <div className="flex items-start gap-2.5">
      <ProtoAvatar contact={contact} />
      <div className="min-w-0">
        <p className="body-strong break-words">{contact.name}</p>
        <p className="mono-num caption text-ink-faint">
          {contact.phone ? formatPhone(contact.phone) : 'Sem telefone'}
        </p>
      </div>
    </div>
  )
}

function ContactOrganization({ organization }: { organization: Contact['organization'] }) {
  if (!organization) {
    return <span className="text-ink-faint">Sem órgão</span>
  }
  return (
    <>
      <p className="break-words">{organization.name}</p>
      <p className="caption break-words text-ink-faint">
        {organization.municipality.name}
        {organization.cnpj && (
          <>
            {' · '}
            <span className="mono-num whitespace-nowrap">{formatCnpj(organization.cnpj)}</span>
          </>
        )}
      </p>
    </>
  )
}

function ContactSectors({ contact }: { contact: Contact }) {
  if (contact.sectors.length === 0) {
    return <span className="text-ink-faint">Sem setor</span>
  }
  return (
    <ul className="flex flex-col gap-1">
      {contact.sectors.map((sector) => {
        const module = contact.modules.find((item) => item.sectorId === sector.id)
        return (
          <li key={sector.id} className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="break-words">{sector.name}</span>
            {module && (
              <Badge variant="tag" className="max-w-full truncate">
                {module.name}
              </Badge>
            )}
          </li>
        )
      })}
    </ul>
  )
}

function ChosenContact({ contact, onSwap }: { contact: Contact; onSwap: () => void }) {
  return (
    <div className="flex items-start gap-2.5 rounded-(--radius-7) border border-line bg-card px-3 py-2">
      <ProtoAvatar contact={contact} />
      <div className="min-w-0 flex-1">
        <p className="body-strong block truncate">{contact.name}</p>
        <p className="caption block truncate text-ink-faint">
          <span className="mono-num">
            {contact.phone ? formatPhone(contact.phone) : 'Sem telefone'}
          </span>
          {' · '}
          {contact.organization
            ? organizationLabel(contact.organization.name, contact.organization.municipality.name)
            : 'Não cadastrado'}
        </p>
      </div>
      <Button type="button" variant="ghost" size="sm" onClick={onSwap}>
        Trocar
      </Button>
    </div>
  )
}

// --- seletor ----------------------------------------------------------------

type SelectorProps = {
  variant: Janela
  onChoose: (contact: Contact) => void
  onRegister?: () => void
}

function ContactSelector({ variant, onChoose, onRegister }: SelectorProps) {
  const reachableOnly = variant === 'enviar'
  const [values, setValues] = useState<ContactFilterValues>(() => {
    const inicial = valoresVazios()
    if (perfil !== 'admin') {
      inicial.sectorIds = [userSector.id]
    }
    return inicial
  })
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<SortState>({ column: 'nome', direction: 'asc' })
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState<PageSize>(10)
  const [panelOpen, setPanelOpen] = useState(false)
  const isMobile = useIsMobile()

  const base = useMemo(
    () => contatos.filter((contact) => !reachableOnly || contact.phone !== null),
    [reachableOnly],
  )

  const filtrados = useMemo(() => {
    const lista = base.filter(
      (contact) => passaNoFiltro(contact, values) && passaNaBusca(contact, query),
    )
    const sinal = sort.direction === 'asc' ? 1 : -1
    return [...lista].sort((a, b) => {
      if (sort.column === 'orgao') {
        const oa = a.organization?.name ?? ''
        const ob = b.organization?.name ?? ''
        const cmp = oa.localeCompare(ob, 'pt-BR', { sensitivity: 'base' })
        if (cmp !== 0) return cmp * sinal
      }
      return a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }) * sinal
    })
  }, [base, values, query, sort])

  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / pageSize))
  const paginaAtual = Math.min(page, totalPaginas)
  const visiveis = filtrados.slice((paginaAtual - 1) * pageSize, paginaAtual * pageSize)
  const activeEntries = entradasAtivas(values)
  const hasAnyFilter = activeEntries.length > 0 || query.trim() !== ''
  const orgaoActive = values.municipalityIds.length > 0 || values.organizationIds.length > 0
  const setoresActive = values.sectorIds.length > 0 || values.moduleIds.length > 0

  function aplicarOrgao(draft: ContactFilterValues) {
    setValues((atual) => ({
      ...atual,
      municipalityIds: draft.municipalityIds,
      organizationIds: draft.organizationIds,
    }))
    setPage(1)
  }

  function aplicarSetores(draft: ContactFilterValues) {
    setValues((atual) => ({
      ...atual,
      sectorIds: draft.sectorIds,
      moduleIds: draft.moduleIds,
    }))
    setPage(1)
  }

  function limparFiltro(name: FilterName) {
    setValues((atual) => {
      if (name === 'setor') return { ...atual, sectorIds: [] }
      if (name === 'modulo') return { ...atual, moduleIds: [] }
      if (name === 'municipio') return { ...atual, municipalityIds: [] }
      return { ...atual, organizationIds: [] }
    })
    setPage(1)
  }

  function limparTudo() {
    setValues(valoresVazios())
    setQuery('')
    setPage(1)
  }

  function ordenar(column: SortColumn, direction: 'asc' | 'desc') {
    setSort({ column, direction })
    setPage(1)
  }

  const selecionar = (contact: Contact) => {
    if (!contact.phone && variant !== 'enviar') {
      return
    }
    onChoose(contact)
  }

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex items-center gap-2">
        <div className={cn('flex min-w-0 items-center gap-2', isMobile ? 'w-full' : 'flex-1')}>
          <SearchBox
            value={query}
            onChange={(value) => {
              setQuery(value)
              setPage(1)
            }}
            label="Buscar contato"
            placeholder="Nome, município, telefone ou CNPJ"
            onClear={
              query !== ''
                ? () => {
                    setQuery('')
                    setPage(1)
                  }
                : undefined
            }
            className={cn(isMobile && 'min-w-0 flex-1 max-w-none')}
          />
          {isMobile && (
            <Button
              variant="outline"
              data-proto="filtros-celular"
              onClick={() => setPanelOpen(true)}
              aria-label={
                activeEntries.length > 0
                  ? `Filtros, ${activeEntries.length} ${activeEntries.length === 1 ? 'ativo' : 'ativos'}`
                  : 'Filtros'
              }
            >
              <ListFilter strokeWidth={1.7} aria-hidden />
              Filtros
              {activeEntries.length > 0 && (
                <span
                  aria-hidden
                  className="mono-num flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[calc(10px*var(--text-scale))] leading-none font-medium text-primary-foreground"
                >
                  {activeEntries.length}
                </span>
              )}
            </Button>
          )}
        </div>
        {onRegister && !isMobile && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-proto="novo-contato"
            onClick={onRegister}
            className="shrink-0"
          >
            <Plus strokeWidth={1.7} aria-hidden />
            Novo contato
          </Button>
        )}
      </div>
      {onRegister && isMobile && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          data-proto="novo-contato"
          onClick={onRegister}
          className="self-start"
        >
          <Plus strokeWidth={1.7} aria-hidden />
          Novo contato
        </Button>
      )}
      {hasAnyFilter && (
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {activeEntries.map((entry) => (
            <EtiquetaFiltro
              key={entry.name}
              name={entry.name}
              label={entry.label}
              text={entry.text}
              onRemove={() => limparFiltro(entry.name)}
            />
          ))}
          <Button variant="ghost" size="sm" data-proto="limpar-tudo" onClick={limparTudo}>
            <X strokeWidth={1.7} aria-hidden />
            Limpar filtros
          </Button>
        </div>
      )}
      <Card className="min-h-0 gap-0 overflow-hidden py-0">
        {visiveis.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-10">
            <BookUser
              strokeWidth={1.7}
              aria-hidden
              className="size-[30px] text-ink-faint opacity-50"
            />
            <p className="caption text-ink-faint">
              {hasAnyFilter ? 'Nenhum contato encontrado.' : 'Nenhum contato cadastrado.'}
            </p>
          </div>
        ) : isMobile ? (
          <ul aria-label="Contatos" className="max-h-[min(46vh,400px)] overflow-y-auto">
            {visiveis.map((contact) => {
              const disabled = !contact.phone
              return (
                <li key={contact.id} className="border-b border-line-soft last:border-0">
                  <button
                    type="button"
                    data-proto={`contato-${contact.id}`}
                    disabled={disabled}
                    onClick={() => selecionar(contact)}
                    className="flex w-full flex-col gap-2 px-4 py-3 text-left transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
                  >
                    <ContactIdentity contact={contact} />
                    <div className="flex min-w-0 flex-col gap-1 pl-[42px]">
                      <ContactOrganization organization={contact.organization} />
                      <ContactSectors contact={contact} />
                    </div>
                  </button>
                </li>
              )
            })}
          </ul>
        ) : (
          <Table containerClassName="max-h-[min(46vh,400px)] overflow-auto" className="table-fixed">
            <colgroup>
              <col className="w-[35%]" />
              <col className="w-[31%]" />
              <col className="w-[34%]" />
            </colgroup>
            <TableHeader className="sticky top-0 z-10">
              <TableRow>
                <ColumnMenu
                  label="Contato"
                  columnKey="nome"
                  active={false}
                  sorted={sort.column === 'nome'}
                  direction={sort.direction}
                  values={values}
                  onSort={(direction) => ordenar('nome', direction)}
                />
                <ColumnMenu
                  label="Órgão"
                  columnKey="orgao"
                  active={orgaoActive}
                  sorted={sort.column === 'orgao'}
                  direction={sort.direction}
                  filterKind="orgao"
                  values={values}
                  onApply={aplicarOrgao}
                  onClear={() => {
                    setValues((atual) => ({
                      ...atual,
                      municipalityIds: [],
                      organizationIds: [],
                    }))
                    setPage(1)
                  }}
                  onSort={(direction) => ordenar('orgao', direction)}
                />
                <ColumnMenu
                  label="Setores e módulos"
                  columnKey="setores"
                  active={setoresActive}
                  sorted={false}
                  direction={sort.direction}
                  sortable={false}
                  filterKind="setores"
                  values={values}
                  onApply={aplicarSetores}
                  onClear={() => {
                    setValues((atual) => ({ ...atual, sectorIds: [], moduleIds: [] }))
                    setPage(1)
                  }}
                />
              </TableRow>
            </TableHeader>
            <TableBody>
              {visiveis.map((contact) => {
                const disabled = !contact.phone
                return (
                  <TableRow
                    key={contact.id}
                    data-proto={`contato-${contact.id}`}
                    tabIndex={disabled ? -1 : 0}
                    aria-disabled={disabled || undefined}
                    onClick={() => selecionar(contact)}
                    onKeyDown={(event) => {
                      if (disabled) return
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        selecionar(contact)
                      }
                    }}
                    className={cn(
                      'align-top outline-none',
                      disabled
                        ? 'cursor-not-allowed opacity-50 hover:bg-transparent'
                        : 'cursor-pointer focus-visible:bg-muted',
                    )}
                  >
                    <TableCell className="whitespace-normal px-3 py-2.5 align-top">
                      <ContactIdentity contact={contact} />
                    </TableCell>
                    <TableCell className="whitespace-normal px-3 py-2.5 align-top">
                      <ContactOrganization organization={contact.organization} />
                    </TableCell>
                    <TableCell className="whitespace-normal px-3 py-2.5 align-top">
                      <ContactSectors contact={contact} />
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
        <Pagination
          page={paginaAtual}
          pageSize={pageSize}
          total={filtrados.length}
          noun={['contato', 'contatos']}
          onPage={setPage}
          onPageSize={(size) => {
            setPageSize(size)
            setPage(1)
          }}
        />
      </Card>
      {panelOpen && (
        <PainelFiltros
          values={values}
          sort={sort}
          onApply={(novos, novaOrdem) => {
            setValues(novos)
            setSort(novaOrdem)
            setPage(1)
          }}
          onClose={() => setPanelOpen(false)}
        />
      )}
    </div>
  )
}

// --- casca do app -----------------------------------------------------------

const nomesPerfil: Record<Perfil, string> = {
  admin: 'Administrador',
  atendente: 'Atendente · Suporte Sistemas',
}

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
      {item('Chamados', MessagesSquare)}
      {item('Contatos', BookUser, true)}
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
          <p className="caption truncate text-ink-soft">{nomesPerfil[perfil]}</p>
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

// --- as três janelas --------------------------------------------------------

const sheetWidth = 'w-[min(880px,92vw)] max-w-[92vw]'

function SetorField({ seletor }: { seletor?: boolean }) {
  if (!seletor) {
    return (
      <Field>
        <FieldLabel>Setor</FieldLabel>
        <p className="body-strong">{userSector.name}</p>
        <FieldDescription>
          Atendente e supervisor registram no próprio setor; só o administrador troca.
        </FieldDescription>
      </Field>
    )
  }
  return (
    <Field>
      <FieldLabel htmlFor="setor-janela">Setor</FieldLabel>
      <Select
        items={setores.map((item) => ({ value: String(item.id), label: item.name }))}
        value={String(userSector.id)}
        onValueChange={() => undefined}
      >
        <SelectTrigger id="setor-janela" className="w-full">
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
      <FieldDescription>O chamado sai pelo número do setor escolhido.</FieldDescription>
    </Field>
  )
}

function JanelaNovo({ onClose }: { onClose: () => void }) {
  const [contact, setContact] = useState<Contact | null>(null)
  const [mensagem, setMensagem] = useState('')
  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className={sheetWidth} showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Novo chamado</DialogTitle>
          <DialogDescription>
            A mensagem sai pelo número do setor e o chamado fica com você.
          </DialogDescription>
        </DialogHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-[15px] overflow-y-auto px-5 py-[18px]">
          {perfil === 'admin' && <SetorField seletor />}
          {contact ? (
            <>
              <Field>
                <FieldLabel>Contato</FieldLabel>
                <ChosenContact contact={contact} onSwap={() => setContact(null)} />
              </Field>
              <Field>
                <FieldLabel htmlFor="mensagem-novo">Mensagem</FieldLabel>
                <Textarea
                  id="mensagem-novo"
                  value={mensagem}
                  onChange={(event) => setMensagem(event.target.value)}
                />
              </Field>
            </>
          ) : (
            <ContactSelector variant="novo" onChoose={setContact} onRegister={() => undefined} />
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button disabled={!contact}>Enviar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function JanelaEnviar({ onClose }: { onClose: () => void }) {
  const [contact, setContact] = useState<Contact | null>(null)
  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className={sheetWidth} showCloseButton>
        <DialogHeader>
          <DialogTitle>Enviar contato</DialogTitle>
          <DialogDescription>
            {contact
              ? 'Confira o cartão antes de enviar.'
              : 'Busque no cadastro de Órgãos e contatos. O cartão sai pelo número do setor.'}
          </DialogDescription>
        </DialogHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-[15px] overflow-y-auto px-5 py-[18px]">
          {contact ? (
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <p className="label text-ink-soft">Como o cliente recebe</p>
                <div className="flex items-start gap-2.5 rounded-(--radius-12) border border-line bg-card p-3">
                  <ProtoAvatar contact={contact} size={36} />
                  <div className="min-w-0">
                    <p className="body-strong break-words">{contact.name}</p>
                    <p className="caption break-words text-ink-soft">
                      {contact.organization
                        ? organizationLabel(
                            contact.organization.name,
                            contact.organization.municipality.name,
                          )
                        : 'Não cadastrado'}
                    </p>
                    <p className="mono-num caption text-ink-faint">
                      {contact.phone ? formatPhone(contact.phone) : 'Sem telefone'}
                    </p>
                  </div>
                </div>
              </div>
              <p className="caption text-ink-soft">
                Sem legenda, como o áudio. O cliente toca para conversar ou salvar.
              </p>
            </div>
          ) : (
            <ContactSelector variant="enviar" onChoose={setContact} />
          )}
        </div>
        <DialogFooter>
          {contact && (
            <Button variant="ghost" onClick={() => setContact(null)}>
              Voltar
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          {contact && <Button>Enviar</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function JanelaTelefone({ onClose }: { onClose: () => void }) {
  const [contact, setContact] = useState<Contact | null>(null)
  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className={sheetWidth} showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Registrar atendimento avulso</DialogTitle>
          <DialogDescription>
            O registro entra em Atendimentos já encerrado, com o protocolo para passar ao cliente.
          </DialogDescription>
        </DialogHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-[15px] overflow-y-auto px-5 py-[18px]">
          <SetorField seletor={perfil === 'admin'} />
          <Field>
            <FieldLabel>Contato</FieldLabel>
            {contact ? (
              <ChosenContact contact={contact} onSwap={() => setContact(null)} />
            ) : (
              <ContactSelector
                variant="telefone"
                onChoose={setContact}
                onRegister={() => undefined}
              />
            )}
          </Field>
          {contact && (
            <>
              <div className="flex items-center gap-3 pt-1">
                <span className="overline text-ink-faint">Atendimento</span>
                <span className="h-px flex-1 bg-line-soft" />
              </div>
              <Field>
                <FieldLabel htmlFor="telefone-orgao">Órgão</FieldLabel>
                <Input
                  id="telefone-orgao"
                  value={
                    contact.organization
                      ? organizationLabel(
                          contact.organization.name,
                          contact.organization.municipality.name,
                        )
                      : ''
                  }
                  readOnly
                />
                <FieldDescription>Trocar o órgão vale só para este chamado.</FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor="telefone-assunto">Assunto</FieldLabel>
                <Input id="telefone-assunto" placeholder="Assunto do atendimento" />
              </Field>
            </>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button disabled={!contact}>Registrar atendimento</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// --- página do protótipo ----------------------------------------------------

export default function Prototype853() {
  const [janela, setJanela] = useState<Janela>(janelaInicial)
  const [open, setOpen] = useState(true)
  const [key, setKey] = useState(0)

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
      const index = janelas.findIndex((item) => item.id === janela)
      const next = (index + (event.key === 'ArrowRight' ? 1 : janelas.length - 1)) % janelas.length
      trocarJanela(janelas[next].id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const current = janelas.find((item) => item.id === janela) ?? janelas[0]
  const currentIndex = janelas.findIndex((item) => item.id === janela)

  return (
    <Shell tema={tema}>
      <Topbar
        breadcrumb="Helpdesk"
        title="Contatos"
        action={
          <Button>
            <Plus strokeWidth={1.7} aria-hidden />
            Novo contato
          </Button>
        }
      />
      <div className="flex flex-1 flex-col gap-3 px-4 py-4 md:px-[30px] md:py-[30px]">
        {!open && (
          <Card className="mx-auto flex w-full max-w-[460px] flex-col gap-2 p-5">
            <p className="overline text-ink-faint">Protótipo #853</p>
            <p className="title-panel">Escolher a janela do seletor de contato</p>
            <p className="caption text-ink-soft">
              Ao reabrir, os filtros, a busca, a ordem e a página recomeçam.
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
        {open && janela === 'novo' && (
          <JanelaNovo key={`novo-${key}`} onClose={() => setOpen(false)} />
        )}
        {open && janela === 'enviar' && (
          <JanelaEnviar key={`enviar-${key}`} onClose={() => setOpen(false)} />
        )}
        {open && janela === 'telefone' && (
          <JanelaTelefone key={`telefone-${key}`} onClose={() => setOpen(false)} />
        )}
      </div>
      {!captura && (
        <div className="fixed bottom-4 left-1/2 z-[70] flex -translate-x-1/2 items-center gap-1 rounded-(--radius-pill) border border-line bg-foreground px-1.5 py-1 text-background shadow-(--shadow)">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Janela anterior"
            className="text-background hover:bg-background/15 hover:text-background"
            onClick={() => {
              const prev = (currentIndex + janelas.length - 1) % janelas.length
              trocarJanela(janelas[prev].id)
            }}
          >
            <span aria-hidden>←</span>
          </Button>
          <span className="caption px-1 font-medium whitespace-nowrap">
            Protótipo #853 · {currentIndex + 1}/{janelas.length} · {current.label}
          </span>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Próxima janela"
            className="text-background hover:bg-background/15 hover:text-background"
            onClick={() => {
              const next = (currentIndex + 1) % janelas.length
              trocarJanela(janelas[next].id)
            }}
          >
            <span aria-hidden>→</span>
          </Button>
        </div>
      )}
    </Shell>
  )
}
