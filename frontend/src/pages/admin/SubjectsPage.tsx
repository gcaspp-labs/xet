import { zodResolver } from '@hookform/resolvers/zod'
import { Plus, Tags } from 'lucide-react'
import { type FormEvent, Fragment, useCallback, useDeferredValue, useMemo, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { ColumnFilterMenu } from '@/components/ColumnFilter'
import {
  type ColumnFilterConfig,
  ColumnFilterToolbar,
  MobileColumnFilterPanel,
} from '@/components/ColumnFilterControls'
import { FormDialog } from '@/components/FormDialog'
import { Pagination } from '@/components/Pagination'
import { SubjectFilterFields } from '@/components/SubjectFilterFields'
import { TableEmptyRow } from '@/components/TableEmptyRow'
import { PageContent, Topbar } from '@/components/Topbar'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyMedia } from '@/components/ui/empty'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { useIsMobile } from '@/hooks/use-mobile'
import {
  cloneSubjectFilterValues,
  defaultSubjectColumn,
  emptySubjectFilterValues,
  isSubjectFilterActive,
  type Module,
  moduleLabel,
  type Solution,
  type Subject,
  type SubjectColumnKey,
  subjectColumnLabels,
  subjectColumns,
  type SubjectFilterLookups,
  type SubjectFilterValues,
  subjectFilterTagText,
  sortableSubjectColumns,
  useDeleteSolution,
  useDeleteSubject,
  useModules,
  useSaveSolution,
  useSaveSubject,
  useSectors,
  useSubjects,
  useSubjectsFilter,
} from '@/lib/admin'
import { useCurrentUser } from '@/lib/auth'
import { MAX_TEXT_LENGTH } from '@/lib/limits'
import { usePagedList, useQueryState } from '@/lib/paging'

const emptyModules: Module[] = []

const schema = z.object({
  moduleId: z.string().min(1, 'Escolha o módulo.'),
  name: z.string().trim().min(1, 'Informe o nome do assunto.'),
})

type FormValues = z.infer<typeof schema>

