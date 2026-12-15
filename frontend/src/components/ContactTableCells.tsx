import { ContactAvatar } from '@/components/ContactAvatar'
import { Badge } from '@/components/ui/badge'
import type { Contact } from '@/lib/directory'
import { formatCnpj, formatPhone } from '@/lib/format'

export function ContactText({ contact }: { contact: Contact }) {
  return (
    <div className="min-w-0">
      <p className="body-strong break-words">{contact.name}</p>
      <p className="mono-num caption text-ink-faint">
        {contact.phone ? formatPhone(contact.phone) : 'Sem telefone'}
      </p>
    </div>
  )
}

export function ContactIdentity({ contact }: { contact: Contact }) {
  return (
    <div className="flex min-w-0 items-start gap-2.5">
      <ContactAvatar contact={contact} />
      <ContactText contact={contact} />
    </div>
  )
}

export function ContactOrganization({ organization }: { organization: Contact['organization'] }) {
  if (!organization) {
    return <span className="text-ink-faint">Sem órgão</span>
  }
  return (
    <>
      <p className="break-words">{organization.name}</p>
      <p className="caption break-words text-ink-faint">
        {organization.municipality.name}
        {organization.cnpj && (
          <>
            {' · '}
            <span className="mono-num whitespace-nowrap">{formatCnpj(organization.cnpj)}</span>
          </>
        )}
      </p>
    </>
  )
}

export function ContactSectors({ contact }: { contact: Contact }) {
  if (contact.sectors.length === 0) {
    return <span className="text-ink-faint">Sem setor</span>
  }
  return (
    <ul className="flex flex-col gap-1">
      {contact.sectors.map((sector) => {
        const module = contact.modules.find((item) => item.sectorId === sector.id)
        return (
          <li key={sector.id} className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="break-words">{sector.name}</span>
            {module && (
              <Badge variant="tag" className="max-w-full truncate">
                {module.name}
              </Badge>
            )}
          </li>
        )
      })}
    </ul>
  )
}
