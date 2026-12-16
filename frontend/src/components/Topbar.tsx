import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

// Linha do título (title-page: 19px × 1,5 × escala do texto). O voltar, o avatar e a ação
// ficam centrados nela, sem aumentar a altura do cabeçalho; o conteúdo começa 16px depois.
const titleLine = 'md:h-[calc(19px*1.5*var(--text-scale))] scaled-text:h-auto'

export function Topbar({
  title,
  back,
  action,
  wrapTitle = false,
  subtitle,
  avatar,
}: {
  back?: { to: string; label: string; state?: unknown }
  title: string
  action?: ReactNode
  wrapTitle?: boolean
  subtitle?: ReactNode
  avatar?: ReactNode
}) {
  return (
    <header className="shrink-0 bg-background">
      <div className="mx-auto flex max-w-(--content-max) flex-wrap items-start gap-3 px-4 pt-4 pb-4 md:px-[30px] md:pt-[30px]">
        {back && (
          <div className={cn('flex shrink-0 items-center', titleLine)}>
            <Link
              to={back.to}
              state={back.state}
              aria-label={back.label}
              className={buttonVariants({ variant: 'ghost', size: 'icon' })}
            >
              <ArrowLeft strokeWidth={1.7} aria-hidden />
            </Link>
          </div>
        )}
        {avatar && <div className={cn('flex shrink-0 items-center', titleLine)}>{avatar}</div>}
        <div
          className={
            wrapTitle
              ? 'min-w-0 flex-1 basis-48 scaled-text:basis-64'
              : 'min-w-0 flex-1 scaled-text:basis-64'
          }
        >
          <h1 className={wrapTitle ? 'title-page break-words' : 'title-page truncate'}>{title}</h1>
          {subtitle}
        </div>
        {action && (
          <div
            className={cn(
              'ml-auto flex max-w-full shrink-0 items-center justify-end gap-2',
              titleLine,
            )}
          >
            {action}
          </div>
        )}
      </div>
    </header>
  )
}

export function PageContent({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-(--content-max) flex-col gap-4 px-4 pb-4 md:px-[30px] md:pb-[30px]">
      {children}
    </div>
  )
}
