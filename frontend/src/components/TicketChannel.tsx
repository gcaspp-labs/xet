import { Phone } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

export function PhoneTag({ className }: { className?: string }) {
  return (
    <Badge variant="tag" className={className}>
      <Phone strokeWidth={1.7} aria-hidden className="size-3" />
      Avulso
    </Badge>
  )
}
