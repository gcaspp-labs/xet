import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import { ContactCardItem } from '@/components/ContactCards'
import { ContactSearch } from '@/components/ContactSearch'
import { FormDialog } from '@/components/FormDialog'
import { type Contact } from '@/lib/directory'
import { type ContactCard, newRequestId, useSendContact } from '@/lib/conversation'
import { organizationLabel } from '@/lib/format'

function cardOf(contact: Contact): ContactCard {
  return {
    name: contact.name,
    organization: contact.organization
      ? organizationLabel(contact.organization.name, contact.organization.municipality.name)
      : null,
    phones: [{ phone: contact.phone ?? '', whatsAppId: null }],
  }
}

function ContactPreview({ contact }: { contact: Contact }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <p className="label text-ink-soft">Como o cliente recebe</p>
        <ContactCardItem card={cardOf(contact)} outbound />
      </div>
      <p className="caption text-ink-soft">
        Sem legenda, como o áudio. O cliente toca para conversar ou salvar.
      </p>
    </div>
  )
}

export function SendContactDialog({
  ticketId,
  quotedMessageId,
  onSent,
  onClose,
}: {
  ticketId: number
  quotedMessageId?: number
  onSent?: () => void
  onClose: () => void
}) {
  const send = useSendContact(ticketId)
  const [step, setStep] = useState<'search' | 'preview'>('search')
  const [contact, setContact] = useState<Contact | null>(null)
  const requestId = useRef<string | null>(null)
  const chosenRow = useRef<HTMLElement>(null)
  const root = useRef<HTMLDivElement>(null)
  const bodyScroll = useRef(0)
  const returning = useRef(false)

  const dialogBody = () => root.current?.closest<HTMLDivElement>('[data-slot="dialog-body"]')

  const focusPreview = useCallback((element: HTMLDivElement | null) => {
    element?.focus()
  }, [])

  useEffect(() => {
    if (step !== 'search' || !returning.current) {
      return
    }
    returning.current = false
    const body = dialogBody()
    if (body) {
      body.scrollTop = bodyScroll.current
    }
    chosenRow.current?.focus({ preventScroll: true })
  }, [step])

  const choose = (chosen: Contact) => {
    requestId.current = null
    bodyScroll.current = dialogBody()?.scrollTop ?? 0
    setContact(chosen)
    setStep('preview')
  }

  const back = () => {
    returning.current = true
    setStep('search')
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (step !== 'preview' || !contact || send.isPending) {
      return
    }
    requestId.current ??= newRequestId()
    send.mutate(
      { requestId: requestId.current, contactId: contact.id, quotedMessageId },
      {
        onSuccess: () => {
          requestId.current = null
          onSent?.()
          onClose()
        },
      },
    )
  }

  return (
    <FormDialog
      open
      className="w-[min(880px,92vw)]"
      onOpenChange={(next) => {
        if (!next && !send.isPending) onClose()
      }}
      title="Enviar contato"
      description={
        step === 'search'
          ? 'Busque no cadastro de Órgãos e contatos. O cartão sai pelo número do setor.'
          : 'Confira o cartão antes de enviar.'
      }
      submitLabel={step === 'preview' ? 'Enviar' : undefined}
      pending={send.isPending}
      error={send.error?.message}
      onSubmit={submit}
      back={step === 'preview' ? { label: 'Voltar', onClick: back } : undefined}
    >
      <div ref={root} hidden={step === 'preview'}>
        <ContactSearch
          variant="send-contact"
          onChoose={choose}
          selectedId={contact?.id}
          selectedRow={chosenRow}
        />
      </div>
      {step === 'preview' && contact && (
        <div
          ref={focusPreview}
          tabIndex={-1}
          data-slot="contact-preview"
          className="flex flex-col gap-3"
        >
          <ContactPreview contact={contact} />
        </div>
      )}
    </FormDialog>
  )
}
