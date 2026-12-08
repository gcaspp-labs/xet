import { ChevronDown, CircleAlert, SearchX } from 'lucide-react'
import { useEffect, useState } from 'react'
import { SearchBox } from '@/components/SearchBox'
import { TicketHistoryList } from '@/components/TicketHistory'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyMedia } from '@/components/ui/empty'
import { useContactHistoryPages, type TicketDetail } from '@/lib/conversation'

const searchDelay = 250

export function ContactHistoryTab({ ticket }: { ticket: TicketDetail }) {
  const [term, setTerm] = useState('')
  const [search, setSearch] = useState('')
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(term.trim()), searchDelay)
    return () => window.clearTimeout(timer)
  }, [term])
  const active = search.length >= 2 ? search : ''
  const history = useContactHistoryPages(ticket.contact.id, active)
  const pages = history.data?.pages ?? []
  const entries = pages.flatMap((page) => page.items)
  const total = pages[0]?.total ?? 0
  const clear = () => {
    setTerm('')
    setSearch('')
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <SearchBox
        value={term}
        onChange={setTerm}
        onClear={clear}
        label="Buscar no histórico do contato"
        placeholder="Buscar no histórico"
        className="max-w-none"
      />

      <p
        className={`caption -mt-1 text-ink-soft ${active && total > 0 ? '' : 'sr-only'}`}
        aria-live="polite"
      >
        {active && total > 0 && (
          <>
            {total === 1 ? '1 chamado' : `${total} chamados`} com{' '}
            <strong className="font-medium text-ink">“{active}”</strong>
          </>
        )}
      </p>
      {!active && total === 1 && entries[0]?.id === ticket.id && (
        <p className="caption -mt-1 text-ink-soft">
          Primeiro chamado deste contato. O histórico começa aqui.
        </p>
      )}
      {history.error && (
        <Alert variant="warning">
          <CircleAlert strokeWidth={1.7} aria-hidden />
          <AlertDescription>{history.error.message}</AlertDescription>
        </Alert>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {!history.data && !history.error && (
          <p className="caption text-ink-soft">Carregando histórico...</p>
        )}
        {history.data &&
          (active && total === 0 ? (
            <Empty>
              <EmptyMedia>
                <SearchX strokeWidth={1.7} aria-hidden />
              </EmptyMedia>
              <EmptyDescription>
                <span className="body-strong block text-ink">Nenhum chamado com “{active}”</span>A
                busca olha as mensagens, as transcrições dos áudios, as legendas, o assunto e a
                resolução deste contato.
              </EmptyDescription>
              <Button variant="outline" size="sm" onClick={clear}>
                Limpar busca
              </Button>
            </Empty>
          ) : (
            <>
              <TicketHistoryList
                label="Chamados do contato"
                entries={entries}
                currentTicketId={ticket.id}
                highlight={active}
              />
              {history.hasNextPage && (
                <div className="flex justify-center pt-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={history.isFetchingNextPage}
                    onClick={() => void history.fetchNextPage()}
                  >
                    Carregar mais
                    <ChevronDown strokeWidth={1.7} aria-hidden />
                  </Button>
                </div>
              )}
            </>
          ))}
      </div>
    </div>
  )
}
