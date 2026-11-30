import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { buttonVariants } from '@/components/ui/button'

// Topbar do design system: voltar, breadcrumb, título e no máximo uma ação primária.
export function Topbar({
  breadcrumb,
  title,
  back,
  action,
  wrapTitle = false,
  subtitle,
  avatar,
}: {
  back?: { to: string; label: string; state?: unknown }
  breadcrumb?: string
  title: string
  action?: ReactNode
  wrapTitle?: boolean
  // Linha abaixo do título (telefone do cliente no chamado).
  subtitle?: ReactNode
  // Foto do contato à esquerda do nome, no cabeçalho do chamado (spec #482).
  avatar?: ReactNode
}) {
  return (
    <header className="sticky top-(--header-height) z-10 border-b border-line-soft bg-background">
      <div className="mx-auto flex max-w-(--content-max) flex-wrap items-center gap-3 px-4 py-3 md:px-[30px]">
        {back && (
          <Link
            to={back.to}
            state={back.state}
            aria-label={back.label}
            className={buttonVariants({ variant: 'ghost', size: 'icon' })}
          >
            <ArrowLeft strokeWidth={1.7} aria-hidden />
          </Link>
        )}
        {avatar}
        <div
          className={
            wrapTitle
              ? 'min-w-0 flex-1 basis-48 scaled-text:basis-64'
              : 'min-w-0 flex-1 scaled-text:basis-64'
          }
        >
          {breadcrumb && <p className="caption text-ink-faint">{breadcrumb}</p>}
          <h1 className={wrapTitle ? 'title-page break-words' : 'title-page truncate'}>{title}</h1>
          {subtitle}
        </div>
        {action}
      </div>
    </header>
  )
}

// Conteúdo da página: largura máxima content-max, padding space-30 no desktop e space-16 no celular.
export function PageContent({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-(--content-max) flex-col gap-4 px-4 py-4 md:px-[30px] md:py-[30px]">
      {children}
    </div>
  )
}
