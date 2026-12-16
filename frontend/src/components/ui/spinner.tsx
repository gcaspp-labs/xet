import { Loader2 } from "lucide-react"
import { cn } from "cn"

function Spinner({ className }: { className?: string }) {
  return (
    <Loader2
      data-slot="spinner"
      strokeWidth={1.7}
      className={cn("size-[15px] shrink-0 animate-spin", className)}
      aria-hidden
    />
  )
}

export { Spinner }
