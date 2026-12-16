import { Dialog as DialogPrimitive } from '@base-ui/react/dialog'
import { ArrowLeft, X } from 'lucide-react'
import { type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

export const overlayButton =
  'inline-flex items-center justify-center border border-transparent bg-transparent text-on-overlay transition-colors hover:bg-on-overlay/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-overlay disabled:pointer-events-none disabled:opacity-35'

export function PhotoViewerBackdrop() {
  return (
    <DialogPrimitive.Backdrop
      forceRender
      data-slot="photo-viewer-overlay"
      className="fixed inset-0 z-50 bg-(--overlay) backdrop-blur-sm"
    />
  )
}

export function PhotoViewerPopup({
  label,
  onClose,
  children,
  onKeyDown: onPopupKeyDown,
}: {
  label: string
  onClose: () => void
  children: ReactNode
  onKeyDown?: (event: KeyboardEvent<HTMLDivElement>) => void
}) {
  const closeOutside = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target instanceof HTMLElement && event.target.hasAttribute('data-close-outside')) {
      onClose()
    }
  }

  return (
    <DialogPrimitive.Popup
      aria-label={label}
      className="fixed inset-0 z-50 flex flex-col text-on-overlay outline-none"
      onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          onClose()
          return
        }
        onPopupKeyDown?.(event)
      }}
    >
      <div
        aria-hidden
        data-slot="photo-viewer-veil"
        className="pointer-events-none absolute inset-0 bg-(--overlay)"
      />
      <div className="relative z-10 flex min-h-0 flex-1 flex-col" onClick={closeOutside}>
        {children}
      </div>
    </DialogPrimitive.Popup>
  )
}

export function PhotoViewerBackButton({
  onClose,
  isPhone,
}: {
  onClose: () => void
  isPhone: boolean
}) {
  return (
    <button
      type="button"
      autoFocus
      onClick={onClose}
      aria-label="Voltar"
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full border border-on-overlay/25 bg-on-overlay/10 px-3.5 font-medium text-on-overlay backdrop-blur-sm transition-colors hover:bg-on-overlay/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-overlay',
        isPhone
          ? 'h-11 text-[calc(14px*var(--text-scale))]'
          : 'h-10 text-[calc(13px*var(--text-scale))]',
      )}
    >
      <ArrowLeft strokeWidth={1.7} className="size-[17px]" aria-hidden />
      Voltar
    </button>
  )
}

export function PhotoViewerCloseButton({
  onClose,
  isPhone,
}: {
  onClose: () => void
  isPhone: boolean
}) {
  return (
    <button
      type="button"
      aria-label="Fechar"
      onClick={onClose}
      className={cn(overlayButton, 'rounded-full', isPhone ? 'size-11' : 'size-9')}
    >
      <X strokeWidth={1.7} className="size-[18px]" aria-hidden />
    </button>
  )
}
