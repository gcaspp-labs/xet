import { zodResolver } from '@hookform/resolvers/zod'
import { TriangleAlert } from 'lucide-react'
import { type ReactNode, useRef, useState } from 'react'
import { FormProvider, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { ClosingFields } from '@/components/ClosingFields'
import { ContactSearch, ContactSummary } from '@/components/ContactSearch'
import { ContactSheet, RegisterContactSheet } from '@/components/ContactSheet'
import { FormDialog } from '@/components/FormDialog'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useClosingQuestions } from '@/hooks/use-closing-questions'
import { useSectors } from '@/lib/admin'
import { useCurrentUser } from '@/lib/auth'
import { checkPeriod, closingShape, localInput } from '@/lib/closing'
import { type ClosingForm, newRequestId } from '@/lib/conversation'
import { type Contact } from '@/lib/directory'
import { usePhoneForm, useRegisterPhone } from '@/lib/phone'

const schema = z.object(closingShape).superRefine(checkPeriod)

type FormValues = z.input<typeof schema>
type Values = z.output<typeof schema>

const defaults = (): FormValues => ({
  subject: '',
  resolution: '',
  moduleIds: [],
  classificationId: null,
  organization: null,
  startedAt: localInput(new Date()),
  endedAt: localInput(new Date()),
})

function fromForm(form: ClosingForm): FormValues {
  return {
    ...defaults(),
    moduleIds: form.contactModuleIds,
    organization: form.organization ? { ...form.organization, cnpj: null } : null,
  }
}

function Divider({ children }: { children: string }) {
  return (
    <div className="flex items-center gap-3 pt-1">
      <span className="overline text-ink-faint">{children}</span>
      <span className="h-px flex-1 bg-line-soft" />
    </div>
  )
}

