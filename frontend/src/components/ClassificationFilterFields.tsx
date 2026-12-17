import { type ReactNode, useState } from 'react'
import { ListFilterContent, TextFilterContent } from '@/components/ColumnFilter'
import {
  type ClassificationColumnKey,
  type ClassificationFilterValues,
  type ClassificationStatus,
  classificationStatusLabels,
  classificationStatuses,
  useSectors,
} from '@/lib/admin'
import { matchesLabel, toggleValue } from '@/lib/filter-helpers'

type FilterFieldProps = {
  values: ClassificationFilterValues
  onChange: (values: ClassificationFilterValues) => void
}

function StatusFilter({ values, onChange }: FilterFieldProps) {
  const [search, setSearch] = useState('')
  const options = classificationStatuses
    .map((status) => ({ value: status, label: classificationStatusLabels[status] }))
    .filter((option) => matchesLabel(option.label, search))
  return (
    <ListFilterContent
      label="Situação"
      options={options}
      selected={values.statuses}
      search={search}
      onSearch={setSearch}
      emptyLabel="Nenhuma situação encontrada."
      onToggle={(value) =>
        onChange({
          ...values,
          statuses: toggleValue(values.statuses, value as ClassificationStatus),
        })
      }
    />
  )
}

function SectorFilter({ values, onChange }: FilterFieldProps) {
  const { data: sectors = [] } = useSectors()
  const [search, setSearch] = useState('')
  const options = sectors
    .map((sector) => ({ value: String(sector.id), label: sector.name }))
    .filter((option) => matchesLabel(option.label, search))
  return (
    <ListFilterContent
      label="Setor"
      options={options}
      selected={values.sectors}
      search={search}
      onSearch={setSearch}
      emptyLabel="Nenhum setor encontrado."
      onToggle={(value) => onChange({ ...values, sectors: toggleValue(values.sectors, value) })}
    />
  )
}

const columnFields: Record<ClassificationColumnKey, (props: FilterFieldProps) => ReactNode> = {
  nome: ({ values, onChange }) => (
    <TextFilterContent
      placeholder="Parte do nome"
      value={values.name}
      onChange={(name) => onChange({ ...values, name })}
    />
  ),
  depara: ({ values, onChange }) => (
    <TextFilterContent
      placeholder="Parte do de-para no 4R"
      value={values.legacy}
      onChange={(legacy) => onChange({ ...values, legacy })}
    />
  ),
  situacao: (props) => <StatusFilter {...props} />,
  setor: (props) => <SectorFilter {...props} />,
}

export function ClassificationFilterFields({
  column,
  values,
  onChange,
}: {
  column: ClassificationColumnKey
  values: ClassificationFilterValues
  onChange: (values: ClassificationFilterValues) => void
}) {
  return <>{columnFields[column]({ values, onChange })}</>
}
