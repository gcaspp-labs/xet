import { CircleCheck, MessageSquare, Mic, Tag } from 'lucide-react'
import type { HistoryMatch } from '@/lib/conversation'
import { normalizeSearch } from '@/lib/format'
import { cn } from '@/lib/utils'

// Onde o termo está no trecho, sem diferenciar maiúscula nem acento, com a posição de
// volta no texto original (que tem acentos). Serve para destacar o que a busca achou.
function findTerm(text: string, term: string) {
  const wanted = normalizeSearch(term.trim())
  if (!wanted) return null
  const origin: number[] = []
  let folded = ''
  for (let i = 0; i < text.length; i++) {
    const letter = normalizeSearch(text[i])
    for (let j = 0; j < letter.length; j++) origin.push(i)
    folded += letter
  }
  const start = folded.indexOf(wanted)
  if (start < 0) return null
  return { start: origin[start], end: origin[start + wanted.length - 1] + 1 }
}

// O termo destacado dentro do trecho que o backend devolveu.
export function Highlighted({ text, term }: { text: string; term: string }) {
  const found = findTerm(text, term)
  if (!found) return <>{text}</>
  return (
    <>
      {text.slice(0, found.start)}
      <mark className="rounded-(--radius-6) bg-warning-soft px-0.5 font-medium text-warning-ink">
        {text.slice(found.start, found.end)}
      </mark>
      {text.slice(found.end)}
    </>
  )
}

const matchLabels: Record<HistoryMatch['field'], { label: string; Icon: typeof Tag }> = {
  message: { label: 'Mensagem', Icon: MessageSquare },
  transcription: { label: 'Transcrição', Icon: Mic },
  subject: { label: 'Assunto', Icon: Tag },
  resolution: { label: 'Resolução', Icon: CircleCheck },
}

// O achado da busca numa linha: a origem e o trecho, cortado em duas linhas. A mensagem
// vai entre aspas; transcrição, assunto e resolução, não. O mesmo componente serve ao
// Histórico do contato e à lista de Atendimentos.
export function MatchLine({
  match,
  term,
  className,
}: {
  match: HistoryMatch
  term: string
  className?: string
}) {
  const { label, Icon } = matchLabels[match.field]
  return (
    <p className={cn('caption flex items-start gap-1.5 text-ink', className)}>
      <Icon strokeWidth={1.7} aria-hidden className="mt-0.5 size-[13px] shrink-0 text-ink-faint" />
      <span className="line-clamp-2">
        <span className="font-medium text-ink-soft">{label}: </span>
        {match.field === 'message' && '“'}
        <Highlighted text={match.excerpt} term={term} />
        {match.field === 'message' && '”'}
      </span>
    </p>
  )
}