export function PhoneRegistrationSheet({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { data: user } = useCurrentUser()
  const { data: sectors = [] } = useSectors()
  const isAdmin = user?.role === 'admin'
  const activeSectors = sectors.filter((sector) => sector.active)
  const [chosenSector, setChosenSector] = useState<number>()
  const sectorId = isAdmin ? (chosenSector ?? activeSectors[0]?.id) : (user?.sectorId ?? undefined)
  const sector = sectors.find((item) => item.id === sectorId)

  const [contact, setContact] = useState<Contact | null>(null)
  const [choosing, setChoosing] = useState(true)
  const [contactError, setContactError] = useState(false)
  const [registering, setRegistering] = useState<'new' | 'existing' | null>(null)
  const [formVersion, setFormVersion] = useState(0)

  const formQuery = usePhoneForm(sectorId, contact?.id)
  const form = formQuery.data
  const loading = !!contact && !choosing && !form

  const choose = (chosen: Contact) => {
    setContactError(false)
    setContact(chosen)
    setChoosing(false)
    setFormVersion((version) => version + 1)
  }

  const header = (
    <div
      className={
        contact && !choosing
          ? 'grid gap-[15px] sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]'
          : 'grid gap-[15px]'
      }
    >
      <Field>
        <FieldLabel htmlFor={isAdmin ? 'phone-sector' : undefined}>Setor</FieldLabel>
        {isAdmin ? (
          <Select
            items={activeSectors.map((item) => ({
              value: item.id.toString(),
              label: item.name,
            }))}
            value={sectorId?.toString() ?? null}
            onValueChange={(value) => value && setChosenSector(Number(value))}
          >
            <SelectTrigger id="phone-sector" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {activeSectors.map((item) => (
                <SelectItem key={item.id} value={item.id.toString()}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <p className="body-strong">{sector?.name ?? '—'}</p>
        )}
        <FieldDescription>
          Atendente e supervisor registram no próprio setor; só o administrador troca.
        </FieldDescription>
      </Field>
      <Field data-invalid={contactError}>
        <FieldLabel>Contato</FieldLabel>
        {contact && !choosing ? (
          <div className="flex items-start justify-between gap-2 rounded-(--radius-7) border border-line bg-card px-3 py-2">
            <div className="min-w-0 flex-1">
              <ContactSummary contact={contact} soft />
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setContactError(false)
                setChoosing(true)
              }}
            >
              Trocar
            </Button>
          </div>
        ) : (
          <div className="rounded-(--radius-7) border border-line bg-surface-2 p-3">
            <ContactSearch
              variant="phone-registration"
              onChoose={choose}
              onRegister={() => setRegistering('new')}
            />
          </div>
        )}
        {!choosing && contact && !contact.registered && (
          <Alert variant="warning">
            <TriangleAlert strokeWidth={1.7} aria-hidden />
            <AlertDescription className="flex flex-col items-start gap-2">
              Contato não cadastrado. Cadastre o contato e vincule-o a um órgão antes de registrar.
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRegistering('existing')}
              >
                Cadastrar contato
              </Button>
            </AlertDescription>
          </Alert>
        )}
        <FieldError
          errors={contactError ? [{ message: 'Escolha o contato de quem ligou.' }] : []}
        />
      </Field>
    </div>
  )

  return (
    <>
      {loading ? (
        <FormDialog
          locked
          className="w-[min(720px,92vw)]"
          open={open}
          onOpenChange={onOpenChange}
          title="Registrar atendimento avulso"
          description="O registro entra em Atendimentos já encerrado, com o protocolo para passar ao cliente."
          pending={false}
          onSubmit={(event) => event.preventDefault()}
        >
          {header}
          <Divider>Atendimento</Divider>
          <FieldDescription>Carregando os dados do atendimento…</FieldDescription>
        </FormDialog>
      ) : (
        <PhoneFormDialog
          key={contact ? `${sectorId}-${contact.id}-${formVersion}` : `empty-${sectorId}`}
          open={open}
          onOpenChange={onOpenChange}
          sectorId={sectorId}
          contact={contact}
          choosing={choosing}
          form={form}
          header={header}
          contactError={contactError}
          setContactError={setContactError}
        />
      )}
      {registering === 'existing' && contact && (
        <RegisterContactSheet
          contactId={contact.id}
          onOpenChange={(open) => setRegistering(open ? 'existing' : null)}
          onSaved={(saved) => {
            setContact(saved)
            setChoosing(false)
            void formQuery.refetch().then(() => setFormVersion((version) => version + 1))
          }}
        />
      )}
      {registering === 'new' && (
        <ContactSheet
          locked
          contact={null}
          open
          onOpenChange={(open) => setRegistering(open ? 'new' : null)}
          onSaved={choose}
        />
      )}
    </>
  )
}

function PhoneFormDialog({
  open,
  onOpenChange,
  sectorId,
  contact,
  choosing,
  form,
  header,
  contactError,
  setContactError,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  sectorId: number | undefined
  contact: Contact | null
  choosing: boolean
  form: ClosingForm | undefined
  header: ReactNode
  contactError: boolean
  setContactError: (value: boolean) => void
}) {
  const registerPhone = useRegisterPhone(sectorId)
  const requestId = useRef(newRequestId())

  const methods = useForm<FormValues, unknown, Values>({
    resolver: zodResolver(schema),
    defaultValues: form ? fromForm(form) : defaults(),
  })
  const { handleSubmit, formState } = methods

  const saveForm = (
    values: Values,
    addSubject: boolean,
    addSolution: boolean,
    subjectModuleId?: number,
    solutionModuleId?: number,
  ) => {
    if (registerPhone.isPending || !contact || choosing) {
      return
    }
    registerPhone.mutate(
      {
        contactId: contact.id,
        organizationId: values.organization!.id,
        moduleIds: values.moduleIds,
        subject: values.subject,
        resolution: values.resolution,
        classificationId: values.classificationId ?? null,
        startedAt: new Date(values.startedAt).toISOString(),
        endedAt: new Date(values.endedAt).toISOString(),
        clientRequestId: requestId.current,
        addSubject,
        addSolution,
        subjectModuleId,
        solutionModuleId,
      },
      {
        onSuccess: ({ protocol }) => {
          toast.success(`Atendimento registrado · protocolo ${protocol}`)
          onOpenChange(false)
        },
        onError: () => questions.reset(),
      },
    )
  }

  const questions = useClosingQuestions<Values>({
    subjects: form?.subjects ?? [],
    modules: form?.modules ?? [],
    save: saveForm,
  })

  const onSubmit = handleSubmit(
    (values) => {
      if (!contact || choosing) {
        setContactError(true)
        return
      }
      questions.start(values)
    },
    () => setContactError(!contact || choosing),
  )

  const summary =
    formState.isSubmitted && (Object.keys(formState.errors).length > 0 || contactError)

  return (
    <FormDialog
      locked
      className="w-[min(720px,92vw)]"
      open={open}
      onOpenChange={onOpenChange}
      title="Registrar atendimento avulso"
      description="O registro entra em Atendimentos já encerrado, com o protocolo para passar ao cliente."
      submitLabel="Registrar atendimento"
      pending={registerPhone.isPending}
      error={registerPhone.error?.message ?? (summary ? 'Confira os campos marcados.' : undefined)}
      onSubmit={onSubmit}
      question={questions.question}
    >
      {header}
      <Divider>Atendimento</Divider>
      <FormProvider {...methods}>
        <ClosingFields
          idPrefix="phone"
          organizationFirst
          modules={form?.modules ?? []}
          subjects={form?.subjects ?? []}
          classifications={form?.classifications ?? []}
          emptyModules={
            form && form.modules.length === 0
              ? 'O setor não tem módulos ativos. Peça a um supervisor para cadastrá-los.'
              : undefined
          }
        />
      </FormProvider>
    </FormDialog>
  )
}
