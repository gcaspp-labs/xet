import { Copy, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { ContactAvatar } from '@/components/ContactAvatar'
import { ContactSheet, type ContactDraft } from '@/components/ContactSheet'
import { NewConversationSheet } from '@/components/NewConversationSheet'
import { copyPhone } from '@/components/PhoneCopy'
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/components/ui/popover'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { ContactCard } from '@/lib/conversation'
import {
  type Contact as ContactRecord,
  useContactsByPhone,
  useOrganizationMatch,
} from '@/lib/directory'
import { formatPhone } from '@/lib/format'
import { useBeforeNewConversation } from '@/lib/tickets'
import { cn } from '@/lib/utils'

export type ContactCardActions = {
  sectorId: number
  userId: number
  canStart: boolean
}

type PhoneItem = { phone: string; saved: boolean }
type OpenMode = 'copy' | 'conversar' | 'salvar'

const modeConfig: Record<OpenMode, { title: string; itemLabel: (label: string) => string }> = {
  copy: { title: 'Copiar número', itemLabel: (label) => `Copiar ${label}` },
  conversar: { title: 'Conversar', itemLabel: (label) => `Conversar com ${label}` },
  salvar: { title: 'Salvar contato', itemLabel: (label) => `Salvar contato ${label}` },
}

const copyIconBase =
  'inline-flex shrink-0 items-center justify-center rounded-(--radius-6) text-ink-soft transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus'

function NumberList({
  mode,
  phones,
  onPick,
  checkingPhone,
}: {
  mode: OpenMode
  phones: PhoneItem[]
  onPick: (phone: string) => void
  checkingPhone?: string | null
}) {
  const { title, itemLabel } = modeConfig[mode]
  const checking = mode === 'conversar' && checkingPhone != null
  return (
    <PopoverContent
      align="start"
      side="bottom"
      sideOffset={6}
      className="w-72 max-w-(--available-width) gap-0 overflow-hidden p-0"
    >
      <div className="border-b border-line-soft px-3 py-2">
        <PopoverTitle className="label text-ink-soft">{title}</PopoverTitle>
      </div>
      <ul aria-label={title} className="flex flex-col">
        {phones.map((item) => {
          const label = formatPhone(item.phone)
          if (mode === 'copy') {
            return (
              <li key={item.phone} className="border-b border-line-soft last:border-b-0">
                <div className="flex items-center justify-between gap-2 py-1 pr-1.5 pl-3">
                  <span className="mono-num">{label}</span>
                  <button
                    type="button"
                    aria-label={itemLabel(label)}
                    title="Copiar número"
                    className={cn(copyIconBase, 'size-8')}
                    onClick={() => onPick(item.phone)}
                  >
                    <Copy strokeWidth={1.7} className="size-[15px]" aria-hidden />
                  </button>
                </div>
              </li>
            )
          }
          const disabled = mode === 'salvar' && item.saved
          return (
            <li key={item.phone} className="border-b border-line-soft last:border-b-0">
              {disabled ? (
                <div className="flex items-center justify-between gap-2 px-3 py-2">
                  <span className="mono-num text-ink-faint">{label}</span>
                  <span className="caption text-ink-faint">Salvo</span>
                </div>
              ) : (
                <button
                  type="button"
                  aria-label={itemLabel(label)}
                  aria-busy={(checking && checkingPhone === item.phone) || undefined}
                  disabled={checking}
                  className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus disabled:pointer-events-none disabled:opacity-60"
                  onClick={() => onPick(item.phone)}
                >
                  <span className="mono-num">{label}</span>
                  {checking && checkingPhone === item.phone ? (
                    <Loader2
                      strokeWidth={1.7}
                      className="size-[15px] shrink-0 animate-spin"
                      aria-hidden
                    />
                  ) : (
                    item.saved && <span className="caption text-ink-soft">Salvo</span>
                  )}
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </PopoverContent>
  )
}

const footerButtonClass =
  'flex h-10 min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap px-2 body-strong text-primary transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus disabled:pointer-events-none disabled:opacity-60'

const copyIconClass = cn(copyIconBase, '-my-0.5 size-6')

export function ContactCardItem({
  card,
  actions,
}: {
  card: ContactCard
  actions?: ContactCardActions
}) {
  const lookups = useContactsByPhone(card.phones.map((entry) => entry.phone))
  const { organization, ready: organizationReady } = useOrganizationMatch(card.organization)
  const beforeNewConversation = useBeforeNewConversation()
  const [open, setOpen] = useState<OpenMode | null>(null)
  const [registering, setRegistering] = useState<{ phone: string; chain: boolean } | null>(null)
  const [starting, setStarting] = useState<ContactRecord | null>(null)
  const [checkingPhone, setCheckingPhone] = useState<string | null>(null)

  const phones: PhoneItem[] = card.phones.map((entry, index) => ({
    phone: entry.phone,
    saved: lookups[index]?.saved ?? false,
  }))
  const savedLookup = lookups.find((lookup) => lookup.saved)
  const displayName = savedLookup?.contact?.name ?? card.name
  const multiple = phones.length > 1
  const allSaved = phones.length > 0 && phones.every((item) => item.saved)
  const actionsReady = lookups.every((lookup) => lookup.ready) && organizationReady
  const interactive = actions !== undefined
  const canConversar = phones.length > 0 && (interactive ? actions.canStart : true)
  const canSalvar = phones.length > 0 && !allSaved
  const hasFooter = actionsReady && (canConversar || canSalvar)

  const lookupOf = (phone: string) => {
    const index = phones.findIndex((item) => item.phone === phone)
    return index >= 0 ? lookups[index] : undefined
  }

  const copyOne = (phone: string) => {
    void copyPhone(phone)
    setOpen(null)
  }

  const checkBeforeStart = async (contact: ContactRecord, phone: string) => {
    if (!actions) {
      return
    }
    setCheckingPhone(phone)
    try {
      const proceed = await beforeNewConversation(actions.sectorId, contact.id, actions.userId)
      if (proceed) {
        setStarting(contact)
      }
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setCheckingPhone(null)
    }
  }

  const startNew = async (phone: string) => {
    const lookup = lookupOf(phone)
    if (!lookup?.saved || !lookup.contact) {
      setOpen(null)
      setRegistering({ phone, chain: true })
      return
    }
    await checkBeforeStart(lookup.contact, phone)
    setOpen(null)
  }

  const savePhone = (phone: string) => {
    setOpen(null)
    setRegistering({ phone, chain: false })
  }

  const pickers: Record<OpenMode, (phone: string) => void> = {
    copy: copyOne,
    conversar: (phone) => {
      void startNew(phone)
    },
    salvar: savePhone,
  }

  const copyControl =
    phones.length > 0 ? (
      multiple ? (
        <Popover open={open === 'copy'} onOpenChange={(next) => setOpen(next ? 'copy' : null)}>
          <PopoverTrigger
            render={
              <button
                type="button"
                aria-label="Copiar número"
                title="Copiar número"
                className={copyIconClass}
              />
            }
          >
            <Copy strokeWidth={1.7} className="size-[14px]" aria-hidden />
          </PopoverTrigger>
          <NumberList mode="copy" phones={phones} onPick={pickers.copy} />
        </Popover>
      ) : (
        <button
          type="button"
          aria-label="Copiar número"
          title="Copiar número"
          className={copyIconClass}
          onClick={() => pickers.copy(phones[0].phone)}
        >
          <Copy strokeWidth={1.7} className="size-[14px]" aria-hidden />
        </button>
      )
    ) : null

  const footerSlot = (mode: 'conversar' | 'salvar', text: string) => {
    if (!interactive) {
      return (
        <span className={cn(footerButtonClass, 'pointer-events-none hover:bg-transparent')}>
          {text}
        </span>
      )
    }
    const loading = mode === 'conversar' && checkingPhone !== null
    if (!multiple) {
      const checking = loading && checkingPhone === phones[0].phone
      return (
        <button
          type="button"
          aria-busy={checking || undefined}
          disabled={loading}
          className={footerButtonClass}
          onClick={() => {
            pickers[mode](phones[0].phone)
          }}
        >
          {checking && (
            <Loader2 strokeWidth={1.7} className="size-[15px] shrink-0 animate-spin" aria-hidden />
          )}
          {text}
        </button>
      )
    }
    return (
      <Popover open={open === mode} onOpenChange={(next) => setOpen(next ? mode : null)}>
        <PopoverTrigger
          render={<button type="button" className={footerButtonClass} disabled={loading} />}
        >
          {text}
        </PopoverTrigger>
        <NumberList
          mode={mode}
          phones={phones}
          onPick={pickers[mode]}
          checkingPhone={checkingPhone}
        />
      </Popover>
    )
  }

  const registeringLookup = registering ? lookupOf(registering.phone) : undefined
  const draft: ContactDraft | undefined = registering
    ? { name: card.name, phone: registering.phone, organization }
    : undefined

  return (
    <>
      <div
        role="group"
        aria-label={`Contato: ${displayName}`}
        data-testid="contact-card"
        data-contact={card.name}
        data-contact-name={displayName}
        className="flex w-72 max-w-full flex-col overflow-hidden rounded-(--radius-12) border border-line bg-card text-foreground"
      >
        <div className="flex items-center gap-3 p-3">
          <ContactAvatar
            contact={{
              id: savedLookup?.contact?.id ?? 0,
              name: displayName,
              photoVersion: savedLookup?.contact?.photoVersion ?? null,
            }}
            size={48}
          />
          <div className="flex min-w-0 flex-1 items-start gap-1">
            <p className="body-strong min-w-0 break-words">{displayName}</p>
            {copyControl && (
              <Tooltip>
                <TooltipTrigger delay={0} render={<span className="inline-flex shrink-0" />}>
                  {copyControl}
                </TooltipTrigger>
                <TooltipContent side="top" sideOffset={4}>
                  Copiar número
                </TooltipContent>
              </Tooltip>
            )}
          </div>
        </div>
        {hasFooter && (
          <div className="flex items-stretch border-t border-line-soft">
            {canConversar && footerSlot('conversar', 'Conversar')}
            {canConversar && canSalvar && <span aria-hidden className="w-px bg-line-soft" />}
            {canSalvar && footerSlot('salvar', 'Salvar contato')}
          </div>
        )}
      </div>
      {registering && actions && draft && (
        <ContactSheet
          contact={registeringLookup?.contact ?? null}
          draft={draft}
          open
          onOpenChange={(next) => {
            if (!next) {
              setRegistering(null)
            }
          }}
          onSaved={(contact) => {
            const chain = registering.chain
            const phone = registering.phone
            setRegistering(null)
            if (chain) {
              void checkBeforeStart(contact, phone)
            }
          }}
        />
      )}
      {starting && actions && (
        <NewConversationSheet
          sectorId={actions.sectorId}
          initialContact={starting}
          open
          onOpenChange={(next) => {
            if (!next) {
              setStarting(null)
            }
          }}
        />
      )}
    </>
  )
}

export function ContactCards({
  cards,
  actions,
}: {
  cards: ContactCard[]
  actions?: ContactCardActions
}) {
  return (
    <div className="flex flex-col gap-1.5">
      {cards.map((card, index) => (
        <ContactCardItem key={`${card.name}-${index}`} card={card} actions={actions} />
      ))}
    </div>
  )
}
