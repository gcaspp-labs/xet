import { Dialog as DialogPrimitive } from '@base-ui/react/dialog'
import { Download, ExternalLink, Maximize, Minus, Plus } from 'lucide-react'
import { type MouseEvent, type PointerEvent, type WheelEvent, useRef, useState } from 'react'

import {
  overlayButton,
  PhotoViewerBackdrop,
  PhotoViewerBackButton,
  PhotoViewerCloseButton,
  PhotoViewerPopup,
} from '@/components/PhotoViewerChrome'
import { useIsMobile } from '@/hooks/use-mobile'
import { usePhotoViewerHistory } from '@/lib/use-photo-viewer-history'
import { cn } from '@/lib/utils'

const MIN_ZOOM = 1
const MAX_ZOOM = 5
const BUTTON_STEP = 0.5
const WHEEL_STEP = 0.25
const DOUBLE_CLICK_ZOOM = 2

type View = { scale: number; x: number; y: number }

const initialView: View = { scale: MIN_ZOOM, x: 0, y: 0 }

type ImageDownload = { href: string; name: string }

export function ImageViewer({ src, download }: { src: string; download?: ImageDownload }) {
  const isPhone = useIsMobile()
  const [open, setOpen] = useState(false)
  const onOpenChange = usePhotoViewerHistory(open, setOpen)
  const [view, setView] = useState<View>(initialView)
  const [dragging, setDragging] = useState(false)
  const drag = useRef<{ x: number; y: number; originX: number; originY: number } | null>(null)

  const zoomBy = (delta: number) => setView((current) => zoomTo(current, current.scale + delta))
  const fit = () => setView(initialView)

  const reset = () => {
    drag.current = null
    setDragging(false)
    setView(initialView)
  }

  const changeOpen = (next: boolean) => {
    onOpenChange(next)
    if (!next) reset()
  }

  const onWheel = (event: WheelEvent) => zoomBy(event.deltaY < 0 ? WHEEL_STEP : -WHEEL_STEP)
  const onPointerDown = (event: PointerEvent) => {
    if (view.scale === MIN_ZOOM) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { x: event.clientX, y: event.clientY, originX: view.x, originY: view.y }
    setDragging(true)
  }
  const onPointerMove = (event: PointerEvent) => {
    const start = drag.current
    if (!start) return
    setView((current) => ({
      ...current,
      x: start.originX + event.clientX - start.x,
      y: start.originY + event.clientY - start.y,
    }))
  }
  const onPointerUp = () => {
    drag.current = null
    setDragging(false)
  }

  const closeOutside = (event: MouseEvent) => {
    if (event.target === event.currentTarget) changeOpen(false)
  }

  const toolClass = cn(overlayButton, 'rounded-full', isPhone ? 'size-10' : 'size-9')

  return (
    <DialogPrimitive.Root open={open} onOpenChange={changeOpen}>
      <div className="relative inline-flex max-w-full">
        <DialogPrimitive.Trigger
          render={
            <button
              type="button"
              aria-label="Ampliar imagem"
              className="cursor-zoom-in rounded-(--radius-8)"
            />
          }
        >
          <img
            src={src}
            alt="Imagem"
            loading="lazy"
            className="max-h-72 max-w-full rounded-(--radius-8) border border-line-soft bg-muted object-contain"
          />
        </DialogPrimitive.Trigger>
        {download && (
          <a
            href={download.href}
            download={download.name}
            title={download.name}
            aria-label={`Baixar ${download.name}`}
            className="absolute right-2 bottom-2 inline-flex h-8 items-center gap-1.5 rounded-full bg-(--overlay)/80 px-2.5 text-[calc(12.5px*var(--text-scale))] font-medium text-on-overlay shadow-(--shadow) backdrop-blur-sm hover:bg-(--overlay) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:h-11 max-md:px-3"
          >
            <Download strokeWidth={1.7} className="size-[15px]" aria-hidden />
            Baixar
          </a>
        )}
      </div>
      <DialogPrimitive.Portal>
        <PhotoViewerBackdrop />
        <PhotoViewerPopup label="Imagem ampliada" onClose={() => changeOpen(false)}>
          <div className="relative flex min-h-0 flex-1 flex-col" onClick={closeOutside}>
            {isPhone ? (
              <div
                className="flex flex-col gap-2 border-b border-on-overlay/10 px-3 py-2.5"
                onClick={closeOutside}
              >
                <div className="flex items-center justify-between gap-2">
                  <PhotoViewerBackButton onClose={() => changeOpen(false)} isPhone />
                  <PhotoViewerCloseButton onClose={() => changeOpen(false)} isPhone />
                </div>
                <div className="flex items-center justify-end gap-0.5" onClick={closeOutside}>
                  <ToolbarTools
                    isPhone
                    toolClass={toolClass}
                    src={src}
                    view={view}
                    zoomBy={zoomBy}
                    fit={fit}
                  />
                </div>
              </div>
            ) : (
              <div
                className="flex items-center justify-between gap-2 px-4 py-2.5"
                onClick={closeOutside}
              >
                <PhotoViewerBackButton onClose={() => changeOpen(false)} isPhone={false} />
                <div className="flex items-center gap-0.5" onClick={closeOutside}>
                  <ToolbarTools
                    isPhone={false}
                    toolClass={toolClass}
                    src={src}
                    view={view}
                    zoomBy={zoomBy}
                    fit={fit}
                  />
                  <PhotoViewerCloseButton onClose={() => changeOpen(false)} isPhone={false} />
                </div>
              </div>
            )}

            <div
              className={cn(
                'relative flex min-h-0 flex-1 items-center justify-center overflow-hidden',
                isPhone ? 'px-4 pt-3 pb-20' : 'px-20 pt-4 pb-20',
              )}
              onClick={closeOutside}
              onWheel={onWheel}
            >
              <img
                src={src}
                alt="Imagem ampliada"
                draggable={false}
                onDoubleClick={() =>
                  setView((current) =>
                    zoomTo(current, current.scale === MIN_ZOOM ? DOUBLE_CLICK_ZOOM : MIN_ZOOM),
                  )
                }
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
                className={cn(
                  'max-h-full max-w-full object-contain select-none',
                  !dragging && 'transition-transform duration-150',
                  view.scale > MIN_ZOOM ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in',
                )}
              />
            </div>
          </div>
        </PhotoViewerPopup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

function ToolbarTools({
  isPhone,
  toolClass,
  src,
  view,
  zoomBy,
  fit,
}: {
  isPhone: boolean
  toolClass: string
  src: string
  view: View
  zoomBy: (delta: number) => void
  fit: () => void
}) {
  const iconClass = 'size-[17px]'
  return (
    <>
      <span className="mono-num caption mr-1.5 opacity-85" aria-label="Zoom atual">
        {Math.round(view.scale * 100)}%
      </span>
      <button
        type="button"
        aria-label="Diminuir zoom"
        className={toolClass}
        disabled={view.scale <= MIN_ZOOM}
        onClick={() => zoomBy(-BUTTON_STEP)}
      >
        <Minus strokeWidth={1.7} className={iconClass} aria-hidden />
      </button>
      <button
        type="button"
        aria-label="Aumentar zoom"
        className={toolClass}
        disabled={view.scale >= MAX_ZOOM}
        onClick={() => zoomBy(BUTTON_STEP)}
      >
        <Plus strokeWidth={1.7} className={iconClass} aria-hidden />
      </button>
      <button type="button" aria-label="Ajustar à tela" className={toolClass} onClick={fit}>
        <Maximize strokeWidth={1.7} className={iconClass} aria-hidden />
      </button>
      <a
        href={src}
        target="_blank"
        rel="noopener"
        aria-label="Abrir original em nova guia"
        className={cn(toolClass, isPhone && 'size-10')}
      >
        <ExternalLink strokeWidth={1.7} className={iconClass} aria-hidden />
      </a>
    </>
  )
}

function zoomTo(view: View, next: number): View {
  const scale = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next))
  return scale === MIN_ZOOM ? initialView : { ...view, scale }
}
