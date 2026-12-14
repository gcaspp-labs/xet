import { type ReactNode, useState } from 'react'
import { ListFilterContent, TextFilterContent } from '@/components/ColumnFilter'
import { type SubjectColumnKey, type SubjectFilterValues, useModules } from '@/lib/admin'
import { matchesLabel, toggleValue } from '@/lib/filter-helpers'

type FilterFieldProps = {
  sectorId: number
  values: SubjectFilterValues
  onChange: (values: SubjectFilterValues) => void
}

function ModuleFilter({ sectorId, values, onChange }: FilterFieldProps) {
  const { data: modules = [] } = useModules(sectorId)
  const [search, setSearch] = useState('')
  const options = [
    ...modules.map((module) => ({
      value: String(module.id),
      label: `${module.name}${module.active ? '' : ' (desativado)'}`,
    })),
    { value: 'none', label: 'Sem módulo' },
  ].filter((option) => matchesLabel(option.label, search))
  return (
    <ListFilterContent
      label="Módulo"
      options={options}
      selected={values.modules}
      search={search}
      onSearch={setSearch}
      emptyLabel="Nenhum módulo encontrado."
      onToggle={(value) => onChange({ ...values, modules: toggleValue(values.modules, value) })}
    />
  )
}

const columnFields: Record<SubjectColumnKey, (props: FilterFieldProps) => ReactNode> = {
  assunto: ({ values, onChange }) => (
    <TextFilterContent
      placeholder="Parte do assunto"
      value={values.name}
      onChange={(name) => onChange({ ...values, name })}
    />
  ),
  modulo: (props) => <ModuleFilter {...props} />,
}

export function SubjectFilterFields({
  sectorId,
  column,
  values,
  onChange,
}: {
  sectorId: number
  column: SubjectColumnKey
  values: SubjectFilterValues
  onChange: (values: SubjectFilterValues) => void
}) {
  return <>{columnFields[column]({ sectorId, values, onChange })}</>
}
