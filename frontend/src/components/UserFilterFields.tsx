import { type ReactNode, useState } from 'react'
import { ListFilterContent, TextFilterContent } from '@/components/ColumnFilter'
import {
  type UserColumnKey,
  type UserFilterValues,
  type UserStatus,
  userRoles,
  userStatusLabels,
  userStatuses,
  useSectors,
} from '@/lib/admin'
import type { Role } from '@/lib/auth'
import { matchesLabel, toggleValue } from '@/lib/filter-helpers'
import { roleLabels } from '@/lib/format'

type FilterFieldProps = {
  values: UserFilterValues
  onChange: (values: UserFilterValues) => void
}

function RoleFilter({ values, onChange }: FilterFieldProps) {
  const [search, setSearch] = useState('')
  const options = userRoles
    .map((role) => ({ value: role, label: roleLabels[role] }))
    .filter((option) => matchesLabel(option.label, search))
  return (
    <ListFilterContent
      label="Papel"
      options={options}
      selected={values.roles}
      search={search}
      onSearch={setSearch}
      onToggle={(value) => onChange({ ...values, roles: toggleValue(values.roles, value as Role) })}
    />
  )
}

function SectorFilter({ values, onChange }: FilterFieldProps) {
  const { data: sectors = [] } = useSectors()
  const [search, setSearch] = useState('')
  const options = [
    ...sectors.map((sector) => ({ value: String(sector.id), label: sector.name })),
    { value: 'none', label: 'Todos' },
  ].filter((option) => matchesLabel(option.label, search))
  return (
    <ListFilterContent
      label="Setor"
      options={options}
      selected={values.sectors}
      search={search}
      onSearch={setSearch}
      onToggle={(value) => onChange({ ...values, sectors: toggleValue(values.sectors, value) })}
    />
  )
}

function StatusFilter({ values, onChange }: FilterFieldProps) {
  const [search, setSearch] = useState('')
  const options = userStatuses
    .map((status) => ({ value: status, label: userStatusLabels[status] }))
    .filter((option) => matchesLabel(option.label, search))
  return (
    <ListFilterContent
      label="Situação"
      options={options}
      selected={values.statuses}
      search={search}
      onSearch={setSearch}
      onToggle={(value) =>
        onChange({ ...values, statuses: toggleValue(values.statuses, value as UserStatus) })
      }
    />
  )
}

const columnFields: Record<UserColumnKey, (props: FilterFieldProps) => ReactNode> = {
  usuario: ({ values, onChange }) => (
    <TextFilterContent
      placeholder="Parte do nome, apelido ou e-mail"
      value={values.name}
      onChange={(name) => onChange({ ...values, name })}
    />
  ),
  papel: (props) => <RoleFilter {...props} />,
  setor: (props) => <SectorFilter {...props} />,
  situacao: (props) => <StatusFilter {...props} />,
}

export function UserFilterFields({
  column,
  values,
  onChange,
}: {
  column: UserColumnKey
  values: UserFilterValues
  onChange: (values: UserFilterValues) => void
}) {
  return <>{columnFields[column]({ values, onChange })}</>
}
