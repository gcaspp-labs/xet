import { UserRound } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/utils'

export type AvatarContact = {
  id: number
  name: string
  photoVersion: string | null
}

function isPhoneName(name: string) {
  return !/\p{L}/u.test(name)
}

function contactInitials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean)
  return ((words[0]?.[0] ?? '') + (words[1]?.[0] ?? '')).toUpperCase()
}

export function ContactAvatar({
  contact,
  size = 32,
  className,
}: {
  contact: AvatarContact
  size?: number
  className?: string
}) {
  const [failedVersion, setFailedVersion] = useState<string | null>(null)
  const photo =
    contact.photoVersion !== null && contact.photoVersion !== failedVersion
      ? contact.photoVersion
      : null
  const phoneName = isPhoneName(contact.name)
  const kind = photo !== null ? 'photo' : phoneName ? 'icon' : 'initials'
  const px = `${size}px`

  return (
    <span
      data-testid="contact-avatar"
      data-kind={kind}
      className={cn('flex shrink-0 items-center justify-center', className)}
      style={{ width: px, height: px }}
    >
      {photo !== null ? (
        <img
          src={`/api/contacts/${contact.id}/photo/thumbnail?v=${encodeURIComponent(photo)}`}
          alt={contact.name}
          loading="lazy"
          width={size}
          height={size}
          onError={() => setFailedVersion(photo)}
          className="size-full rounded-full border border-line-soft object-cover"
        />
      ) : phoneName ? (
        <span
          aria-hidden
          className="flex size-full items-center justify-center rounded-full border border-line-soft bg-muted text-ink-soft"
        >
          <UserRound strokeWidth={1.7} style={{ width: size * 0.55, height: size * 0.55 }} />
        </span>
      ) : (
        <span
          aria-hidden
          className="flex size-full items-center justify-center rounded-full border border-line-soft bg-accent-soft font-semibold text-accent-strong select-none"
          style={{ fontSize: `calc(${size * 0.36}px * var(--text-scale))` }}
        >
          {contactInitials(contact.name)}
        </span>
      )}
    </span>
  )
}
