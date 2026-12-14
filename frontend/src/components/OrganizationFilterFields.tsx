import { type ReactNode, useState } from 'react'
import { ListFilterContent, TextFilterContent } from '@/components/ColumnFilter'
import {
  type OrganizationColumnKey,
  type OrganizationFilterValues,
  useOrganizationMunicipalities,
} from '@/lib/directory'
import { matchesLabel, toggleValue } from '@/lib/filter-helpers'

type FilterFieldProps = {
  values: OrganizationFilterValues
  onChange: (values: OrganizationFilterValues) => void
}

function MunicipalityFilter({ values, onChange }: FilterFieldProps) {
  const { data: municipalities = [] } = useOrganizationMunicipalities()
  const [search, setSearch] = useState('')
  const options = municipalities
    .filter((municipality) => matchesLabel(municipality.name, search))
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
