import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function CancelQueueButton({
  contactName,
  onClick,
}: {
  contactName: string
  onClick: () => void
}) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={`Cancelar chamado de ${contactName}`}
      title="Cancelar chamado"
      className="relative z-10 text-ink-soft hover:bg-danger-soft hover:text-destructive"
      onClick={onClick}
    >
      <X strokeWidth={1.7} aria-hidden />
    </Button>
  )
}
