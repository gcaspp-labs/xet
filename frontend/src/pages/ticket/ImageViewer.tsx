import { Dialog as DialogPrimitive } from '@base-ui/react/dialog'
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Maximize,
  Minus,
  Plus,
} from 'lucide-react'
import {
  type PointerEvent,
  type ReactNode,
  type WheelEvent,
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
} from 'react'

import {
  overlayButton,
  PhotoViewerBackdrop,
  PhotoViewerBackButton,
  PhotoViewerCloseButton,
  PhotoViewerPopup,
} from '@/components/PhotoViewerChrome'
import { useIsMobile } from '@/hooks/use-mobile'
import { usePhotoViewerHistory } from '@/hooks/use-photo-viewer-history'
import { cn } from '@/lib/utils'

const MIN_ZOOM = 1
const MAX_ZOOM = 5
const BUTTON_STEP = 0.5
const WHEEL_STEP = 0.25
const DOUBLE_CLICK_ZOOM = 2

type View = { scale: number; x: number; y: number }

const initialView: View = { scale: MIN_ZOOM, x: 0, y: 0 }

export type ImageDownload = { href: string; name: string }

export type GalleryPhoto = { key: string; src: string; download?: ImageDownload }

type Gallery = {
  openPhoto: (key: string, trigger?: HTMLElement | null) => void
}

const PhotoGalleryContext = createContext<Gallery | null>(null)

export function usePhotoGallery() {
  return useContext(PhotoGalleryContext)
}

