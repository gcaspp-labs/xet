import { zodResolver } from '@hookform/resolvers/zod'
import { Boxes, Plus } from 'lucide-react'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { FormDialog } from '@/components/FormDialog'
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
import {
  type Module,
  ModuleLegacySaveError,
  useModules,
  useSaveModule,
  useSectors,
} from '@/lib/admin'
import { useCurrentUser } from '@/lib/auth'

const schema = z.object({
  name: z.string().trim().min(1, 'Informe o nome do módulo.'),
  active: z.boolean(),
  // Só o administrador vê e grava estes dois, por rotas próprias. Vazio limpa;
  // só espaço é recusado aqui, antes das rotas separadas, para não salvar o
  // módulo pela metade quando o de-para falhar.
  legacySystem: z
    .string()
    .refine(
      (value) => value === '' || value.trim() !== '',
      'O Sistema no legado não pode ficar em branco.',
    ),
  legacySector: z
    .string()
    .refine(
      (value) => value === '' || value.trim() !== '',
      'O Setor no legado do módulo não pode ficar em branco.',
    ),
})

type FormValues = z.infer<typeof schema>

function ModuleSheet({
  sectorId,
  module,
  admin,
  open,
  onOpenChange,
}: {
  sectorId: number
  module: Module | null
  admin: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const save = useSaveModule(sectorId)
  // Depois de uma falha no de-para, o módulo já existe: o reenvio completa por
  // ele e a janela passa a se chamar "Editar módulo", sem criar um segundo.
  const [savedModule, setSavedModule] = useState<Module | null>(null)
  const current = module ?? savedModule
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: module?.name ?? '',
      active: module?.active ?? true,
      legacySystem: module?.legacySystem ?? '',
      legacySector: module?.legacySector ?? '',
    },
  })

  const onSubmit = handleSubmit((values) => {
    // Só chama a rota do de-para quando o valor mudou; salvar o nome não gera
    // duas chamadas sem efeito. Depois de uma falha, o que faltou continua diferente.
    const legacy = admin
      ? {
          ...(values.legacySystem.trim() !== (current?.legacySystem ?? '')
            ? { legacySystem: values.legacySystem }
            : {}),
          ...(values.legacySector.trim() !== (current?.legacySector ?? '')
            ? { legacySector: values.legacySector }
            : {}),
        }
      : {}
    save.mutate(
      {
        id: current?.id,
        name: values.name,
        active: values.active,
        // Supervisor salva só nome e situação; os valores do legado continuam.
        ...legacy,
      },
      {
        onSuccess: () => {
          toast.success('Módulo salvo')
          onOpenChange(false)
        },
        onError: (error) => {
          if (error instanceof ModuleLegacySaveError) {
            setSavedModule(error.module)
          }
        },
      },
    )
  })

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={current ? 'Editar módulo' : 'Novo módulo'}
      submitLabel={current ? 'Salvar' : 'Cadastrar módulo'}
      pending={save.isPending}
      error={save.error?.message}
      onSubmit={onSubmit}
    >
      <Field data-invalid={!!errors.name}>
        <FieldLabel htmlFor="module-name">Nome</FieldLabel>
        <Input id="module-name" aria-invalid={!!errors.name} {...register('name')} />
        <FieldError errors={[errors.name]} />
      </Field>
      {/* Só do administrador: o supervisor não vê nem edita. O Setor vem depois do
          Sistema porque só vale quando o chamado tem módulo. */}
      {admin && (
        <Field data-invalid={!!errors.legacySystem}>
          <FieldLabel htmlFor="module-legacy">Sistema no legado</FieldLabel>
          <Input
            id="module-legacy"
            className="max-w-[260px]"
            aria-invalid={!!errors.legacySystem}
            {...register('legacySystem')}
          />
          <FieldDescription>
            Opcional. Item da lista Sistema do legado; o robô preenche o campo Sistema.
          </FieldDescription>
          <FieldError errors={[errors.legacySystem]} />
        </Field>
      )}
      {admin && (
        <Field data-invalid={!!errors.legacySector}>
          <FieldLabel htmlFor="module-legacy-sector">Setor no legado</FieldLabel>
          <Input
            id="module-legacy-sector"
            className="max-w-[260px]"
            aria-invalid={!!errors.legacySector}
            {...register('legacySector')}
          />
          <FieldDescription>
            Opcional. Setor do módulo no legado; tem prioridade sobre o setor do chamado.
          </FieldDescription>
          <FieldError errors={[errors.legacySector]} />
        </Field>
      )}
      {current && (
        <Field orientation="horizontal">
          <Controller
            control={control}
            name="active"
            render={({ field }) => (
              <Switch id="module-active" checked={field.value} onCheckedChange={field.onChange} />
            )}
          />
          <FieldContent>
            <FieldLabel htmlFor="module-active">Ativo</FieldLabel>
            <FieldDescription>
              Módulos inativos não aparecem em novos encerramentos; os antigos continuam com eles.
            </FieldDescription>
          </FieldContent>
        </Field>
      )}
    </FormDialog>
  )
}

