import {
  type ComponentType,
  type ReactNode,
  type UIEventHandler,
  useDeferredValue,
  useState,
} from 'react'
import { ListFilterContent } from '@/components/ColumnFilter'
import { useSectors } from '@/lib/admin'
import {
  type ContactFilterColumn,
  type ContactFilterName,
  type ContactFilterValues,
  type Organization,
  useActiveModulesOf,
  useOrganizationDetails,
  useOrganizationMunicipalities,
  useOrganizationOptions,
  useOrganizationOptionsOfMunicipalities,
} from '@/lib/directory'
import { organizationLabel } from '@/lib/format'

function normalize(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

function matches(label: string, search: string) {
  return normalize(label).includes(normalize(search.trim()))
}

function toggleValue(list: number[], value: number) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value]
}

type FilterFieldProps = {
  values: ContactFilterValues
  onChange: (values: ContactFilterValues) => void
}

export function SectorFilterField({ values, onChange }: FilterFieldProps) {
  const { data: sectors = [] } = useSectors()
  const [search, setSearch] = useState('')
  const options = sectors
    .filter((sector) => matches(sector.name, search))
    .map((sector) => ({ value: String(sector.id), label: sector.name }))
  return (
    <ListFilterContent
      label="Setor"
      options={options}
      selected={values.sectorIds.map(String)}
      search={search}
      onSearch={setSearch}
      emptyLabel="Nenhum setor encontrado."
      onToggle={(value) =>
        onChange({ ...values, sectorIds: toggleValue(values.sectorIds, Number(value)) })
      }
    />
  )
}

export function ModuleFilterField({ values, onChange }: FilterFieldProps) {
  const { data: sectors = [] } = useSectors()
  const { modules: loaded } = useActiveModulesOf(sectors.map((sector) => sector.id))
  const modules = [...new Map(loaded.map((module) => [module.id, module])).values()]
  const [search, setSearch] = useState('')
  const options = modules
    .filter((module) => matches(module.name, search))
    .map((module) => ({ value: String(module.id), label: module.name }))
  return (
    <ListFilterContent
      label="Módulo"
      options={options}
      selected={values.moduleIds.map(String)}
      search={search}
      onSearch={setSearch}
      emptyLabel="Nenhum módulo encontrado."
      onToggle={(value) =>
        onChange({ ...values, moduleIds: toggleValue(values.moduleIds, Number(value)) })
      }
    />
  )
}

export function MunicipalityFilterField({ values, onChange }: FilterFieldProps) {
  const { data: municipalities = [] } = useOrganizationMunicipalities()
  const { details: organizations } = useOrganizationDetails(values.organizationIds)
  const [search, setSearch] = useState('')
  const options = municipalities
    .filter((municipality) => matches(municipality.name, search))
    .map((municipality) => ({ value: String(municipality.id), label: municipality.name }))
  return (
    <ListFilterContent
      label="Município"
      options={options}
      selected={values.municipalityIds.map(String)}
      search={search}
      onSearch={setSearch}
      emptyLabel="Nenhum município encontrado."
      onToggle={(value) => {
        const municipalityIds = toggleValue(values.municipalityIds, Number(value))
        const organizationIds = values.organizationIds.filter((id) => {
          const organization = organizations[id]
          return (
            municipalityIds.length === 0 ||
            (organization !== undefined && municipalityIds.includes(organization.municipality.id))
          )
        })
        onChange({ ...values, municipalityIds, organizationIds })
      }}
    />
  )
}

export function OrganizationFilterField({ values, onChange }: FilterFieldProps) {
  if (values.municipalityIds.length > 1) {
    return <ManyMunicipalitiesOrganizationField values={values} onChange={onChange} />
  }
  return <PagedOrganizationField values={values} onChange={onChange} />
}

function OrganizationList({
  values,
  onChange,
  organizations,
  search,
  onSearch,
  loading = false,
  onScroll,
}: FilterFieldProps & {
  organizations: Organization[]
  search: string
  onSearch: (value: string) => void
  loading?: boolean
  onScroll?: UIEventHandler<HTMLDivElement>
}) {
  const options = organizations.map((organization) => ({
    value: String(organization.id),
    label: organizationLabel(organization.name, organization.municipality.name),
  }))
  return (
    <ListFilterContent
      label="Órgão"
      options={options}
      selected={values.organizationIds.map(String)}
      search={search}
      onSearch={onSearch}
      loading={loading}
      emptyLabel="Nenhum órgão encontrado."
      onScroll={onScroll}
      onToggle={(value) =>
        onChange({
          ...values,
          organizationIds: toggleValue(values.organizationIds, Number(value)),
        })
      }
    />
  )
}

function PagedOrganizationField({ values, onChange }: FilterFieldProps) {
  const [search, setSearch] = useState('')
  const deferred = useDeferredValue(search)
  const municipalityId = values.municipalityIds.length === 1 ? values.municipalityIds[0] : undefined
  const { data, hasNextPage, isFetchingNextPage, fetchNextPage, isFetching } =
    useOrganizationOptions(deferred, municipalityId)
  const organizations = data?.pages.flatMap((page) => page.items) ?? []
  const loadMore = () => {
    if (hasNextPage && !isFetchingNextPage) {
      void fetchNextPage()
    }
  }
  return (
    <OrganizationList
      values={values}
      onChange={onChange}
      organizations={organizations}
      search={search}
      onSearch={setSearch}
      loading={isFetching && organizations.length === 0}
      onScroll={(event) => {
        const { scrollTop, clientHeight, scrollHeight } = event.currentTarget
        if (scrollHeight - scrollTop - clientHeight <= 8) {
          loadMore()
        }
      }}
    />
  )
}

function ManyMunicipalitiesOrganizationField({ values, onChange }: FilterFieldProps) {
  const [search, setSearch] = useState('')
  const deferred = useDeferredValue(search)
  const { organizations, loading } = useOrganizationOptionsOfMunicipalities(
    deferred,
    values.municipalityIds,
  )
  return (
    <OrganizationList
      values={values}
      onChange={onChange}
      organizations={organizations}
      search={search}
      onSearch={setSearch}
      loading={loading && organizations.length === 0}
    />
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

export function ContactColumnFilterFields({
  column,
  values,
  onChange,
}: {
  column: 'orgao' | 'setores'
  values: ContactFilterValues
  onChange: (values: ContactFilterValues) => void
}) {
  if (column === 'orgao') {
    return (
      <div className="flex flex-col gap-4">
        <FieldSection title="Município">
          <MunicipalityFilterField values={values} onChange={onChange} />
        </FieldSection>
        <FieldSection title="Órgão">
          <OrganizationFilterField values={values} onChange={onChange} />
        </FieldSection>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-4">
      <FieldSection title="Setor">
        <SectorFilterField values={values} onChange={onChange} />
      </FieldSection>
      <FieldSection title="Módulo">
        <ModuleFilterField values={values} onChange={onChange} />
      </FieldSection>
    </div>
  )
}

const contactFilterFields: Record<ContactFilterName, ComponentType<FilterFieldProps>> = {
  setor: SectorFilterField,
  modulo: ModuleFilterField,
  municipio: MunicipalityFilterField,
  orgao: OrganizationFilterField,
}

export function ContactFilterField({
  column,
  values,
  onChange,
}: {
  column: ContactFilterColumn
  values: ContactFilterValues
  onChange: (values: ContactFilterValues) => void
}) {
  if (column === 'nome') return null
  const Field = contactFilterFields[column]
  return <Field values={values} onChange={onChange} />
}
