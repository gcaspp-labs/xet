import { Link } from 'react-router'
import { type MergedInto, ticketPath } from '@/lib/tickets'
import { cn } from '@/lib/utils'

export function MergedIntoLink({
  mergedInto,
  className,
}: {
  mergedInto: MergedInto
  className?: string
}) {
  return (
    <Link
      to={ticketPath(mergedInto)}
      className={cn('caption text-accent-strong underline-offset-2 hover:underline', className)}
    >
      Ver chamado {mergedInto.protocol}
    </Link>
  )
}
