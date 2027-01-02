import { zodResolver } from '@hookform/resolvers/zod'
import { Plus, Users } from 'lucide-react'
import { type ChangeEvent, useDeferredValue, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { ColumnFilterMenu } from '@/components/ColumnFilter'
import {
  type ColumnFilterConfig,
  ColumnFilterToolbar,
  MobileColumnFilterPanel,
} from '@/components/ColumnFilterControls'
import { UserFilterFields } from '@/components/UserFilterFields'
import { FormDialog } from '@/components/FormDialog'
import { TableEmptyRow } from '@/components/TableEmptyRow'
import { Pagination } from '@/components/Pagination'
import { PasswordInput } from '@/components/PasswordInput'
import { PageContent, Topbar } from '@/components/Topbar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyMedia } from '@/components/ui/empty'
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useIsMobile } from '@/hooks/use-mobile'
import {
  type AdminUser,
  cloneUserFilterValues,
  defaultUserColumn,
  emptyUserFilterValues,
  isUserFilterActive,
  type Sector,
  sortableUserColumns,
  useCreateUser,
  useResetPassword,
  useSectors,
  useUpdateUser,
  useUserFilterLookups,
  type UserColumnKey,
  userColumnLabels,
  userColumns,
  type UserFilterLookups,
  type UserFilterValues,
  useUsers,
  useUsersFilter,
  userFilterTagText,
} from '@/lib/admin'
import { type Role, passwordSchema, useCurrentUser } from '@/lib/auth'
import { roleLabels } from '@/lib/format'
import { usePagedList } from '@/lib/paging'

const roleItems = (Object.keys(roleLabels) as Role[]).map((value) => ({
  value,
  label: roleLabels[value],
}))

const baseSchema = z.object({
  name: z.string().trim().min(1, 'Informe o nome.'),
  nickname: z.string(),
  email: z.email('Informe um e-mail válido.'),
  role: z.enum(['agent', 'supervisor', 'admin']),
  sectorId: z.string(),
  active: z.boolean(),
  password: z.string(),
  legacyUser: z.string(),
})

function schemaFor(creating: boolean) {
  return baseSchema.superRefine((values, ctx) => {
    if (values.role !== 'admin' && values.sectorId === '') {
      ctx.addIssue({ code: 'custom', path: ['sectorId'], message: 'Selecione o setor.' })
    }
    if (creating) {
      const result = passwordSchema.safeParse(values.password)
      if (!result.success) {
        ctx.addIssue({
          code: 'custom',
          path: ['password'],
          message: result.error.issues[0].message,
        })
      }
    }
  })
}

type FormValues = z.infer<typeof baseSchema>

function suggestNickname(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean)
  return words.length > 1 ? `${words[0]} ${words[words.length - 1]}` : (words[0] ?? '')
}

function ResetPasswordForm({ user }: { user: AdminUser }) {
  const reset = useResetPassword()
  const {
    register,
    handleSubmit,
    reset: clear,
    formState: { errors },
  } = useForm<{ password: string }>({
    resolver: zodResolver(z.object({ password: passwordSchema })),
    defaultValues: { password: '' },
  })

  const onSubmit = handleSubmit(({ password }) =>
    reset.mutate(
      { id: user.id, password },
      {
        onSuccess: () => {
          toast.success('Senha redefinida')
          clear()
        },
      },
    ),
  )

  return (
    <form onSubmit={onSubmit} noValidate className="border-t border-line-soft px-5 py-[18px]">
      <FieldGroup className="gap-[15px]">
        <h3 className="title-panel">Redefinir senha</h3>
        <Field data-invalid={!!errors.password || !!reset.error}>
          <FieldLabel htmlFor="reset-password">Nova senha</FieldLabel>
          <PasswordInput
            id="reset-password"
            autoComplete="new-password"
            aria-invalid={!!errors.password}
            {...register('password')}
          />
          <FieldDescription>
            Repasse a nova senha ao usuário. As sessões abertas dele são encerradas.
          </FieldDescription>
          <FieldError
            errors={[errors.password, reset.error ? { message: reset.error.message } : undefined]}
          />
        </Field>
        <Button type="submit" variant="outline" className="self-start" disabled={reset.isPending}>
          Redefinir senha
        </Button>
      </FieldGroup>
    </form>
  )
}