export function PhotoGalleryProvider({
  photos,
  children,
}: {
  photos: GalleryPhoto[]
  children: ReactNode
}) {
  const isPhone = useIsMobile()
  const [openKey, setOpenKey] = useState<string | null>(null)
  const opener = useRef<HTMLElement | null>(null)
  const index = openKey === null ? -1 : photos.findIndex((photo) => photo.key === openKey)
  const photo = index >= 0 ? photos[index] : undefined
  const open = photo !== undefined

  const [zoom, setZoom] = useState<{ key: string | null; view: View }>({
    key: null,
    view: initialView,
  })
  const view = zoom.key === openKey ? zoom.view : initialView
  const setView = (next: View | ((current: View) => View)) =>
    setZoom((previous) => {
      const current = previous.key === openKey ? previous.view : initialView
      const value = typeof next === 'function' ? next(current) : next
      return { key: openKey, view: value }
    })
  const [dragging, setDragging] = useState(false)
  const drag = useRef<{ x: number; y: number; originX: number; originY: number } | null>(null)

  const reset = () => {
    drag.current = null
    setDragging(false)
    setZoom({ key: null, view: initialView })
  }

  const restoreFocus = () => {
    const trigger = opener.current
    opener.current = null
    if (!trigger) return
    window.requestAnimationFrame(() => trigger.focus({ preventScroll: true }))
  }

  const handleOpen = useCallback((next: boolean) => {
    if (next) return
    setOpenKey(null)
    reset()
    restoreFocus()
  }, [])

  const changeOpen = usePhotoViewerHistory(open, handleOpen)

  const openPhoto = useCallback(
    (key: string, trigger?: HTMLElement | null) => {
      opener.current = trigger ?? (document.activeElement as HTMLElement | null)
      setOpenKey(key)
      reset()
      changeOpen(true)
    },
    [changeOpen],
  )

  const close = () => changeOpen(false)

  const goTo = (nextIndex: number) => {
    const next = photos[nextIndex]
    if (!next) return
    drag.current = null
    setDragging(false)
    setZoom({ key: null, view: initialView })
    setOpenKey(next.key)
  }

  const hasPrev = index > 0
  const hasNext = index >= 0 && index < photos.length - 1

  const zoomBy = (delta: number) => setView((current) => zoomTo(current, current.scale + delta))
  const fit = () => setView(initialView)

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

  const toolClass = cn(overlayButton, 'rounded-full', isPhone ? 'size-10' : 'size-9')
  const counter = index >= 0 ? `${index + 1} de ${photos.length}` : ''

  return (
    <PhotoGalleryContext.Provider value={{ openPhoto }}>
      <DialogPrimitive.Root
        open={open}
        onOpenChange={(next) => {
          if (!next) close()
        }}
      >
        {children}
        {photo && (
          <DialogPrimitive.Portal>
            <PhotoViewerBackdrop />
            <PhotoViewerPopup
              label="Imagem ampliada"
              onClose={close}
              onKeyDown={(event) => {
                if (event.key === 'ArrowLeft' && hasPrev) {
                  event.preventDefault()
                  goTo(index - 1)
                }
                if (event.key === 'ArrowRight' && hasNext) {
                  event.preventDefault()
                  goTo(index + 1)
                }
              }}
            >
              <div className="relative flex min-h-0 flex-1 flex-col" data-close-outside>
                {isPhone ? (
                  <div
                    className="flex flex-col gap-2 border-b border-on-overlay/10 px-3 py-2.5"
                    data-close-outside
                  >
                    <div className="flex items-center justify-between gap-2" data-close-outside>
                      <PhotoViewerBackButton onClose={close} isPhone />
                      <PhotoViewerCloseButton onClose={close} isPhone />
                    </div>
                    <div className="flex items-center justify-between gap-2" data-close-outside>
                      <span
                        aria-live="polite"
                        aria-label={`Foto ${counter}`}
                        className="mono-num caption rounded-full bg-on-overlay/10 px-2.5 py-1"
                      >
                        {counter}
                      </span>
                      <div className="flex items-center gap-0.5" data-close-outside>
                        <ToolbarTools
                          toolClass={toolClass}
                          src={photo.src}
                          view={view}
                          zoomBy={zoomBy}
                          fit={fit}
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 py-2.5"
                    data-close-outside
                  >
                    <div className="justify-self-start" data-close-outside>
                      <PhotoViewerBackButton onClose={close} isPhone={false} />
                    </div>
                    <span
                      aria-live="polite"
                      aria-label={`Foto ${counter}`}
                      className="mono-num caption justify-self-center rounded-full bg-on-overlay/10 px-2.5 py-1"
                    >
                      {counter}
                    </span>
                    <div className="flex items-center gap-0.5 justify-self-end" data-close-outside>
                      <ToolbarTools
                        toolClass={toolClass}
                        src={photo.src}
                        view={view}
                        zoomBy={zoomBy}
                        fit={fit}
                      />
                      <PhotoViewerCloseButton onClose={close} isPhone={false} />
                    </div>
                  </div>
                )}

                <div
                  className={cn(
                    'relative flex min-h-0 flex-1 items-center justify-center overflow-hidden',
                    isPhone ? 'px-4 pt-3 pb-20' : 'px-20 pt-4 pb-20',
                  )}
                  data-close-outside
                  onWheel={onWheel}
                >
                  <button
                    type="button"
                    aria-label="Foto anterior"
                    disabled={!hasPrev}
                    onClick={() => goTo(index - 1)}
                    className={cn(
                      overlayButton,
                      'absolute top-1/2 left-3 z-10 size-11 -translate-y-1/2 rounded-full border border-on-overlay/25 bg-(--overlay)/60 backdrop-blur-sm hover:bg-on-overlay/20',
                      isPhone && 'left-1.5',
                    )}
                  >
                    <ChevronLeft strokeWidth={1.7} className="size-[22px]" aria-hidden />
                  </button>
                  <button
                    type="button"
                    aria-label="Próxima foto"
                    disabled={!hasNext}
                    onClick={() => goTo(index + 1)}
                    className={cn(
                      overlayButton,
                      'absolute top-1/2 right-3 z-10 size-11 -translate-y-1/2 rounded-full border border-on-overlay/25 bg-(--overlay)/60 backdrop-blur-sm hover:bg-on-overlay/20',
                      isPhone && 'right-1.5',
                    )}
                  >
                    <ChevronRight strokeWidth={1.7} className="size-[22px]" aria-hidden />
                  </button>

                  <img
                    src={photo.src}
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
                    style={{
                      transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
                    }}
                    className={cn(
                      'max-h-full max-w-full object-contain select-none',
                      !dragging && 'transition-transform duration-150',
                      view.scale > MIN_ZOOM
                        ? 'cursor-grab active:cursor-grabbing'
                        : 'cursor-zoom-in',
                    )}
                  />

                  {photo.download && (
                    <a
                      href={photo.download.href}
                      download={photo.download.name}
                      title={photo.download.name}
                      aria-label={`Baixar ${photo.download.name}`}
                      className={cn(
                        'absolute left-1/2 z-10 inline-flex -translate-x-1/2 items-center gap-2 rounded-full border border-line bg-card px-4 font-medium text-foreground shadow-(--shadow) transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-overlay',
                        isPhone
                          ? 'bottom-5 h-11 text-[calc(13px*var(--text-scale))]'
                          : 'bottom-4 h-10 text-[calc(13px*var(--text-scale))]',
                      )}
                    >
                      <Download
                        strokeWidth={1.7}
                        className={cn(isPhone ? 'size-[17px]' : 'size-[15px]')}
                        aria-hidden
                      />
                      Baixar
                    </a>
                  )}
                </div>
              </div>
            </PhotoViewerPopup>
          </DialogPrimitive.Portal>
        )}
      </DialogPrimitive.Root>
    </PhotoGalleryContext.Provider>
  )
}

export function ImageViewer({
  photoKey,
  src,
  download,
}: {
  photoKey: string
  src: string
  download?: ImageDownload
}) {
  const gallery = usePhotoGallery()
  return (
    <div className="relative inline-flex max-w-full">
      <button
        type="button"
        aria-label="Ampliar imagem"
        className="cursor-zoom-in rounded-(--radius-8)"
        onClick={(event) => gallery?.openPhoto(photoKey, event.currentTarget)}
      >
        <img
          src={src}
          alt="Imagem"
          loading="lazy"
          className="max-h-72 max-w-full rounded-(--radius-8) border border-line-soft bg-muted object-contain"
        />
      </button>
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
  )
}

function ToolbarTools({
  toolClass,
  src,
  view,
  zoomBy,
  fit,
}: {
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
        className={toolClass}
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
