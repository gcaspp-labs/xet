import { type ReactNode, useState } from 'react'
import { ListFilterContent, TextFilterContent } from '@/components/ColumnFilter'
import {
  type ModuleColumnKey,
  type ModuleFilterValues,
  type ModuleStatus,
  moduleStatusLabels,
  moduleStatuses,
} from '@/lib/admin'
import { matchesLabel, toggleValue } from '@/lib/filter-helpers'

type FilterFieldProps = {
  values: ModuleFilterValues
  onChange: (values: ModuleFilterValues) => void
}

function StatusFilter({ values, onChange }: FilterFieldProps) {
  const [search, setSearch] = useState('')
  const options = moduleStatuses
    .map((status) => ({ value: status, label: moduleStatusLabels[status] }))
    .filter((option) => matchesLabel(option.label, search))
  return (
    <ListFilterContent
      label="Situação"
      options={options}
      selected={values.statuses}
      search={search}
      onSearch={setSearch}
      onToggle={(value) =>
        onChange({ ...values, statuses: toggleValue(values.statuses, value as ModuleStatus) })
      }
    />
  )
}

const columnFields: Record<ModuleColumnKey, (props: FilterFieldProps) => ReactNode> = {
  modulo: ({ values, onChange }) => (
    <TextFilterContent
      placeholder="Parte do nome do módulo"
      value={values.name}
      onChange={(name) => onChange({ ...values, name })}
    />
  ),
  situacao: (props) => <StatusFilter {...props} />,
}

export function ModuleFilterFields({
  column,
  values,
  onChange,
}: {
  column: ModuleColumnKey
  values: ModuleFilterValues
  onChange: (values: ModuleFilterValues) => void
}) {
  return <>{columnFields[column]({ values, onChange })}</>
}
