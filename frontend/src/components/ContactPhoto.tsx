import { Dialog as DialogPrimitive } from '@base-ui/react/dialog'
import { X, ZoomIn } from 'lucide-react'
import { useState } from 'react'

import { type AvatarContact, ContactAvatar } from '@/components/ContactAvatar'
import { Button } from '@/components/ui/button'
import { formatPhone } from '@/lib/format'

// A foto do contato no cabeçalho do chamado, na ficha do atendimento e na ficha do contato (spec
// #482, #490, #491): a mesma foto das listas, no tamanho do cabeçalho, com o selo de lupa. Só com
// foto o clique abre a foto inteira, na janela desenhada como o visualizador das imagens da
// conversa, sem zoom.
//
// Sem foto, as iniciais ou o ícone continuam decorativos: não há o que ampliar e nada abre.
export function ContactPhotoButton({
  contact,
  size = 40,
}: {
  contact: AvatarContact & { phone?: string | null }
  size?: number
}) {
  const [open, setOpen] = useState(false)
  const photo = contact.photoVersion
  if (photo === null) {
    return <ContactAvatar contact={contact} size={size} />
  }

  const src = `/api/contacts/${contact.id}/photo?v=${encodeURIComponent(photo)}`
  const label = `Foto de ${contact.name}`
  const seal = size >= 56 ? 24 : 20

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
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
        <DialogPrimitive.Backdrop
          // Numa janela aberta por cima de outra (a ficha do contato), o Base UI dispensaria o véu;
          // aqui ele precisa escurecer a janela de trás também.
          forceRender
          className="fixed inset-0 z-50 bg-(--overlay)"
        />
        <DialogPrimitive.Popup
          aria-label={label}
          className="fixed inset-0 z-50 flex flex-col outline-none"
          // Fecha só a foto grande, mesmo aberta por cima de uma janela bloqueada (a ficha do
          // contato): sem isso, o Esc da janela de baixo impediria este de fechar.
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault()
              setOpen(false)
            }
          }}
        >
          <div className="flex items-center justify-end p-3">
            <DialogPrimitive.Close
              render={
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Fechar"
                  className="border-line bg-card text-ink shadow-(--shadow) hover:bg-muted"
                />
              }
            >
              <X strokeWidth={1.7} />
            </DialogPrimitive.Close>
          </div>
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 overflow-hidden px-6 pb-10">
            <img
              src={src}
              alt={label}
              className="max-h-[68vh] max-w-full rounded-(--radius-12) object-contain"
            />
            <div className="text-center text-on-overlay">
              <p className="body-strong">{contact.name}</p>
              {contact.phone && (
                <p className="mono-num caption opacity-80">{formatPhone(contact.phone)}</p>
              )}
            </div>
          </div>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