function UserSheet({
  user,
  sectors,
  open,
  onOpenChange,
}: {
  user: AdminUser | null
  sectors: Sector[]
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { data: me } = useCurrentUser()
  const create = useCreateUser()
  const update = useUpdateUser()
  const mutation = user ? update : create
  const self = user !== null && user.id === me?.id
  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schemaFor(user === null)),
    defaultValues: {
      name: user?.name ?? '',
      nickname: user?.nickname ?? '',
      email: user?.email ?? '',
      role: user?.role ?? 'agent',
      sectorId: user?.sectorId?.toString() ?? '',
      active: user?.active ?? true,
      password: '',
      legacyUser: user?.legacyUser ?? '',
    },
  })
  const role = useWatch({ control, name: 'role' })
  const [nicknameEdited, setNicknameEdited] = useState(false)
  const sectorItems = sectors.map((s) => ({ value: s.id.toString(), label: s.name }))

  const onSubmit = handleSubmit((values) => {
    const input = {
      name: values.name,
      nickname: values.nickname,
      email: values.email,
      role: values.role,
      sectorId: values.role === 'admin' ? null : Number(values.sectorId),
      legacyUser: values.legacyUser,
    }
    const onSuccess = () => {
      toast.success('Usuário salvo')
      onOpenChange(false)
    }
    if (user) {
      update.mutate({ id: user.id, active: values.active, ...input }, { onSuccess })
    } else {
      create.mutate({ password: values.password, ...input }, { onSuccess })
    }
  })

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={user ? 'Editar usuário' : 'Novo usuário'}
      submitLabel={user ? 'Salvar' : 'Cadastrar usuário'}
      pending={mutation.isPending}
      error={mutation.error?.message}
      onSubmit={onSubmit}
      extra={user && <ResetPasswordForm user={user} />}
    >
      <Field data-invalid={!!errors.name}>
        <FieldLabel htmlFor="user-name">Nome</FieldLabel>
        <Input
          id="user-name"
          aria-invalid={!!errors.name}
          {...register('name', {
            onChange: (event: ChangeEvent<HTMLInputElement>) => {
              if (!user && !nicknameEdited) {
                setValue('nickname', suggestNickname(event.target.value))
              }
            },
          })}
        />
        <FieldError errors={[errors.name]} />
      </Field>
      <Field>
        <FieldLabel htmlFor="user-nickname">Apelido</FieldLabel>
        <Input
          id="user-nickname"
          {...register('nickname', {
            onChange: () => setNicknameEdited(true),
          })}
        />
        <FieldDescription>
          O cliente vê este nome nas mensagens. Em branco, usa o primeiro e o último nome.
        </FieldDescription>
      </Field>
      <Field data-invalid={!!errors.email}>
        <FieldLabel htmlFor="user-email">E-mail</FieldLabel>
        <Input id="user-email" type="email" aria-invalid={!!errors.email} {...register('email')} />
        <FieldError errors={[errors.email]} />
      </Field>
      <Field>
        <FieldLabel htmlFor="user-role">Papel</FieldLabel>
        <Controller
          control={control}
          name="role"
          render={({ field }) => (
            <Select
              items={roleItems}
              value={field.value}
              onValueChange={(value) => value && field.onChange(value)}
              disabled={self}
            >
              <SelectTrigger id="user-role">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {roleItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        {self && <FieldDescription>Você não pode alterar o próprio papel.</FieldDescription>}
      </Field>
      {role !== 'admin' && (
        <Field data-invalid={!!errors.sectorId}>
          <FieldLabel htmlFor="user-sector">Setor</FieldLabel>
          <Controller
            control={control}
            name="sectorId"
            render={({ field }) => (
              <Select
                items={sectorItems}
                value={field.value === '' ? null : field.value}
                onValueChange={(value) => field.onChange(value ?? '')}
              >
                <SelectTrigger id="user-sector" aria-invalid={!!errors.sectorId}>
                  <SelectValue placeholder="Selecione o setor" />
                </SelectTrigger>
                <SelectContent>
                  {sectorItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          <FieldError errors={[errors.sectorId]} />
        </Field>
      )}
      {user ? (
        <Field orientation="horizontal">
          <Controller
            control={control}
            name="active"
            render={({ field }) => (
              <Switch
                id="user-active"
                checked={field.value}
                onCheckedChange={field.onChange}
                disabled={self}
              />
            )}
          />
          <FieldContent>
            <FieldLabel htmlFor="user-active">Ativo</FieldLabel>
            <FieldDescription>
              {self
                ? 'Você não pode desativar a própria conta.'
                : 'Usuário inativo não entra no sistema; as sessões abertas são encerradas.'}
            </FieldDescription>
          </FieldContent>
        </Field>
      ) : (
        <Field data-invalid={!!errors.password}>
          <FieldLabel htmlFor="user-password">Senha inicial</FieldLabel>
          <PasswordInput
            id="user-password"
            autoComplete="new-password"
            aria-invalid={!!errors.password}
            {...register('password')}
          />
          <FieldDescription>
            Mínimo de 8 caracteres, com letra maiúscula, letra minúscula, número e caractere
            especial. Senhas comuns são recusadas. Repasse a senha ao usuário.
          </FieldDescription>
          <FieldError errors={[errors.password]} />
        </Field>
      )}

      <Field data-invalid={!!errors.legacyUser}>
        <FieldLabel htmlFor="user-legacy">Usuário no legado</FieldLabel>
        <Input
          id="user-legacy"
          className="max-w-[260px]"
          aria-invalid={!!errors.legacyUser}
          {...register('legacyUser')}
        />
        <FieldDescription>
          Opcional. Nome deste usuário na lista Usuário do legado; o robô lança no nome de quem
          encerrou.
        </FieldDescription>
        <FieldError errors={[errors.legacyUser]} />
      </Field>
    </FormDialog>
  )
}

export default function UsersPage() {
  const filter = useUsersFilter()
  const deferredQuery = useDeferredValue(filter.query)
  const list = usePagedList(userColumns, defaultUserColumn, 'asc', { pageSize: true })
  const { data, isPending, paginationDisabled } = useUsers(
    deferredQuery,
    filter.values,
    list.request,
    filter.query,
  )
  const { data: sectors = [] } = useSectors()
  const users = data?.items ?? []
  const isMobile = useIsMobile()
  const [panelOpen, setPanelOpen] = useState(false)
  const [editing, setEditing] = useState<AdminUser | null>(null)
  const [open, setOpen] = useState(false)
  const [sheetKey, setSheetKey] = useState(0)
  const columns = sortableUserColumns
  const hasAnyFilter =
    columns.some((column) => isUserFilterActive(column, filter.values)) ||
    filter.query.trim() !== ''
  const filterConfig: ColumnFilterConfig<UserColumnKey, UserFilterValues, UserFilterLookups> = {
    columns,
    sortableColumns: columns,
    labels: userColumnLabels,
    isActive: isUserFilterActive,
    tagText: userFilterTagText,
    empty: emptyUserFilterValues,
    clone: cloneUserFilterValues,
    defaultSort: { column: defaultUserColumn, direction: 'asc' },
    renderFields: (column, values, onChange) => (
      <UserFilterFields column={column} values={values} onChange={onChange} />
    ),
  }
  const sectorNames = new Map(sectors.map((s) => [s.id, s.name]))
  const sectorLabel = (user: AdminUser) =>
    user.sectorId === null ? 'Todos' : (sectorNames.get(user.sectorId) ?? '')

  const openSheet = (user: AdminUser | null) => {
    setEditing(user)
    setSheetKey((key) => key + 1)
    setOpen(true)
  }

  return (
    <>
      <Topbar
        title="Usuários"
        action={
          <Button onClick={() => openSheet(null)}>
            <Plus strokeWidth={1.7} aria-hidden />
            Novo usuário
          </Button>
        }
      />
      <PageContent>
        <ColumnFilterToolbar
          controls={{ config: filterConfig, useLookups: useUserFilterLookups }}
          values={filter.values}
          query={filter.query}
          onQueryChange={filter.setQuery}
          searchLabel="Buscar usuários"
          searchPlaceholder="Nome, apelido ou e-mail"
          isMobile={isMobile}
          onOpenPanel={() => setPanelOpen(true)}
          onClearFilter={filter.clearFilter}
          onClearAll={filter.clearAll}
        />
        <Card className="gap-0 py-0">
          {users.length > 0 || (hasAnyFilter && !isPending) ? (
            <Table>
              <TableHeader>
                <TableRow>
                  {columns.map((column) => {
                    const active = isUserFilterActive(column, filter.values)
                    return (
                      <ColumnFilterMenu
                        key={column}
                        label={userColumnLabels[column]}
                        columnKey={column}
                        active={active}
                        sorted={list.column === column}
                        direction={list.direction}
                        canClear={active}
                        className={
                          column === 'papel' || column === 'setor'
                            ? 'hidden sm:table-cell'
                            : undefined
                        }
                        initialDraft={() => cloneUserFilterValues(filter.values)}
                        onApply={(draft) => filter.applyColumn(column, draft)}
                        onClear={() => filter.clearFilter(column)}
                        onSort={(direction) => list.setOrder(column, direction)}
                        renderContent={(draft, setDraft) => (
                          <UserFilterFields column={column} values={draft} onChange={setDraft} />
                        )}
                      />
                    )
                  })}
                  <TableHead className="w-0">
                    <span className="sr-only">Ações</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.length > 0 ? (
                  users.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell className="w-full max-w-0 whitespace-normal [overflow-wrap:anywhere] sm:w-auto sm:max-w-none">
                        <p className="body-strong">{user.name}</p>
                        <p className="caption text-ink-faint">{user.email}</p>
                        {user.legacyUser && (
                          <p className="caption text-ink-soft">No legado: {user.legacyUser}</p>
                        )}
                        <p className="caption text-ink-soft sm:hidden">
                          {roleLabels[user.role]} · {sectorLabel(user)}
                        </p>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        {roleLabels[user.role]}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">{sectorLabel(user)}</TableCell>
                      <TableCell>
                        <Badge tone={user.active ? 'success' : 'neutral'}>
                          {user.active ? 'Ativo' : 'Inativo'}
                        </Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Editar ${user.name}`}
                          onClick={() => openSheet(user)}
                        >
                          Editar
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableEmptyRow colSpan={columns.length + 1}>
                    Nenhum usuário encontrado.
                  </TableEmptyRow>
                )}
              </TableBody>
            </Table>
          ) : (
            !isPending && (
              <Empty>
                <EmptyMedia>
                  <Users strokeWidth={1.7} aria-hidden />
                </EmptyMedia>
                <EmptyDescription>Nenhum usuário cadastrado.</EmptyDescription>
              </Empty>
            )
          )}
          {data && (
            <Pagination
              page={data.page}
              pageSize={list.pageSize ?? data.pageSize}
              total={data.total}
              noun={['usuário', 'usuários']}
              onPage={list.setPage}
              onPageSize={(size) => list.setPageSize(size)}
              disabled={paginationDisabled}
            />
          )}
        </Card>
      </PageContent>
      <UserSheet
        key={sheetKey}
        user={editing}
        sectors={sectors}
        open={open}
        onOpenChange={setOpen}
      />
      {panelOpen && (
        <MobileColumnFilterPanel
          controls={{ config: filterConfig, useLookups: useUserFilterLookups }}
          values={filter.values}
          list={list}
          onApply={filter.applyValues}
          onClose={() => setPanelOpen(false)}
        />
      )}
    </>
  )
}
