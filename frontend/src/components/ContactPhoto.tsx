import { Dialog as DialogPrimitive } from '@base-ui/react/dialog'
import { ZoomIn } from 'lucide-react'
import { type MouseEvent, useState } from 'react'

import { type AvatarContact, ContactAvatar } from '@/components/ContactAvatar'
import {
  PhotoViewerBackdrop,
  PhotoViewerBackButton,
  PhotoViewerCloseButton,
  PhotoViewerPopup,
} from '@/components/PhotoViewerChrome'
import { useIsMobile } from '@/hooks/use-mobile'
import { formatPhone } from '@/lib/format'
import { usePhotoViewerHistory } from '@/lib/use-photo-viewer-history'
import { cn } from '@/lib/utils'

export function ContactPhotoButton({
  contact,
  size = 40,
}: {
  contact: AvatarContact & { phone?: string | null }
  size?: number
}) {
  const isPhone = useIsMobile()
  const [open, setOpen] = useState(false)
  const onOpenChange = usePhotoViewerHistory(open, setOpen)
  const photo = contact.photoVersion
  if (photo === null) {
    return <ContactAvatar contact={contact} size={size} />
  }

  const src = `/api/contacts/${contact.id}/photo?v=${encodeURIComponent(photo)}`
  const label = `Foto de ${contact.name}`
  const seal = size >= 56 ? 24 : 20

  const closeOutside = (event: MouseEvent) => {
    if (event.target === event.currentTarget) onOpenChange(false)
  }

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Trigger
        render={
          <button
            type="button"
            aria-label={`Ver foto de ${contact.name}`}
            title="Ver foto"
            className="relative shrink-0 cursor-zoom-in rounded-full outline-2 outline-offset-2 outline-transparent hover:outline-focus focus-visible:outline-focus"
          />
        }
      >
        <ContactAvatar contact={contact} size={size} />
        <span
          aria-hidden
          className="absolute -right-1 -bottom-1 flex items-center justify-center rounded-full border border-line bg-card text-ink shadow-(--shadow)"
          style={{ width: seal, height: seal }}
        >
          <ZoomIn strokeWidth={1.7} style={{ width: seal * 0.62, height: seal * 0.62 }} />
        </span>
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <PhotoViewerBackdrop />
        <PhotoViewerPopup label={label} onClose={() => onOpenChange(false)}>
          <div className="flex min-h-0 flex-1 flex-col" onClick={closeOutside}>
            <div className="flex items-center justify-between gap-2 p-3" onClick={closeOutside}>
              <PhotoViewerBackButton onClose={() => onOpenChange(false)} isPhone={isPhone} />
              <PhotoViewerCloseButton onClose={() => onOpenChange(false)} isPhone={isPhone} />
            </div>
            <div
              className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 overflow-hidden px-6 pb-10"
              onClick={closeOutside}
            >
              <img
                src={src}
                alt={label}
                className={cn(
                  'aspect-square max-w-full rounded-(--radius-12) object-cover',
                  isPhone ? 'h-[52vh]' : 'h-[62vh] max-h-[520px]',
                )}
              />
              <div className="text-center text-on-overlay">
                <p className="body-strong">{contact.name}</p>
                {contact.phone && (
                  <p className="mono-num caption opacity-80">{formatPhone(contact.phone)}</p>
                )}
              </div>
            </div>
          </div>
        </PhotoViewerPopup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
