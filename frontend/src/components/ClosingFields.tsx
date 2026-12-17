import { ChevronDown, X } from 'lucide-react'
import { useState } from 'react'
import { Controller, useController, useFormContext, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { OrganizationPicker } from '@/components/ContactSheet'
import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
} from '@/components/ui/autocomplete'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { closingSchema, type FormSubject, sameText } from '@/lib/closing'
import type { Organization } from '@/lib/directory'
import { normalizeSearch } from '@/lib/format'
import { MAX_TEXT_LENGTH } from '@/lib/limits'
import { cn } from '@/lib/utils'

type ClosingValues = z.input<typeof closingSchema>

export function ClosingFields({
  idPrefix,
  modules,
  subjects,
  classifications,
  emptyModules,
  organizationFirst = false,
}: {
  idPrefix: string
  modules: { id: number; name: string }[]
  subjects: FormSubject[]
  classifications?: { id: number; name: string; active?: boolean }[]
  emptyModules?: string
  organizationFirst?: boolean
}) {
  const {
    register,
    control,
    setValue,
    formState: { errors },
  } = useFormContext<ClosingValues>()
  const subject = useWatch<ClosingValues, 'subject'>({ name: 'subject' })
  const moduleIds = useWatch<ClosingValues, 'moduleIds'>({ name: 'moduleIds' })
  const selectedSubjects = subjects.filter((item) => moduleIds.includes(item.moduleId))
  const solutions = selectedSubjects
    .filter((item) => sameText(item.name, subject))
    .flatMap((item) => item.solutions)
    .filter(
      (solution, index, all) =>
        all.findIndex((other) => sameText(other.body, solution.body)) === index,
    )

  const organizationField = (
    <Field data-invalid={!!errors.organization}>
      <FieldLabel htmlFor={`${idPrefix}-organization`}>Órgão</FieldLabel>
      <Controller
        control={control}
        name="organization"
        render={({ field }) => (
          <OrganizationPicker
            key={field.value?.id ?? 'none'}
            id={`${idPrefix}-organization`}
            value={field.value as Organization | null}
            onChange={field.onChange}
            invalid={!!errors.organization}
          />
        )}
      />
      <FieldError errors={[errors.organization]} />
    </Field>
  )

  const startedAtField = (
    <Field data-invalid={!!errors.startedAt}>
      <FieldLabel htmlFor={`${idPrefix}-started-at`}>Início</FieldLabel>
      <Input
        id={`${idPrefix}-started-at`}
        type="datetime-local"
        className="mono-num"
        aria-invalid={!!errors.startedAt}
        {...register('startedAt')}
      />
      <FieldError errors={[errors.startedAt]} />
    </Field>
  )

  const endedAtField = (
    <Field data-invalid={!!errors.endedAt}>
      <FieldLabel htmlFor={`${idPrefix}-ended-at`}>Fim</FieldLabel>
      <Input
        id={`${idPrefix}-ended-at`}
        type="datetime-local"
        className="mono-num"
        aria-invalid={!!errors.endedAt}
        {...register('endedAt')}
      />
      <FieldError errors={[errors.endedAt]} />
    </Field>
  )

  return (
    <>
      {organizationFirst && organizationField}
      <Controller
        control={control}
        name="moduleIds"
        render={({ field }) => (
          <ModulePicker
            id={`${idPrefix}-modules`}
            modules={modules}
            value={field.value}
            onChange={field.onChange}
            error={errors.moduleIds}
            empty={modules.length === 0 ? emptyModules : undefined}
          />
        )}
      />
      <div className={cn('grid gap-[15px]', solutions.length > 0 && 'sm:grid-cols-2')}>
        <Field data-invalid={!!errors.subject}>
          <FieldLabel htmlFor={`${idPrefix}-subject`}>Assunto</FieldLabel>
          <SubjectInput
            id={`${idPrefix}-subject`}
            subjects={selectedSubjects}
            invalid={!!errors.subject}
          />
          {moduleIds.length === 0 && (
            <FieldDescription>Marque um módulo para ver os assuntos.</FieldDescription>
          )}
          <FieldError errors={[errors.subject]} />
        </Field>
        {solutions.length > 0 && (
          <Field>
            <FieldLabel htmlFor={`${idPrefix}-solutions`}>Soluções sugeridas</FieldLabel>

            <Select
              items={solutions.map((solution) => ({ value: solution.body, label: solution.body }))}
              value={null}
              onValueChange={(body) => {
                if (body) {
                  setValue('resolution', body as string, {
                    shouldDirty: true,
                    shouldValidate: true,
                  })
                }
              }}
            >
              <SelectTrigger id={`${idPrefix}-solutions`} className="w-full">
                <SelectValue placeholder="Escolha para preencher a resolução" />
              </SelectTrigger>
              <SelectContent>
                {solutions.map((solution) => (
                  <SelectItem key={solution.id} value={solution.body}>
                    <span className="line-clamp-3 min-w-0 flex-1 break-words whitespace-normal">
                      {solution.body}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        )}
      </div>
      {classifications !== undefined && (
        <Field>
          <FieldLabel htmlFor={`${idPrefix}-classification`}>Classificação</FieldLabel>
          <Controller
            control={control}
            name="classificationId"
            render={({ field }) => (
              <Select
                items={[
                  { value: 'none', label: 'Sem classificação' },
                  ...classifications.map((classification) => ({
                    value: classification.id.toString(),
                    label:
                      classification.active === false
                        ? `${classification.name} (desativada)`
                        : classification.name,
                  })),
                ]}
                value={field.value != null ? field.value.toString() : null}
                disabled={classifications.length === 0}
                onValueChange={(value) =>
                  field.onChange(value && value !== 'none' ? Number(value) : null)
                }
              >
                <SelectTrigger id={`${idPrefix}-classification`} className="w-full">
                  <SelectValue placeholder="Selecione a classificação" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sem classificação</SelectItem>
                  {classifications.map((classification) => (
                    <SelectItem key={classification.id} value={classification.id.toString()}>
                      {classification.name}
                      {classification.active === false && ' (desativada)'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          {classifications.length === 0 && (
            <FieldDescription>Nenhuma classificação cadastrada para o setor</FieldDescription>
          )}
        </Field>
      )}
      <Field data-invalid={!!errors.resolution}>
        <FieldLabel htmlFor={`${idPrefix}-resolution`}>Resolução</FieldLabel>
        <Textarea
          id={`${idPrefix}-resolution`}
          className="min-h-40"
          maxLength={MAX_TEXT_LENGTH}
          aria-invalid={!!errors.resolution}
          {...register('resolution')}
        />
        <FieldError errors={[errors.resolution]} />
      </Field>
      {organizationFirst ? (
        <div className="grid gap-[15px] sm:grid-cols-2">
          {startedAtField}
          {endedAtField}
        </div>
      ) : (
        <div className="grid gap-[15px] sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)]">
          {organizationField}
          {startedAtField}
          {endedAtField}
        </div>
      )}
    </>
  )
}

function ModulePicker({
  id,
  modules,
  value,
  onChange,
  error,
  empty,
}: {
  id: string
  modules: { id: number; name: string }[]
  value: number[]
  onChange: (value: number[]) => void
  error?: { message?: string }
  empty?: string
}) {
  const [open, setOpen] = useState(false)
  const toggle = (moduleId: number, checked: boolean) =>
    onChange(checked ? [...value, moduleId] : value.filter((item) => item !== moduleId))

  return (
    <Field data-invalid={!!error} aria-label="Módulos">
      <FieldLabel htmlFor={id}>Módulos</FieldLabel>
      {empty && <FieldDescription>{empty}</FieldDescription>}
      <Popover open={open} onOpenChange={setOpen}>
        <div className="flex min-h-9 w-full flex-wrap items-center gap-1.5 rounded-(--radius-7) border border-input bg-card px-[11px] py-1.5 text-left transition-colors has-[:focus-visible]:border-ring has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50">
          {value.map((moduleId) => {
            const module = modules.find((item) => item.id === moduleId)
            if (!module) {
              return null
            }
            return (
              <Badge key={moduleId} variant="tag" className="gap-1 pr-1">
                {module.name}
                <button
                  type="button"
                  aria-label={`Remover ${module.name}`}
                  className="cursor-pointer rounded-(--radius-pill) p-0.5 hover:bg-accent-strong/15"
                  onClick={() => toggle(moduleId, false)}
                >
                  <X strokeWidth={1.7} className="size-3" aria-hidden />
                </button>
              </Badge>
            )
          })}
          <PopoverTrigger
            id={id}
            aria-label="Módulos"
            className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 text-left outline-none"
          >
            {value.length === 0 && (
              <span className="text-[calc(13px*var(--text-scale))] text-ink-faint">
                Escolha os módulos
              </span>
            )}
            <ChevronDown
              strokeWidth={1.7}
              className="ml-auto size-4 shrink-0 text-ink-faint"
              aria-hidden
            />
          </PopoverTrigger>
        </div>
        <PopoverContent
          align="start"
          className="w-(--anchor-width) max-w-[calc(100vw-2rem)] gap-0 p-0"
        >
          <div className="max-h-72 overflow-y-auto p-1">
            {modules.map((module) => (
              <label
                key={module.id}
                className="flex cursor-pointer items-center gap-2 rounded-(--radius-7) px-2 py-1.5 text-[calc(13px*var(--text-scale))] hover:bg-muted"
              >
                <Checkbox
                  checked={value.includes(module.id)}
                  onCheckedChange={(checked) => toggle(module.id, checked === true)}
                />
                {module.name}
              </label>
            ))}
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-line-soft px-2 py-1.5">
            <span className="caption text-ink-faint">
              {value.length} de {modules.length} selecionados
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={value.length === 0}
              onClick={() => onChange([])}
            >
              Limpar
            </Button>
          </div>
        </PopoverContent>
      </Popover>
      <FieldError errors={[error]} />
    </Field>
  )
}

function SubjectInput({
  id,
  subjects,
  invalid,
}: {
  id: string
  subjects: FormSubject[]
  invalid: boolean
}) {
  const {
    field: { ref, name, value, onChange, onBlur },
  } = useController<ClosingValues, 'subject'>({ name: 'subject' })
  const [open, setOpen] = useState(false)
  const typed = normalizeSearch(value.trim())
  const names = subjects
    .map((subject) => subject.name)
    .filter((name, index, all) => all.findIndex((other) => sameText(name, other)) === index)
  const matches = names.filter((item) => normalizeSearch(item).includes(typed))
  return (
    <Autocomplete
      items={names}
      filteredItems={matches}
      value={value}
      onValueChange={(next) => onChange(next)}
      open={open && matches.length > 0}
      onOpenChange={setOpen}
    >
      <AutocompleteInput
        id={id}
        ref={ref}
        name={name}
        onBlur={onBlur}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && !(open && matches.length > 0)) {
            event.preventBaseUIHandler()
          }
        }}
        maxLength={500}
        aria-invalid={invalid}
      />
      <AutocompleteContent>
        <AutocompleteList>
          {(name: string) => (
            <AutocompleteItem key={name} value={name}>
              <span className="min-w-0 flex-1 break-words">{name}</span>
              <span className="text-muted-foreground text-xs">
                {subjects
                  .filter((item) => sameText(item.name, name))
                  .map((item) => item.moduleName)
                  .join(', ')}
              </span>
            </AutocompleteItem>
          )}
        </AutocompleteList>
      </AutocompleteContent>
    </Autocomplete>
  )
}

export function SubjectQuestion({ subject }: { subject: string }) {
  return (
    <div className="flex flex-col gap-2" role="group" aria-label="Adicionar assunto">
      <p>Este assunto não está na lista do setor. Deseja adicioná-lo?</p>
      <p className="body-strong break-words">{subject.trim()}</p>
    </div>
  )
}

export function SolutionQuestion({ subject, resolution }: { subject: string; resolution: string }) {
  return (
    <div className="flex flex-col gap-2" role="group" aria-label="Adicionar solução">
      <p>
        Esta resolução não está na lista de soluções do assunto{' '}
        <span className="body-strong break-words">{subject.trim()}</span>. Deseja adicioná-la?
      </p>
      <p className="body-strong break-words whitespace-pre-wrap">{resolution.trim()}</p>
    </div>
  )
}
