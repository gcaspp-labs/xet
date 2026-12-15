import { type ReactNode } from 'react'
import { TextFilterContent } from '@/components/ColumnFilter'
import {
  type LegacyLaunchErrorColumnKey,
  type LegacyLaunchErrorFilterValues,
} from '@/lib/legacy-launch'

type FilterFieldProps = {
  values: LegacyLaunchErrorFilterValues
  onChange: (values: LegacyLaunchErrorFilterValues) => void
}

const columnFields: Record<LegacyLaunchErrorColumnKey, (props: FilterFieldProps) => ReactNode> = {
  protocolo: ({ values, onChange }) => (
    <TextFilterContent
      placeholder="Parte do protocolo"
      value={values.protocol}
      onChange={(protocol) => onChange({ ...values, protocol })}
    />
  ),
  contato: ({ values, onChange }) => (
    <TextFilterContent
      placeholder="Parte do contato"
      value={values.contact}
      onChange={(contact) => onChange({ ...values, contact })}
    />
  ),
}

export function LegacyLaunchFilterFields({
  column,
  values,
  onChange,
}: {
  column: LegacyLaunchErrorColumnKey
  values: LegacyLaunchErrorFilterValues
  onChange: (values: LegacyLaunchErrorFilterValues) => void
}) {
  return <>{columnFields[column]({ values, onChange })}</>
}
