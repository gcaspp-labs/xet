import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'

// O X do chamado na fila (#395) fica sempre visível no fim da linha de ações, à direita do item e
// longe do Assumir, que é o que evita o clique errado. Desde a #683 ele abre a janela que oferece
// mesclar no último encerrado e cancelar; não cancela mais direto. Na lista do Dashboard, o `z-10`
// põe o clique acima da área da linha que abre o chamado, como no Assumir.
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
