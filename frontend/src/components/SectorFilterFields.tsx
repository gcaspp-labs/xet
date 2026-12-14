import { type ReactNode, useState } from 'react'
import { ListFilterContent, TextFilterContent } from '@/components/ColumnFilter'
import {
  type Sector,
  type SectorColumnKey,
  type SectorFilterValues,
  sectorConnectionStatuses,
} from '@/lib/admin'
import { matchesLabel, toggleValue } from '@/lib/filter-helpers'
import { connectionLabels } from '@/lib/format'

type FilterFieldProps = {
  values: SectorFilterValues
  onChange: (values: SectorFilterValues) => void
}

function ConnectionFilter({ values, onChange }: FilterFieldProps) {
  const [search, setSearch] = useState('')
  const options = sectorConnectionStatuses
    .map((status) => ({ value: status, label: connectionLabels[status].label }))
    .filter((option) => matchesLabel(option.label, search))
  return (
    <ListFilterContent
      label="Conexão"
      options={options}
      selected={values.connections}
      search={search}
      onSearch={setSearch}
      onToggle={(value) =>
        onChange({
          ...values,
          connections: toggleValue(values.connections, value as Sector['connectionStatus']),
        })
      }
    />
  )
}

const columnFields: Record<SectorColumnKey, (props: FilterFieldProps) => ReactNode> = {
  setor: ({ values, onChange }) => (
    <TextFilterContent
      placeholder="Parte do nome"
      value={values.name}
      onChange={(name) => onChange({ ...values, name })}
    />
  ),
  email: ({ values, onChange }) => (
    <TextFilterContent
      placeholder="Parte do e-mail"
      value={values.email}
      onChange={(email) => onChange({ ...values, email })}
    />
  ),
  numero: ({ values, onChange }) => (
    <TextFilterContent
      placeholder="Trecho do número"
      value={values.phone}
      onChange={(phone) => onChange({ ...values, phone })}
    />
  ),
  conexao: (props) => <ConnectionFilter {...props} />,
}

export function SectorFilterFields({
  column,
  values,
  onChange,
}: {
  column: SectorColumnKey
  values: SectorFilterValues
  onChange: (values: SectorFilterValues) => void
}) {
  return <>{columnFields[column]({ values, onChange })}</>
}
