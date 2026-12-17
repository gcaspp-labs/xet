import { PhoneCopy } from '@/components/PhoneCopy'

export function TicketSubtitle({
  phone,
  sector,
  protocol,
}: {
  phone: string | null | undefined
  sector: string
  protocol: string
}) {
  return (
    <p className="caption flex flex-wrap items-center gap-x-1.5 text-ink-faint">
      <PhoneCopy phone={phone} />
      <span aria-hidden>·</span>
      <span>{sector}</span>
      <span aria-hidden>·</span>
      <span className="mono-num">{protocol}</span>
    </p>
  )
}
