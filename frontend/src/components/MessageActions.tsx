import { useRef, useState } from 'react'
import {
  CircleAlert,
  CornerUpLeft,
  EllipsisVertical,
  MoreHorizontal,
  PencilLine,
  Trash2,
} from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ApiError } from '@/lib/api'
import {
  type Message,
  type MessageChanges,
  messageMenuId,
  newRequestId,
  useDeleteMessage,
  useLiveMessageChanges,
} from '@/lib/conversation'
import { cn } from '@/lib/utils'

function MenuItems({
  changes,
  onReply,
  onEdit,
  onDelete,
}: {
  changes: MessageChanges | null
  onReply?: () => void
  onEdit?: () => void
  onDelete?: () => void
}) {
  const actions = changes && (changes.edit || changes.deleteForEveryone || changes.deleteForMe)
  return (
    <>
      {onReply && (
        <DropdownMenuItem onClick={onReply}>
          <CornerUpLeft strokeWidth={1.7} aria-hidden />
          Responder
        </DropdownMenuItem>
      )}
      {changes?.edit && onEdit && (
        <DropdownMenuItem onClick={onEdit}>
          <PencilLine strokeWidth={1.7} aria-hidden />
          Editar
        </DropdownMenuItem>
      )}
      {changes && (changes.deleteForEveryone || changes.deleteForMe) && onDelete && (
        <DropdownMenuItem variant="destructive" onClick={onDelete}>
          <Trash2 strokeWidth={1.7} aria-hidden />
          Excluir
        </DropdownMenuItem>
      )}
      {changes?.note && (
        <>
          {(actions || onReply) && <DropdownMenuSeparator />}
          <DropdownMenuGroup>
            <DropdownMenuLabel className="max-w-64 whitespace-normal normal-case">
              {changes.note}
            </DropdownMenuLabel>
          </DropdownMenuGroup>
        </>
      )}
    </>
  )
}

export function MessageMenu({
  message,
  onReply,
  onEdit,
  onDelete,
  triggerClassName,
  visibilityClassName = 'group-hover/msg:opacity-100',
  horizontal = false,
}: {
  message: Message
  onReply?: () => void
  onEdit?: () => void
  onDelete?: () => void
  triggerClassName?: string
  visibilityClassName?: string
  horizontal?: boolean
}) {
  const [open, setOpen] = useState(false)
  const changes = useLiveMessageChanges(message, open)
  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        render={
          <Button
            id={messageMenuId(message.id)}
            variant="ghost"
            size="icon"
            aria-label="Ações da mensagem"
            className={cn(
              'rounded-full opacity-0 focus-visible:opacity-100',
              visibilityClassName,
              triggerClassName,
              open && 'opacity-100',
            )}
          />
        }
      >
        {horizontal ? (
          <MoreHorizontal strokeWidth={1.7} aria-hidden />
        ) : (
          <EllipsisVertical strokeWidth={1.7} aria-hidden />
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        <MenuItems changes={changes} onReply={onReply} onEdit={onEdit} onDelete={onDelete} />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function DeleteMessageDialog({
  message,
  ticketId,
  onClose,
  onDeleteLocal,
}: {
  message: Message
  ticketId: number
  onClose: () => void
  onDeleteLocal?: () => void
}) {
  const remove = useDeleteMessage(ticketId)
  const requestIds = useRef<Record<string, string>>({})
  const changes = useLiveMessageChanges(message, true)
  const offerDeleteForEveryone =
    !!changes && !onDeleteLocal && message.status !== 'failed' && changes.deleteForMe

  const confirm = (scope: 'everyone' | 'local') => {
    if (onDeleteLocal) {
      onDeleteLocal()
      onClose()
      return
    }
    if (remove.isPending) return
    requestIds.current[scope] ??= newRequestId()
    remove.mutate(
      { messageId: message.id, requestId: requestIds.current[scope], scope },
      {
        onSuccess: onClose,
        onError: (error) => {
          if (error instanceof ApiError) delete requestIds.current[scope]
        },
      },
    )
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !remove.isPending) onClose()
      }}
    >
      <DialogContent
        finalFocus={() => document.getElementById(messageMenuId(message.id))}
        showCloseButton={!remove.isPending}
      >
        <DialogHeader>
          <DialogTitle>Excluir mensagem</DialogTitle>
          <DialogDescription>
            {onDeleteLocal
              ? 'Esta mensagem não chegou ao servidor. Excluir para mim apaga o registro guardado neste navegador.'
              : 'Escolha como deseja excluir esta mensagem.'}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3 overflow-y-auto p-5 text-sm">
          {remove.error && (
            <Alert variant="warning">
              <CircleAlert strokeWidth={1.7} aria-hidden />
              <AlertDescription>{remove.error.message}</AlertDescription>
            </Alert>
          )}
          {changes?.deleteForEveryone ? (
            <p>
              <strong>Para todos:</strong> solicita a exclusão da mensagem no WhatsApp.
            </p>
          ) : (
            <p className="text-ink-soft">
              {changes?.note ?? 'O prazo para excluir para todos terminou.'}
            </p>
          )}
          {onDeleteLocal ? (
            <p>
              <strong>Para mim:</strong> apaga o texto, o arquivo ou o áudio guardado neste
              navegador. A mensagem nunca foi enviada ao cliente.
            </p>
          ) : (
            <p>
              <strong>Para mim:</strong> oculta a mensagem para todo o setor no XET. O registro
              permanece em Atendimentos e pode continuar nos celulares e outros dispositivos.
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" disabled={remove.isPending} onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="outline"
            disabled={remove.isPending || !changes?.deleteForMe}
            onClick={() => confirm('local')}
          >
            {remove.isPending && remove.variables?.scope === 'local'
              ? 'Excluindo…'
              : 'Excluir para mim'}
          </Button>
          {offerDeleteForEveryone && (
            <Button
              variant="destructive"
              disabled={remove.isPending || !changes?.deleteForEveryone}
              onClick={() => confirm('everyone')}
            >
              {remove.isPending && remove.variables?.scope === 'everyone'
                ? 'Excluindo…'
                : 'Excluir para todos'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
