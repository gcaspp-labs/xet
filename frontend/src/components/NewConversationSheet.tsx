import { type FormEvent, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { ContactSearch, ContactSummary } from '@/components/ContactSearch'
import { ContactSheet } from '@/components/ContactSheet'
import { FormDialog } from '@/components/FormDialog'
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
import { newRequestId } from '@/lib/conversation'
import { type Contact } from '@/lib/directory'
import { openTicketOf, useStartConversation } from '@/lib/tickets'

const existingNotice = 'O contato já tem um chamado aberto no setor.'

// Janela de nova conversa: escolhe o contato e escreve a primeira mensagem,
// enviada pelo número do setor.
export function NewConversationSheet({
  sectorId: fixedSectorId,
  open,
  onOpenChange,
}: {
  // O setor de onde a conversa sai. Sem ele (o administrador em Todos os setores), a própria
  // janela pede o setor, como o registro por telefone, e só libera o resto depois da escolha.
  sectorId?: number
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const navigate = useNavigate()
  const { data: sectors = [] } = useSectors()
  const activeSectors = sectors.filter((sector) => sector.active)
  const [chosenSector, setChosenSector] = useState<number>()
  const sectorId = fixedSectorId ?? chosenSector
  const start = useStartConversation(sectorId ?? 0)
  const [contact, setContact] = useState<Contact | null>(null)
  const [body, setBody] = useState('')
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState<string>()
  const [registering, setRegistering] = useState(false)
  // O mesmo identificador numa nova tentativa evita chamado e mensagem duplicados.
  const requestId = useRef<string | null>(null)

  const goTo = (ticketId: number) => {
    onOpenChange(false)
    void navigate(`/chamados/${ticketId}`)
  }

  const choose = async (chosen: Contact) => {
    if (sectorId === undefined) {
      return
    }
    setChecking(true)
    setError(undefined)
    try {
      const { ticketId } = await openTicketOf(sectorId, chosen.id)
      if (ticketId !== null) {
        toast(existingNotice)
        goTo(ticketId)
        return
      }
      requestId.current = null
      setContact(chosen)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setChecking(false)
    }
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const text = body.trim()
    if (!contact || sectorId === undefined || start.isPending) {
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
            toast(`${existingNotice} A mensagem não foi enviada.`)
          } else {
            toast.success('Chamado iniciado')
          }
          goTo(started.ticketId)
        },
        onError: (err) => setError(err.message),
      },
    )
  }

  return (
    <>
      <FormDialog
        locked
        open={open}
        onOpenChange={onOpenChange}
        title="Novo chamado"
        description="A mensagem sai pelo número do setor e o chamado fica com você."
        submitLabel="Enviar"
        pending={start.isPending}
        submitDisabled={!contact || sectorId === undefined}
        error={error}
        onSubmit={submit}
      >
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
                setContact(null)
                setError(undefined)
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
        {sectorId !== undefined &&
          (contact ? (
            <>
              <Field>
                <FieldLabel>Contato</FieldLabel>
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <ContactSummary contact={contact} />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setContact(null)
                      setError(undefined)
                    }}
                  >
                    Trocar
                  </Button>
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
            // Busca do contato: escolher um contato com chamado aberto no setor leva ao chamado.
            <ContactSearch
              variant="new-conversation"
              checking={checking}
              onChoose={(chosen) => void choose(chosen)}
              onRegister={() => setRegistering(true)}
            />
          ))}
      </FormDialog>
      {registering && sectorId !== undefined && (
        <ContactSheet
          locked
          contact={null}
          open={registering}
          onOpenChange={setRegistering}
          onSaved={(saved) => void choose(saved)}
        />
      )}
    </>
  )
}
