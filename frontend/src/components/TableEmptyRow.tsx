import type { ReactNode } from 'react'
import { TableCell, TableRow } from '@/components/ui/table'

export function TableEmptyRow({ colSpan, children }: { colSpan: number; children: ReactNode }) {
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell
        colSpan={colSpan}
        className="body px-4 py-8 text-center whitespace-normal text-ink-faint"
      >
        {children}
      </TableCell>
    </TableRow>
  )
}
