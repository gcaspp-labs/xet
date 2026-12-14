import { useDeferredValue, useState } from 'react'
import {
  ListFilterContent,
  PeriodFilterContent,
  TextFilterContent,
} from '@/components/ColumnFilter'
import { useSectors } from '@/lib/admin'
import { useCurrentUser } from '@/lib/auth'
import {
  type ClosedTicketColumnKey,
  type ClosedTicketFilterValues,
  legacyLaunchRowStates,
  situationKinds,
  situationLabel,
  useClosedTicketFilterOptions,
  useClosedTicketSubjects,
} from '@/lib/closed-tickets'
import { useOrganizationOptions } from '@/lib/directory'
import { legacyLaunchStateMeta } from '@/lib/legacy-launch'

function normalize(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

function matches(label: string, search: string) {
  return normalize(label).includes(normalize(search.trim()))
}

function toggleValue<T>(list: T[], value: T) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value]
}

function toggleId(list: number[], value: number) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value]
}

export function ClosedTicketFilterFields({
  column,
  values,
  onChange,
}: {
  column: ClosedTicketColumnKey
  values: ClosedTicketFilterValues
  onChange: (values: ClosedTicketFilterValues) => void
}) {
  switch (column) {
    case 'protocolo':
      return (
        <TextFilterContent
          placeholder="Parte do protocolo"
          value={values.protocol}
          onChange={(value) => onChange({ ...values, protocol: value })}
        />
      )
    case 'contato':
      return (
        <TextFilterContent
          placeholder="Nome ou telefone"
          value={values.contact}
          onChange={(value) => onChange({ ...values, contact: value })}
        />
      )
    case 'data':
      return (
        <PeriodFilterContent
          value={values.period}
          onChange={(period) => onChange({ ...values, period })}
        />
      )
    case 'orgao':
      return <OrganizationFilter values={values} onChange={onChange} />
    case 'setor':
      return <SectorFilter values={values} onChange={onChange} />
    case 'responsavel':
      return <AssigneeFilter values={values} onChange={onChange} />
    case 'modulos':
      return <ModuleFilter values={values} onChange={onChange} />
    case 'assunto':
      return <SubjectFilter values={values} onChange={onChange} />
    case 'situacao':
      return <SituationFilter values={values} onChange={onChange} />
    case 'legado':
      return <LegacyStatusFilter values={values} onChange={onChange} />
  }
}

function SectorFilter({
  values,
  onChange,
}: {
  values: ClosedTicketFilterValues
  onChange: (values: ClosedTicketFilterValues) => void
}) {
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
      onToggle={(value) =>
        onChange({
          ...values,
          sectorIds: toggleId(values.sectorIds, Number(value)),
          assigneeIds: [],
          modules: [],
        })
      }
    />
  )
}

function OrganizationFilter({
  values,
  onChange,
}: {
  values: ClosedTicketFilterValues
  onChange: (values: ClosedTicketFilterValues) => void
}) {
  const [search, setSearch] = useState('')
  const deferred = useDeferredValue(search)
  const { data, hasNextPage, isFetchingNextPage, fetchNextPage, isFetching } =
    useOrganizationOptions(deferred)
  const organizations = data?.pages.flatMap((page) => page.items) ?? []
  const options = organizations.map((organization) => ({
    value: String(organization.id),
    label: organization.name,
  }))
  const loadMore = () => {
    if (hasNextPage && !isFetchingNextPage) {
      void fetchNextPage()
    }
  }
  return (
    <ListFilterContent
      label="Órgão"
      options={options}
      selected={values.organizationIds.map(String)}
      search={search}
      onSearch={setSearch}
      loading={isFetching && organizations.length === 0}
      onScroll={(event) => {
        const { scrollTop, clientHeight, scrollHeight } = event.currentTarget
        if (scrollHeight - scrollTop - clientHeight <= 8) {
          loadMore()
        }
      }}
      onToggle={(value) =>
        onChange({
          ...values,
          organizationIds: toggleId(values.organizationIds, Number(value)),
        })
      }
    />
  )
}

