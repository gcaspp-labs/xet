import { type ReactNode, useState } from 'react'
import { ListFilterContent, TextFilterContent } from '@/components/ColumnFilter'
import {
  type OrganizationColumnKey,
  type OrganizationFilterValues,
  useOrganizationMunicipalities,
} from '@/lib/directory'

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

type FilterFieldProps = {
  values: OrganizationFilterValues
  onChange: (values: OrganizationFilterValues) => void
}

function MunicipalityFilter({ values, onChange }: FilterFieldProps) {
  const { data: municipalities = [] } = useOrganizationMunicipalities()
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
      onToggle={(value) =>
        onChange({
          ...values,
          municipalityIds: toggleValue(values.municipalityIds, Number(value)),
        })
      }
    />
  )
}

const columnFields: Record<OrganizationColumnKey, (props: FilterFieldProps) => ReactNode> = {
  nome: ({ values, onChange }) => (
    <TextFilterContent
      placeholder="Parte do nome"
      value={values.name}
      onChange={(name) => onChange({ ...values, name })}
    />
  ),
  cnpj: ({ values, onChange }) => (
    <TextFilterContent
      placeholder="Parte do CNPJ"
      value={values.cnpj}
      onChange={(cnpj) => onChange({ ...values, cnpj })}
    />
  ),
  municipio: (props) => <MunicipalityFilter {...props} />,
}

export function OrganizationFilterFields({
  column,
  values,
  onChange,
}: {
  column: OrganizationColumnKey
  values: OrganizationFilterValues
  onChange: (values: OrganizationFilterValues) => void
}) {
  return <>{columnFields[column]({ values, onChange })}</>
}