function SubjectSheet({
  sectorId,
  subject,
  open,
  onOpenChange,
}: {
  sectorId: number
  subject: Subject | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const save = useSaveSubject(sectorId)
  const { data: modules = emptyModules, refetch: refetchModules } = useModules(sectorId)
  const availableModules = modules.filter(
    (module) => module.active || module.id === subject?.moduleId,
  )
  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: subject?.name ?? '', moduleId: subject?.moduleId?.toString() ?? '' },
  })

  const onSubmit = handleSubmit((values) => {
    if (save.isPending) {
      return
    }
    save.mutate(
      { id: subject?.id, name: values.name, moduleId: Number(values.moduleId) },
      {
        onSuccess: () => {
          toast.success('Assunto salvo')
          onOpenChange(false)
        },
        onError: async (error) => {
          if (error.message === 'Escolha um módulo ativo do setor.') {
            await refetchModules()
            setValue('moduleId', '')
          }
        },
      },
    )
  })

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={subject ? 'Editar assunto' : 'Novo assunto'}
      submitLabel={subject ? 'Salvar' : 'Cadastrar assunto'}
      pending={save.isPending}
      error={save.error?.message}
      onSubmit={onSubmit}
    >
      <Field data-invalid={!!errors.moduleId}>
        <FieldLabel htmlFor="subject-module">Módulo</FieldLabel>
        <Controller
          name="moduleId"
          control={control}
          render={({ field }) => (
            <Select
              items={availableModules.map((module) => ({
                value: String(module.id),
                label: module.name,
              }))}
              value={field.value || null}
              onValueChange={(value) => field.onChange(value ?? '')}
            >
              <SelectTrigger id="subject-module">
                <SelectValue placeholder="Escolha o módulo" />
              </SelectTrigger>
              <SelectContent>
                {availableModules.map((module) => (
                  <SelectItem key={module.id} value={String(module.id)}>
                    {moduleLabel(module)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        <FieldError errors={[errors.moduleId]} />
      </Field>
      <Field data-invalid={!!errors.name}>
        <FieldLabel htmlFor="subject-name">Nome</FieldLabel>
        <Input
          id="subject-name"
          maxLength={500}
          aria-invalid={!!errors.name}
          {...register('name')}
        />
        <FieldError errors={[errors.name]} />
      </Field>
    </FormDialog>
  )
}

const solutionCount = (count: number) =>
  count === 0 ? 'Nenhuma solução' : count === 1 ? '1 solução' : `${count} soluções`

const solutionsWarning = (count: number) =>
  count === 0
    ? ''
    : count === 1
      ? ' A solução dele também será apagada.'
      : ` As ${count} soluções dele também serão apagadas.`

function DeleteSubjectSheet({
  sectorId,
  subject,
  open,
  onOpenChange,
}: {
  sectorId: number
  subject: Subject
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const remove = useDeleteSubject(sectorId)

  const changeOpen = (next: boolean) => {
    if (!next) {
      remove.reset()
    }
    onOpenChange(next)
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (remove.isPending) {
      return
    }
    remove.mutate(subject.id, {
      onSuccess: () => {
        toast.success('Assunto excluído')
        changeOpen(false)
      },
    })
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={changeOpen}
      title="Excluir assunto"
      description={`O assunto "${subject.name}" sai da lista do setor.${solutionsWarning(subject.solutionCount)} A exclusão não pode ser desfeita, e os chamados que usaram esse texto continuam como estão.`}
      submitLabel="Excluir assunto"
      pending={remove.isPending}
      error={remove.error?.message}
      onSubmit={submit}
    >
      {null}
    </FormDialog>
  )
}

const solutionSchema = z.object({
  body: z.string().trim().min(1, 'Informe a solução.'),
})

type SolutionValues = z.infer<typeof solutionSchema>

const preview = (body: string) => (body.length > 60 ? `${body.slice(0, 60)}…` : body)

function SolutionSheet({
  sectorId,
  subject,
  solution,
  open,
  onOpenChange,
}: {
  sectorId: number
  subject: Subject
  solution: Solution | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const save = useSaveSolution(sectorId)
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SolutionValues>({
    resolver: zodResolver(solutionSchema),
    defaultValues: { body: solution?.body ?? '' },
  })

  const onSubmit = handleSubmit((values) => {
    if (save.isPending) {
      return
    }
    save.mutate(
      { subjectId: subject.id, id: solution?.id, body: values.body },
      {
        onSuccess: () => {
          toast.success('Solução salva')
          onOpenChange(false)
        },
      },
    )
  })

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={solution ? 'Editar solução' : 'Nova solução'}
      description={`Assunto: ${subject.name}`}
      submitLabel={solution ? 'Salvar' : 'Cadastrar solução'}
      pending={save.isPending}
      error={save.error?.message}
      onSubmit={onSubmit}
    >
      <Field data-invalid={!!errors.body}>
        <FieldLabel htmlFor="solution-body">Solução</FieldLabel>
        <Textarea
          id="solution-body"
          maxLength={MAX_TEXT_LENGTH}
          aria-invalid={!!errors.body}
          {...register('body')}
        />
        <FieldError errors={[errors.body]} />
      </Field>
    </FormDialog>
  )
}

function DeleteSolutionSheet({
  sectorId,
  subject,
  solution,
  open,
  onOpenChange,
}: {
  sectorId: number
  subject: Subject
  solution: Solution
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const remove = useDeleteSolution(sectorId)

  const changeOpen = (next: boolean) => {
    if (!next) {
      remove.reset()
    }
    onOpenChange(next)
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (remove.isPending) {
      return
    }
    remove.mutate(
      { subjectId: subject.id, id: solution.id },
      {
        onSuccess: () => {
          toast.success('Solução excluída')
          changeOpen(false)
        },
      },
    )
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={changeOpen}
      title="Excluir solução"
      description={`A solução sai da lista do assunto "${subject.name}". A exclusão não pode ser desfeita, e os chamados que usaram esse texto continuam como estão.`}
      submitLabel="Excluir solução"
      pending={remove.isPending}
      error={remove.error?.message}
      onSubmit={submit}
    >
      <p className="body-sm whitespace-pre-wrap text-ink-soft [overflow-wrap:anywhere]">
        {solution.body}
      </p>
    </FormDialog>
  )
}

export default function SubjectsPage() {
  const { data: user } = useCurrentUser()
  const { data: sectors = [] } = useSectors()
  const { update } = useQueryState()
  const [chosen, setChosen] = useState<number | null>(null)
  const sectorId = user?.sectorId ?? chosen ?? sectors[0]?.id
  const sector = sectors.find((s) => s.id === sectorId)
  const filter = useSubjectsFilter()
  const deferredQuery = useDeferredValue(filter.query)
  const list = usePagedList(subjectColumns, defaultSubjectColumn, 'asc', { pageSize: true })
  const { data, isPending } = useSubjects(
    sectorId,
    { query: deferredQuery, name: filter.values.name, modules: filter.values.modules },
    list.request,
  )
  const { data: modules = emptyModules, isPending: modulesPending } = useModules(sectorId)
  const subjects = data?.items ?? []
  const isMobile = useIsMobile()
  const [panelOpen, setPanelOpen] = useState(false)
  const columns = sortableSubjectColumns
  const subjectLookups = useMemo<SubjectFilterLookups>(
    () => ({ modules, ready: !modulesPending }),
    [modules, modulesPending],
  )
  const subjectLookupsHook = useCallback(() => subjectLookups, [subjectLookups])
  const hasAnyFilter =
    columns.some((column) => isSubjectFilterActive(column, filter.values)) ||
    filter.query.trim() !== ''
  const renderFilterFields = (
    column: SubjectColumnKey,
    values: SubjectFilterValues,
    onChange: (values: SubjectFilterValues) => void,
  ) => (
    <SubjectFilterFields
      sectorId={sectorId ?? 0}
      column={column}
      values={values}
      onChange={onChange}
    />
  )
  const filterConfig: ColumnFilterConfig<
    SubjectColumnKey,
    SubjectFilterValues,
    SubjectFilterLookups
  > = {
    columns,
    sortableColumns: columns,
    labels: subjectColumnLabels,
    isActive: isSubjectFilterActive,
    tagText: subjectFilterTagText,
    empty: emptySubjectFilterValues,
    clone: cloneSubjectFilterValues,
    defaultSort: { column: defaultSubjectColumn, direction: 'asc' },
    renderFields: renderFilterFields,
  }
  const moduleName = (id: number | null) => {
    if (id === null) {
      return 'Sem módulo'
    }
    const module = modules.find((item) => item.id === id)
    return module ? moduleLabel(module) : ''
  }
  const [editing, setEditing] = useState<Subject | null>(null)
  const [open, setOpen] = useState(false)
  const [deleting, setDeleting] = useState<Subject | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [sheetKey, setSheetKey] = useState(0)
  const [solutionTarget, setSolutionTarget] = useState<{
    subject: Subject
    solution: Solution | null
  } | null>(null)
  const [solutionOpen, setSolutionOpen] = useState(false)
  const [solutionDelete, setSolutionDelete] = useState<{
    subject: Subject
    solution: Solution
  } | null>(null)
  const [solutionDeleteOpen, setSolutionDeleteOpen] = useState(false)
  const sectorItems = sectors.map((s) => ({ value: s.id.toString(), label: s.name }))

  const openSheet = (subject: Subject | null) => {
    setEditing(subject)
    setSheetKey((key) => key + 1)
    setOpen(true)
  }

  const openSolution = (subject: Subject, solution: Solution | null) => {
    setSolutionTarget({ subject, solution })
    setSheetKey((key) => key + 1)
    setSolutionOpen(true)
  }

  const openSolutionDelete = (subject: Subject, solution: Solution) => {
    setSolutionDelete({ subject, solution })
    setSolutionDeleteOpen(true)
  }

  const openDelete = (subject: Subject) => {
    setDeleting(subject)
    setDeleteOpen(true)
  }

  return (
    <>
      <Topbar
        breadcrumb={sector ? `Cadastro · ${sector.name}` : 'Cadastro'}
        title="Assuntos"
        action={
          sectorId !== undefined && (
            <Button onClick={() => openSheet(null)}>
              <Plus strokeWidth={1.7} aria-hidden />
              Novo assunto
            </Button>
          )
        }
      />
      <PageContent>
        {user?.role === 'admin' && sectors.length > 0 && (
          <Field className="max-w-[260px]">
            <FieldLabel htmlFor="subjects-sector">Setor</FieldLabel>
            <Select
              items={sectorItems}
              value={sectorId?.toString() ?? null}
              onValueChange={(value) => {
                if (value) {
                  setChosen(Number(value))
                  update({ pagina: null, busca: null, modulo: null, assunto: null })
                }
              }}
            >
              <SelectTrigger id="subjects-sector">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {sectorItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        )}
        {sectorId !== undefined && (
          <ColumnFilterToolbar
            controls={{ config: filterConfig, useLookups: subjectLookupsHook }}
            values={filter.values}
            query={filter.query}
            onQueryChange={filter.setQuery}
            searchLabel="Buscar assuntos"
            searchPlaceholder="Assunto ou solução"
            isMobile={isMobile}
            onOpenPanel={() => setPanelOpen(true)}
            onClearFilter={filter.clearFilter}
            onClearAll={filter.clearAll}
          />
        )}
        <Card className="gap-0 py-0">
          {subjects.length > 0 || (hasAnyFilter && !isPending) ? (
            <Table>
              <TableHeader>
                <TableRow>
                  {columns.map((column) => {
                    const active = isSubjectFilterActive(column, filter.values)
                    return (
                      <ColumnFilterMenu
                        key={column}
                        label={subjectColumnLabels[column]}
                        columnKey={column}
                        active={active}
                        sorted={list.column === column}
                        direction={list.direction}
                        canClear={active}
                        className={column === 'modulo' ? 'hidden sm:table-cell' : undefined}
                        initialDraft={() => cloneSubjectFilterValues(filter.values)}
                        onApply={(draft) => filter.applyColumn(column, draft)}
                        onClear={() => filter.clearFilter(column)}
                        onSort={(direction) => list.setOrder(column, direction)}
                        renderContent={(draft, setDraft) =>
                          renderFilterFields(column, draft, setDraft)
                        }
                      />
                    )
                  })}
                  <TableHead className="w-0">
                    <span className="sr-only">Ações</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {subjects.length > 0 ? (
                  subjects.map((subject) => (
                    <Fragment key={subject.id}>
                      <TableRow data-subject={subject.name}>
                        <TableCell className="w-full max-w-0 whitespace-normal">
                          <div className="body-strong [overflow-wrap:anywhere]">{subject.name}</div>
                          <div className="caption text-ink-soft sm:hidden">
                            {moduleName(subject.moduleId)}
                          </div>
                          <div className="caption text-ink-soft">
                            {solutionCount(subject.solutionCount)}
                          </div>
                        </TableCell>
                        <TableCell className="hidden sm:table-cell">
                          {moduleName(subject.moduleId)}
                        </TableCell>
                        <TableCell className="whitespace-normal sm:whitespace-nowrap">
                          <div className="flex flex-wrap justify-end gap-1 sm:flex-nowrap">
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Nova solução para ${subject.name}`}
                              onClick={() => openSolution(subject, null)}
                            >
                              Nova solução
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Editar ${subject.name}`}
                              onClick={() => openSheet(subject)}
                            >
                              Editar
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Excluir ${subject.name}`}
                              onClick={() => openDelete(subject)}
                            >
                              Excluir
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                      {subject.solutions.map((solution) => (
                        <TableRow key={`solution-${solution.id}`} data-solution-of={subject.name}>
                          <TableCell className="w-full max-w-0 whitespace-normal">
                            <p
                              className="line-clamp-3 border-l-2 border-line pl-3 text-ink-soft [overflow-wrap:anywhere]"
                              title={solution.body}
                            >
                              {solution.body}
                            </p>
                          </TableCell>
                          <TableCell className="hidden sm:table-cell" />
                          <TableCell className="whitespace-normal sm:whitespace-nowrap">
                            <div className="flex flex-wrap justify-end gap-1 sm:flex-nowrap">
                              <Button
                                variant="ghost"
                                size="sm"
                                aria-label={`Editar solução: ${preview(solution.body)}`}
                                onClick={() => openSolution(subject, solution)}
                              >
                                Editar
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                aria-label={`Excluir solução: ${preview(solution.body)}`}
                                onClick={() => openSolutionDelete(subject, solution)}
                              >
                                Excluir
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </Fragment>
                  ))
                ) : (
                  <TableEmptyRow colSpan={columns.length + 1}>
                    Nenhum assunto encontrado.
                  </TableEmptyRow>
                )}
              </TableBody>
            </Table>
          ) : (
            (sectorId === undefined || !isPending) && (
              <Empty>
                <EmptyMedia>
                  <Tags strokeWidth={1.7} aria-hidden />
                </EmptyMedia>
                <EmptyDescription>
                  {sectorId === undefined
                    ? 'Cadastre um setor para gerenciar assuntos.'
                    : 'Nenhum assunto cadastrado.'}
                </EmptyDescription>
              </Empty>
            )
          )}
          {data && (
            <Pagination
              page={data.page}
              pageSize={list.pageSize ?? data.pageSize}
              total={data.total}
              noun={['assunto', 'assuntos']}
              onPage={list.setPage}
              onPageSize={(size) => list.setPageSize(size)}
            />
          )}
        </Card>
      </PageContent>
      {panelOpen && (
        <MobileColumnFilterPanel
          controls={{ config: filterConfig, useLookups: subjectLookupsHook }}
          values={filter.values}
          list={list}
          onApply={filter.applyValues}
          onClose={() => setPanelOpen(false)}
        />
      )}
      {sectorId !== undefined && (
        <SubjectSheet
          key={sheetKey}
          sectorId={sectorId}
          subject={editing}
          open={open}
          onOpenChange={setOpen}
        />
      )}
      {sectorId !== undefined && solutionTarget && (
        <SolutionSheet
          key={`solution-${sheetKey}`}
          sectorId={sectorId}
          subject={solutionTarget.subject}
          solution={solutionTarget.solution}
          open={solutionOpen}
          onOpenChange={setSolutionOpen}
        />
      )}
      {sectorId !== undefined && solutionDelete && (
        <DeleteSolutionSheet
          key={`solution-delete-${solutionDelete.solution.id}`}
          sectorId={sectorId}
          subject={solutionDelete.subject}
          solution={solutionDelete.solution}
          open={solutionDeleteOpen}
          onOpenChange={setSolutionDeleteOpen}
        />
      )}
      {sectorId !== undefined && deleting && (
        <DeleteSubjectSheet
          key={deleting.id}
          sectorId={sectorId}
          subject={deleting}
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
        />
      )}
    </>
  )
}