function AssigneeFilter({
  values,
  onChange,
}: {
  values: ClosedTicketFilterValues
  onChange: (values: ClosedTicketFilterValues) => void
}) {
  const { data: user } = useCurrentUser()
  const isAdmin = user?.role === 'admin'
  const { data, isFetching } = useClosedTicketFilterOptions(values.sectorIds, isAdmin)
  const locked = isAdmin && values.sectorIds.length === 0
  const [search, setSearch] = useState('')
  const options = (data?.assignees ?? [])
    .map((person) => ({
      value: String(person.id),
      label: person.active ? person.name : `${person.name} (inativo)`,
    }))
    .filter((option) => matches(option.label, search))
  return (
    <ListFilterContent
      label="Responsável"
      options={options}
      selected={values.assigneeIds.map(String)}
      search={search}
      onSearch={setSearch}
      loading={isFetching && !data}
      locked={locked}
      lockedHint="Escolha um setor"
      onToggle={(value) =>
        onChange({
          ...values,
          assigneeIds: toggleId(values.assigneeIds, Number(value)),
        })
      }
    />
  )
}

function ModuleFilter({
  values,
  onChange,
}: {
  values: ClosedTicketFilterValues
  onChange: (values: ClosedTicketFilterValues) => void
}) {
  const { data: user } = useCurrentUser()
  const isAdmin = user?.role === 'admin'
  const { data, isFetching } = useClosedTicketFilterOptions(values.sectorIds, isAdmin)
  const locked = isAdmin && values.sectorIds.length === 0
  const [search, setSearch] = useState('')
  const names = [...new Set((data?.modules ?? []).map((module) => module.name))]
  const options = names
    .filter((name) => matches(name, search))
    .map((name) => ({ value: name, label: name }))
  return (
    <ListFilterContent
      label="Módulos"
      options={options}
      selected={values.modules}
      search={search}
      onSearch={setSearch}
      loading={isFetching && !data}
      locked={locked}
      lockedHint="Escolha um setor"
      onToggle={(value) => onChange({ ...values, modules: toggleValue(values.modules, value) })}
    />
  )
}

function SubjectFilter({
  values,
  onChange,
}: {
  values: ClosedTicketFilterValues
  onChange: (values: ClosedTicketFilterValues) => void
}) {
  const { data: user } = useCurrentUser()
  const isAdmin = user?.role === 'admin'
  const [search, setSearch] = useState('')
  const deferred = useDeferredValue(search)
  const { data: subjects = [], isFetching } = useClosedTicketSubjects(
    values.sectorIds,
    isAdmin,
    deferred,
  )
  const options = subjects.map((subject) => ({ value: subject, label: subject }))
  return (
    <ListFilterContent
      label="Assunto"
      options={options}
      selected={values.subjects}
      search={search}
      onSearch={setSearch}
      loading={isFetching && subjects.length === 0}
      onToggle={(value) => onChange({ ...values, subjects: toggleValue(values.subjects, value) })}
    />
  )
}

function SituationFilter({
  values,
  onChange,
}: {
  values: ClosedTicketFilterValues
  onChange: (values: ClosedTicketFilterValues) => void
}) {
  const [search, setSearch] = useState('')
  const options = situationKinds
    .map((kind) => ({ value: kind, label: situationLabel(kind) }))
    .filter((option) => matches(option.label, search))
  return (
    <ListFilterContent
      label="Situação"
      options={options}
      selected={values.situations}
      search={search}
      onSearch={setSearch}
      onToggle={(value) =>
        onChange({
          ...values,
          situations: toggleValue(values.situations, value as (typeof values.situations)[number]),
        })
      }
    />
  )
}

function LegacyStatusFilter({
  values,
  onChange,
}: {
  values: ClosedTicketFilterValues
  onChange: (values: ClosedTicketFilterValues) => void
}) {
  const [search, setSearch] = useState('')
  const options = legacyLaunchRowStates
    .map((state) => ({ value: state, label: legacyLaunchStateMeta[state].label }))
    .filter((option) => matches(option.label, search))
  return (
    <ListFilterContent
      label="Status no legado"
      options={options}
      selected={values.legacyStatus}
      search={search}
      onSearch={setSearch}
      onToggle={(value) =>
        onChange({
          ...values,
          legacyStatus: toggleValue(
            values.legacyStatus,
            value as (typeof values.legacyStatus)[number],
          ),
        })
      }
    />
  )
}
