import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"
import { useTheme } from "@/lib/theme"

const Toaster = ({ ...props }: ToasterProps) => {
  const [theme] = useTheme()
  return (
    <Sonner
      theme={theme}
      position="bottom-center"
      duration={2500}
      className="toaster group"
      icons={{
        success: <CircleCheckIcon strokeWidth={1.7} className="size-4 text-success" />,
        info: <InfoIcon strokeWidth={1.7} className="size-4" />,
        warning: <TriangleAlertIcon strokeWidth={1.7} className="size-4 text-warning" />,
        error: <OctagonXIcon strokeWidth={1.7} className="size-4 text-danger" />,
        loading: <Loader2Icon strokeWidth={1.7} className="size-4 animate-spin" />,
      }}
      style={
        {
          "--normal-bg": "var(--surface)",
          "--normal-text": "var(--ink)",
          "--normal-border": "var(--line)",
          "--border-radius": "var(--radius-8)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast:
            "cn-toast body text-[calc(13px*var(--text-scale))]! pointer-events-none [&_a]:pointer-events-auto [body:has([data-slot=dialog-content])_&_a]:invisible",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
