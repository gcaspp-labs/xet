import { Search, X } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

// SearchBox do design system: largura máxima de 260px e busca imediata, sem botão.
// Com `onClear`, mostra o X para limpar o texto; `className` ajusta a largura na tela.
export function SearchBox({
  value,
  onChange,
  label,
  placeholder,
  autoFocus = false,
  onClear,
  className,
}: {
  value: string
  onChange: (value: string) => void
  label: string
  placeholder: string
  // A busca recebe o foco ao abrir a janela, como no "Enviar contato".
  autoFocus?: boolean
  onClear?: () => void
  className?: string
}) {
  return (
    <div className={cn('relative w-full max-w-[260px]', className)}>
      <Search
        strokeWidth={1.7}
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-[11px] size-[15px] -translate-y-1/2 text-ink-faint"
      />
      <Input
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        autoFocus={autoFocus}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          'pl-[32px] [&::-webkit-search-cancel-button]:appearance-none',
          onClear && 'pr-8',
        )}
      />
      {onClear && value && (
        <button
          type="button"
          aria-label="Limpar busca"
          title="Limpar busca"
          onClick={onClear}
          className="absolute top-1/2 right-1.5 flex size-6 -translate-y-1/2 items-center justify-center rounded-(--radius-6) text-ink-faint outline-none hover:bg-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <X strokeWidth={1.7} aria-hidden className="size-[15px]" />
        </button>
      )}
    </div>
  )
}
