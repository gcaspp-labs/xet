import { Contact, Copy, MessageSquarePlus, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { ContactSheet, type ContactDraft } from '@/components/ContactSheet'
import { NewConversationSheet } from '@/components/NewConversationSheet'
import { copyPhone } from '@/components/PhoneCopy'
import { Button } from '@/components/ui/button'
import type { ContactCard } from '@/lib/conversation'
import {
  type Contact as ContactRecord,
  useContactByPhone,
  useOrganizationMatch,
} from '@/lib/directory'
import { formatPhone } from '@/lib/format'
import { cn } from '@/lib/utils'

export type ContactCardActions = {
  sectorId: number
  canStart: boolean
}

function PhoneCardActions({
  card,
  phone,
  sectorId,
  canStart,
}: {
  card: ContactCard
  phone: string
  sectorId: number
  canStart: boolean
}) {
  const lookup = useContactByPhone(phone)
  const saved = lookup.data ?? null
  const registered = saved?.registered === true
  const { organization, ready: organizationReady } = useOrganizationMatch(card.organization)
  const [registering, setRegistering] = useState<{ chain: boolean } | null>(null)
  const [starting, setStarting] = useState<ContactRecord | null>(null)
  const label = formatPhone(phone)
  const actionsReady = lookup.isFetched && organizationReady
  const draft: ContactDraft = { name: card.name, phone, organization }

  const startNew = () => {
    if (registered && saved) {
      setStarting(saved)
      return
    }
    setRegistering({ chain: true })
  }

  return (
    <>
      {actionsReady && !registered && (
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Salvar contato ${label}`}
          title="Salvar contato"
          className="-my-1 size-6 text-ink-soft hover:text-foreground"
          onClick={() => setRegistering({ chain: false })}
        >
          <UserPlus strokeWidth={1.7} className="size-[13px]" aria-hidden />
        </Button>
      )}
      {actionsReady && canStart && (
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Novo chamado para ${label}`}
          title="Novo chamado"
          className="-my-1 size-6 text-ink-soft hover:text-foreground"
          onClick={startNew}
        >
          <MessageSquarePlus strokeWidth={1.7} className="size-[13px]" aria-hidden />
        </Button>
      )}
      {registering && (
        <ContactSheet
          contact={saved}
          draft={draft}
          open
          onOpenChange={(open) => {
            if (!open) {
              setRegistering(null)
            }
          }}
          onSaved={(contact) => {
            const chain = registering.chain
            setRegistering(null)
            if (chain) {
              setStarting(contact)
            }
          }}
        />
      )}
      {starting && (
        <NewConversationSheet
          sectorId={sectorId}
          initialContact={starting}
          open
          onOpenChange={(open) => {
            if (!open) {
              setStarting(null)
            }
          }}
        />
      )}
    </>
  )
}

export function ContactCardItem({
  card,
  outbound,
  actions,
}: {
  card: ContactCard
  outbound: boolean
  actions?: ContactCardActions
}) {
  const phones = card.phones.map((entry) => entry.phone)
  const label =
    phones.length > 0
      ? `Contato: ${card.name}, ${phones.map(formatPhone).join(', ')}`
      : `Contato: ${card.name}`
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'flex w-72 max-w-full items-start gap-2.5 rounded-(--radius-8) border px-2.5 py-2',
        outbound ? 'border-line-soft bg-card text-foreground' : 'border-line-soft bg-muted',
      )}
    >
      <span
        aria-hidden
        className={cn(
          'flex size-8 shrink-0 items-center justify-center rounded-full',
          outbound
            ? 'bg-accent-soft text-accent-strong'
            : 'border border-line-soft bg-card text-accent-strong',
        )}
      >
        <Contact strokeWidth={1.7} className="size-[17px]" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="body-strong break-words">{card.name}</p>
        {card.organization && (
          <p className="caption break-words text-ink-soft">{card.organization}</p>
        )}
        <div className="flex flex-col">
          {card.phones.map((entry) => (
            <div key={entry.phone} className="flex flex-col gap-0.5 py-0.5">
              <span className={cn('mono-num', outbound ? 'text-ink-soft' : 'text-ink')}>
                {formatPhone(entry.phone)}
              </span>
              {!outbound && (
                <span className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Copiar telefone ${formatPhone(entry.phone)}`}
                    title="Copiar telefone"
                    className="-my-1 size-6 text-ink-soft hover:text-foreground"
                    onClick={() => void copyPhone(entry.phone)}
                  >
                    <Copy strokeWidth={1.7} className="size-[13px]" aria-hidden />
                  </Button>
                  {actions && (
                    <PhoneCardActions
                      card={card}
                      phone={entry.phone}
                      sectorId={actions.sectorId}
                      canStart={actions.canStart}
                    />
                  )}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function ContactCards({
  cards,
  outbound,
  actions,
}: {
  cards: ContactCard[]
  outbound: boolean
  actions?: ContactCardActions
}) {
  return (
    <div className="flex flex-col gap-1.5">
      {cards.map((card, index) => (
        <ContactCardItem
          key={`${card.name}-${index}`}
          card={card}
          outbound={outbound}
          actions={actions}
        />
      ))}
    </div>
  )
}
