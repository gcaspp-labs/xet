import { zodResolver } from '@hookform/resolvers/zod'
import { Building2, Plus } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { FormDialog } from '@/components/FormDialog'
import { PageContent, Topbar } from '@/components/Topbar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyMedia } from '@/components/ui/empty'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { type Sector, useSaveSector, useSaveSectorLegacy, useSectors } from '@/lib/admin'
import { useCurrentUser } from '@/lib/auth'
import { connectionLabels, formatPhone } from '@/lib/format'

const schema = z.object({
  name: z.string().trim().min(1, 'Informe o nome do setor.'),
  email: z
    .string()
    .trim()
    .refine((value) => value === '' || z.email().safeParse(value).success, {
      error: 'Informe um e-mail válido.',
    }),
  legacySector: z.string(),
})

type FormValues = z.input<typeof schema>

function SectorSheet({
  sector,
  canEditAll,
  open,
  onOpenChange,
}: {
  sector: Sector | null
  canEditAll: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const save = useSaveSector()
  const saveLegacy = useSaveSectorLegacy()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: sector?.name ?? '',
      email: sector?.email ?? '',
      legacySector: sector?.legacySector ?? '',
    },
  })

  const onSubmit = handleSubmit((values) => {
    const onSuccess = () => {
      toast.success('Setor salvo')
      onOpenChange(false)
    }
    if (!canEditAll && sector) {
      saveLegacy.mutate({ id: sector.id, legacySector: values.legacySector }, { onSuccess })
      return
    }
    save.mutate({ id: sector?.id, ...values }, { onSuccess })
  })

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={sector ? 'Editar setor' : 'Novo setor'}
      submitLabel={sector ? 'Salvar' : 'Cadastrar setor'}
      pending={canEditAll ? save.isPending : saveLegacy.isPending}
      error={canEditAll ? save.error?.message : saveLegacy.error?.message}
      onSubmit={onSubmit}
    >
      <Field data-invalid={!!errors.name}>
        <FieldLabel htmlFor="sector-name">Nome</FieldLabel>
        <Input
          id="sector-name"
          aria-invalid={!!errors.name}
          disabled={!canEditAll}
          {...register('name')}
        />
        {!canEditAll && (
          <FieldDescription>Só o administrador altera o nome do setor.</FieldDescription>
        )}
        <FieldError errors={[errors.name]} />
      </Field>
      <Field data-invalid={!!errors.email}>
        <FieldLabel htmlFor="sector-email">E-mail</FieldLabel>
        <Input
          id="sector-email"
          type="email"
          aria-invalid={!!errors.email}
          disabled={!canEditAll}
          {...register('email')}
        />
        <FieldDescription>Opcional. E-mail universal do setor.</FieldDescription>
        <FieldError errors={[errors.email]} />
      </Field>

      <Field data-invalid={!!errors.legacySector}>
        <FieldLabel htmlFor="sector-legacy">Setor no legado</FieldLabel>
        <Input
          id="sector-legacy"
          className="max-w-[260px]"
          aria-invalid={!!errors.legacySector}
          {...register('legacySector')}
        />
        <FieldDescription>
          Opcional. Setor correspondente no legado; o robô preenche o campo Setor.
        </FieldDescription>
        <FieldError errors={[errors.legacySector]} />
      </Field>
    </FormDialog>
  )
}

export default function SectorsPage() {
  const { data: user } = useCurrentUser()
  const canEditAll = user?.role === 'admin'
  const { data: sectors, isPending } = useSectors()
  const [editing, setEditing] = useState<Sector | null>(null)
  const [open, setOpen] = useState(false)
  const [sheetKey, setSheetKey] = useState(0)

  const openSheet = (sector: Sector | null) => {
    setEditing(sector)
    setSheetKey((key) => key + 1)
    setOpen(true)
  }

  return (
    <>
      <Topbar
        breadcrumb="Cadastro"
        title="Setores"
        action={
          canEditAll && (
            <Button onClick={() => openSheet(null)}>
              <Plus strokeWidth={1.7} aria-hidden />
              Novo setor
            </Button>
          )
        }
      />
      <PageContent>
        <Card>
          {sectors && sectors.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Setor</TableHead>
                  <TableHead>E-mail</TableHead>
                  <TableHead>Número</TableHead>
                  <TableHead>Conexão</TableHead>
                  <TableHead className="w-0">
                    <span className="sr-only">Ações</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sectors.map((sector) => {
                  const connection = connectionLabels[sector.connectionStatus]
                  return (
                    <TableRow key={sector.id}>
                      <TableCell>
                        <p className="body-strong">{sector.name}</p>
                        {sector.legacySector && (
                          <p className="caption text-ink-soft">No legado: {sector.legacySector}</p>
                        )}
                      </TableCell>
                      <TableCell
                        className={
                          sector.email
                            ? 'min-w-40 whitespace-normal wrap-anywhere'
                            : 'text-muted-foreground'
                        }
                      >
                        {sector.email ?? '—'}
                      </TableCell>
                      <TableCell className={sector.phone ? 'mono-num' : 'text-muted-foreground'}>
                        {sector.phone ? formatPhone(sector.phone) : 'Não conectado'}
                      </TableCell>
                      <TableCell>
                        <Badge tone={connection.tone}>{connection.label}</Badge>
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Editar ${sector.name}`}
                          onClick={() => openSheet(sector)}
                        >
                          Editar
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          ) : (
            !isPending && (
              <Empty>
                <EmptyMedia>
                  <Building2 strokeWidth={1.7} aria-hidden />
                </EmptyMedia>
                <EmptyDescription>Nenhum setor cadastrado.</EmptyDescription>
              </Empty>
            )
          )}
        </Card>
      </PageContent>
      <SectorSheet
        key={sheetKey}
        sector={editing}
        canEditAll={canEditAll}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  )
}
