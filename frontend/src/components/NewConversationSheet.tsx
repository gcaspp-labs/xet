import { TriangleAlert } from 'lucide-react'
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { ContactSearch, ContactSummary } from '@/components/ContactSearch'
import { ContactSheet } from '@/components/ContactSheet'
import { FormDialog } from '@/components/FormDialog'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useSectors } from '@/lib/admin'
import { useCurrentUser } from '@/lib/auth'
import { newRequestId } from '@/lib/conversation'
import { type Contact } from '@/lib/directory'
import {
  openTicketNotice,
  openTicketOf,
  openTicketState,
  openTicketWithNotice,
  useStartConversation,
} from '@/lib/tickets'

const noPhoneNotice =
  'Este contato não tem telefone. Cadastre o telefone no contato para iniciar o chamado.'
const defaultTicketPath = (ticketId: number) => `/chamados/${ticketId}`

export function NewConversationSheet({
  sectorId: fixedSectorId,
  initialContact,
  open,
  onOpenChange,
  ticketPath = defaultTicketPath,
}: {
  sectorId?: number
  initialContact?: Contact | null
  open: boolean
  onOpenChange: (open: boolean) => void
  ticketPath?: (ticketId: number) => string
}) {
  const navigate = useNavigate()
  const { data: user } = useCurrentUser()
  const userId = user?.id
  const { data: sectors = [] } = useSectors()
  const activeSectors = sectors.filter((sector) => sector.active)
  const [chosenSector, setChosenSector] = useState<number>()
  const sectorId = fixedSectorId ?? chosenSector
  const start = useStartConversation(sectorId)
  const [contact, setContact] = useState<Contact | null>(initialContact ?? null)
  const [checkedKey, setCheckedKey] = useState<string | null>(null)
  const [blockedBy, setBlockedBy] = useState<string | null>(null)
  const [body, setBody] = useState('')
  const [error, setError] = useState<string>()
  const [registering, setRegistering] = useState(false)
  const requestId = useRef<string | null>(null)
  const noPhone = contact !== null && !contact.phone
  const checkKey =
    contact !== null && sectorId !== undefined && userId !== undefined
      ? `${sectorId}:${contact.id}:${userId}`
      : null
  const awaitingCheck = checkKey !== null && checkedKey !== checkKey

  const goTo = useCallback(
    (ticketId: number) => {
      onOpenChange(false)
      void navigate(ticketPath(ticketId))
    },
    [navigate, onOpenChange, ticketPath],
  )

  useEffect(() => {
    if (
      !open ||
      contact === null ||
      sectorId === undefined ||
      userId === undefined ||
      checkKey === null
    ) {
      return
    }
    if (checkedKey === checkKey) {
      return
    }
    let cancelled = false
    openTicketOf(sectorId, contact.id)
      .then((info) => {
        if (cancelled) {
          return
        }
        setCheckedKey(checkKey)
        const state = openTicketState(info, userId)
        if (state.kind === 'other') {
          setBlockedBy(state.assigneeName)
          return
        }
        if (state.kind !== 'none') {
          toast(openTicketNotice)
          goTo(state.ticketId)
        }
      })
      .catch((err: Error) => {
        if (!cancelled) {
          setCheckedKey(checkKey)
          setError(err.message)
        }
      })
    return () => {
      cancelled = true
    }
  }, [open, contact, sectorId, userId, checkKey, checkedKey, goTo])

  const choose = (chosen: Contact) => {
    requestId.current = null
    setContact(chosen)
    setError(undefined)
    setBlockedBy(null)
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const text = body.trim()
    if (
      !contact ||
      sectorId === undefined ||
      userId === undefined ||
      start.isPending ||
      awaitingCheck ||
      blockedBy !== null
    ) {
      return
    }
    if (!contact.phone) {
      setError(noPhoneNotice)
      return
    }
    if (!text) {
      setError('Escreva a mensagem.')
      return
    }
    setError(undefined)
    requestId.current ??= newRequestId()
    start.mutate(
      { contactId: contact.id, requestId: requestId.current, body: text },
      {
        onSuccess: (started) => {
          if (started.existing) {
            const state = openTicketState(
              { ticketId: started.ticketId, assignee: started.assignee ?? null },
              userId,
            )
            if (state.kind === 'other') {
              setBlockedBy(state.assigneeName)
              return
            }
            toast(`${openTicketNotice} A mensagem não foi enviada.`)
            goTo(started.ticketId)
            return
          }
          toast.success('Chamado iniciado')
          goTo(started.ticketId)
        },
        onError: (err) => setError(err.message),
      },
    )
  }

  if (noPhone) {
    return (
      <FormDialog
        locked
        className="w-[min(880px,92vw)]"
        open={open}
        onOpenChange={onOpenChange}
        title="Novo chamado"
        description="A mensagem sai pelo número do setor e o chamado fica com você."
        cancelLabel="Fechar"
        pending={false}
        onSubmit={() => {}}
      >
        <Alert variant="warning">
          <TriangleAlert strokeWidth={1.7} aria-hidden />
          <AlertDescription>{noPhoneNotice}</AlertDescription>
        </Alert>
        <Field>
          <FieldLabel>Contato</FieldLabel>
          <ContactSummary contact={contact} />
        </Field>
      </FormDialog>
    )
  }

  return (
    <>
      <FormDialog
        locked
        className="w-[min(880px,92vw)]"
        open={open}
        onOpenChange={onOpenChange}
        title="Novo chamado"
        description="A mensagem sai pelo número do setor e o chamado fica com você."
        submitLabel="Enviar"
        pending={start.isPending}
        submitDisabled={
          !contact ||
          sectorId === undefined ||
          userId === undefined ||
          awaitingCheck ||
          blockedBy !== null
        }
        error={error}
        onSubmit={submit}
      >
        {blockedBy && (
          <Alert variant="warning">
            <TriangleAlert strokeWidth={1.7} aria-hidden />
            <AlertDescription>{openTicketWithNotice(blockedBy)}</AlertDescription>
          </Alert>
        )}
        {fixedSectorId === undefined && (
          <Field>
            <FieldLabel htmlFor="new-conversation-sector">Setor</FieldLabel>
            <Select
              items={activeSectors.map((item) => ({
                value: item.id.toString(),
                label: item.name,
              }))}
              value={sectorId?.toString() ?? null}
              onValueChange={(value) => {
                if (!value) {
                  return
                }
                setChosenSector(Number(value))
                setError(undefined)
                setBlockedBy(null)
              }}
            >
              <SelectTrigger id="new-conversation-sector" className="w-full">
                <SelectValue placeholder="Escolha um setor" />
              </SelectTrigger>
              <SelectContent>
                {activeSectors.map((item) => (
                  <SelectItem key={item.id} value={item.id.toString()}>
                    {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldDescription>O chamado sai pelo número do setor escolhido.</FieldDescription>
          </Field>
        )}
        {contact ? (
          <>
            <Field>
              <FieldLabel>Contato</FieldLabel>
              <div className="flex items-start gap-2.5 rounded-(--radius-7) border border-line bg-card px-3 py-2">
                <div className="min-w-0 flex-1">
                  <ContactSummary contact={contact} />
                </div>
                {sectorId !== undefined && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setContact(null)
                      setCheckedKey(null)
                      setError(undefined)
                      setBlockedBy(null)
                    }}
                  >
                    Trocar
                  </Button>
                )}
              </div>
            </Field>
            <Field>
              <FieldLabel htmlFor="new-conversation-body">Mensagem</FieldLabel>
              <Textarea
                id="new-conversation-body"
                value={body}
                autoFocus
                onChange={(event) => {
                  requestId.current = null
                  setBody(event.target.value)
                }}
              />
            </Field>
          </>
        ) : (
          sectorId !== undefined && (
            <ContactSearch
              variant="new-conversation"
              onChoose={choose}
              onRegister={() => setRegistering(true)}
            />
          )
        )}
      </FormDialog>
      {registering && sectorId !== undefined && (
        <ContactSheet
          locked
          contact={null}
          open={registering}
          onOpenChange={setRegistering}
          onSaved={choose}
        />
      )}
    </>
  )
}