// A linha do de-para na lista, só do administrador: junta os dois valores
// preenchidos ("Sistema X · Setor Y") e não aparece sem nenhum.
function ModuleLegacyLine({ module }: { module: Module }) {
  const parts = [
    module.legacySystem ? `Sistema ${module.legacySystem}` : null,
    module.legacySector ? `Setor ${module.legacySector}` : null,
  ].filter((part) => part !== null)
  if (parts.length === 0) {
    return null
  }
  return <p className="caption text-ink-soft">No legado: {parts.join(' · ')}</p>
}

export default function ModulesPage() {
  const { data: user } = useCurrentUser()
  // Os dois campos do legado do módulo são só do administrador.
  const admin = user?.role === 'admin'
  const { data: sectors = [] } = useSectors()
  // O supervisor vê só o próprio setor; o administrador escolhe entre todos.
  const [chosen, setChosen] = useState<number | null>(null)
  const sectorId = user?.sectorId ?? chosen ?? sectors[0]?.id
  const sector = sectors.find((s) => s.id === sectorId)
  const { data: modules, isPending } = useModules(sectorId)
  const [editing, setEditing] = useState<Module | null>(null)
  const [open, setOpen] = useState(false)
  // Nova chave a cada abertura: o formulário começa sempre limpo.
  const [sheetKey, setSheetKey] = useState(0)
  const sectorItems = sectors.map((s) => ({ value: s.id.toString(), label: s.name }))

  const openSheet = (module: Module | null) => {
    setEditing(module)
    setSheetKey((key) => key + 1)
    setOpen(true)
  }

  return (
    <>
      <Topbar
        breadcrumb={sector ? `Cadastro · ${sector.name}` : 'Cadastro'}
        title="Módulos"
        action={
          sectorId !== undefined && (
            <Button onClick={() => openSheet(null)}>
              <Plus strokeWidth={1.7} aria-hidden />
              Novo módulo
            </Button>
          )
        }
      />
      <PageContent>
        {user?.role === 'admin' && sectors.length > 0 && (
          <Field className="max-w-[260px]">
            <FieldLabel htmlFor="modules-sector">Setor</FieldLabel>
            <Select
              items={sectorItems}
              value={sectorId?.toString() ?? null}
              onValueChange={(value) => value && setChosen(Number(value))}
            >
              <SelectTrigger id="modules-sector">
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
        <Card>
          {modules && modules.length > 0 ? (
            // Larguras fixas como no protótipo aprovado (Prototype414.tsx): com a
            // tabela automática, a coluna Situação avança para o meio e deixa de
            // ficar junto de Editar, como nas capturas 414-modulos-admin-A.
            <Table className="table-fixed">
              <TableHeader>
                <TableRow>
                  <TableHead>Módulo</TableHead>
                  <TableHead className="w-28">Situação</TableHead>
                  <TableHead className="w-20">
                    <span className="sr-only">Ações</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {modules.map((module) => (
                  <TableRow key={module.id}>
                    <TableCell className="whitespace-normal">
                      <p className="body-strong">{module.name}</p>
                      {/* Só o administrador vê o de-para; os dois valores dividem uma linha. */}
                      {admin && <ModuleLegacyLine module={module} />}
                    </TableCell>
                    <TableCell>
                      <Badge tone={module.active ? 'success' : 'neutral'}>
                        {module.active ? 'Ativo' : 'Inativo'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Editar ${module.name}`}
                        onClick={() => openSheet(module)}
                      >
                        Editar
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            (sectorId === undefined || !isPending) && (
              <Empty>
                <EmptyMedia>
                  <Boxes strokeWidth={1.7} aria-hidden />
                </EmptyMedia>
                <EmptyDescription>
                  {sectorId === undefined
                    ? 'Cadastre um setor para gerenciar módulos.'
                    : 'Nenhum módulo cadastrado.'}
                </EmptyDescription>
              </Empty>
            )
          )}
        </Card>
      </PageContent>
      {sectorId !== undefined && (
        <ModuleSheet
          key={sheetKey}
          sectorId={sectorId}
          module={editing}
          admin={admin}
          open={open}
          onOpenChange={setOpen}
        />
      )}
    </>
  )
}
