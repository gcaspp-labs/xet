import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { FormProvider, useForm } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'
import { ClosingFields } from '@/components/ClosingFields'
import { RegisterContactSheet } from '@/components/ContactSheet'
import { FormDialog } from '@/components/FormDialog'
import { LastMessageWarning } from '@/components/LastMessageWarning'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useClosingQuestions } from '@/hooks/use-closing-questions'
import { checkPeriod, closingShape, localInput } from '@/lib/closing'
import {
  type ClosingForm,
  type TicketDetail,
  ticketKey,
  useCloseTicket,
  useClosingForm,
} from '@/lib/conversation'
import { formatPhone } from '@/lib/format'
import { clearTicketOutbox } from '@/lib/message-outbox'

const schema = z.object(closingShape).superRefine(checkPeriod)

type FormValues = z.input<typeof schema>
type Values = z.output<typeof schema>

export function ClosingSheet({
  ticket,
  open,
  onOpenChange,
  successTo = '/chamados',
}: {
  ticket: TicketDetail
  open: boolean
  onOpenChange: (open: boolean) => void
  successTo?: string
}) {
  const { data: form } = useClosingForm(ticket.id, open)
  if (!form) {
    return null
  }
  return (
    <ClosingFormSheet
      key={ticket.id}
      ticket={ticket}
      form={form}
      open={open}
      onOpenChange={onOpenChange}
      successTo={successTo}
    />
  )
}

function ClosingFormSheet({
  ticket,
  form,
  open,
  onOpenChange,
  successTo,
}: {
  ticket: TicketDetail
  form: ClosingForm
  open: boolean
  onOpenChange: (open: boolean) => void
  successTo: string
}) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { refetch: refetchForm } = useClosingForm(ticket.id, open)
  const close = useCloseTicket(ticket.id, ticket.sector.id)
  const [registering, setRegistering] = useState(false)
  const [suggested] = useState(() => ({
    startedAt: localInput(new Date(ticket.startedAt)),
    endedAt: localInput(new Date()),
  }))

  const methods = useForm<FormValues, unknown, Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      subject: '',
      resolution: '',
      moduleIds: form.contactModuleIds,
      classificationId: null,
      organization: form.organization ? { ...form.organization, cnpj: null } : null,
      ...suggested,
    },
  })
  const { handleSubmit, getValues, setValue, setError } = methods

  const saveForm = (
    values: Values,
    addSubject: boolean,
    addSolution: boolean,
    subjectModuleId?: number,
    solutionModuleId?: number,
  ) => {
    if (close.isPending) {
      return
    }
    const body = {
      subject: values.subject,
      resolution: values.resolution,
      moduleIds: values.moduleIds,
      organizationId: values.organization!.id,
      classificationId: values.classificationId ?? null,
      startedAt:
        values.startedAt !== suggested.startedAt
          ? new Date(values.startedAt).toISOString()
          : undefined,
      endedAt:
        values.endedAt !== suggested.endedAt ? new Date(values.endedAt).toISOString() : undefined,
      addSubject,
      addSolution,
      subjectModuleId,
      solutionModuleId,
    }
    const onSuccess = () => {
      toast.success('Chamado encerrado')
      clearTicketOutbox(ticket.id)
      onOpenChange(false)
      void navigate(successTo)
    }
    const onError = async (error: Error) => {
      if (error.message !== 'Escolha módulos ativos do setor do chamado.') {
        questions.reset()
        return
      }
      const { data: refreshed } = await refetchForm()
      if (!refreshed) {
        questions.reset()
        return
      }
      const activeIds = values.moduleIds.filter((id) =>
        refreshed.modules.some((module) => module.id === id),
      )
      setValue('moduleIds', activeIds)
      if (activeIds.length === 0) {
        questions.reset()
        setError('moduleIds', {
          message: 'Os módulos marcados foram desativados. Marque outro módulo ativo.',
        })
      } else if (addSubject) {
        questions.retry({ ...values, moduleIds: activeIds })
      } else {
        questions.reset()
      }
    }
    close.mutate(body, { onSuccess, onError })
  }

  const questions = useClosingQuestions<Values>({
    subjects: form.subjects,
    modules: form.modules,
    save: saveForm,
  })

  const onSubmit = handleSubmit(
    (values) => {
      if (close.isPending) {
        return
      }
      questions.start(values)
    },
    () => undefined,
  )

  const row = (label: string, value: string) => (
    <div>
      <dt className="label text-ink-soft">{label}</dt>
      <dd>{value}</dd>
    </div>
  )
  const contactRow = (
    <div>
      <dt className="label text-ink-soft">Contato</dt>
      <dd>
        <span className="block">{ticket.contact.name}</span>
        {ticket.contact.phone && (
          <span className="caption mono-num block text-ink-soft">
            {formatPhone(ticket.contact.phone)}
          </span>
        )}
      </dd>
    </div>
  )

  return (
    <>
      <FormDialog
        locked
        className="w-[min(720px,92vw)]"
        open={open}
        onOpenChange={onOpenChange}
        title="Encerrar chamado"
        description="O chamado só é encerrado depois de salvar o registro do atendimento."
        submitLabel="Encerrar"
        pending={close.isPending}
        error={close.error?.message}
        onSubmit={onSubmit}
        question={questions.question}
      >
        <LastMessageWarning ticketId={ticket.id} />
        {!ticket.contact.registered && (
          <Alert variant="warning">
            <TriangleAlert strokeWidth={1.7} aria-hidden />
            <AlertDescription className="flex flex-col items-start gap-2">
              Contato não cadastrado. Cadastre o contato e vincule-o a um órgão antes de encerrar.
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRegistering(true)}
              >
                Cadastrar contato
              </Button>
            </AlertDescription>
          </Alert>
        )}
        <dl className="grid gap-3 sm:grid-cols-3">
          {contactRow}
          {row('Setor', ticket.sector.name)}
          {row('Atendente', ticket.assignee?.name ?? '')}
        </dl>
        <FormProvider {...methods}>
          <ClosingFields
            idPrefix="closing"
            modules={form.modules}
            subjects={form.subjects}
            classifications={form.classifications}
            emptyModules={
              form.modules.length === 0
                ? 'O setor não tem módulos ativos. Peça a um supervisor para cadastrá-los.'
                : undefined
            }
          />
        </FormProvider>
      </FormDialog>
      {registering && (
        <RegisterContactSheet
          contactId={ticket.contact.id}
          onOpenChange={setRegistering}
          onSaved={() => {
            void queryClient.invalidateQueries({ queryKey: ticketKey(ticket.id) })
            void refetchForm().then(({ data: refreshed }) => {
              if (!refreshed) {
                return
              }
              if (getValues('organization') == null && refreshed.organization) {
                setValue('organization', { ...refreshed.organization, cnpj: null })
              }
              if (getValues('moduleIds').length === 0 && refreshed.contactModuleIds.length > 0) {
                setValue('moduleIds', refreshed.contactModuleIds)
              }
            })
          }}
        />
      )}
    </>
  )
}
