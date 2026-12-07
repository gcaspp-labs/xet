import { Phone } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

// Canal do atendimento: só o atendimento avulso ganha marca, a Tag "Avulso"
// com o ícone (categoria, não situação); os de WhatsApp ficam como sempre. Modelo
// oficial da marca na lista de Atendimentos (design da #320).
export function PhoneTag({ className }: { className?: string }) {
  return (
    <Badge variant="tag" className={className}>
      <Phone strokeWidth={1.7} aria-hidden className="size-3" />
      Avulso
    </Badge>
  )
}
