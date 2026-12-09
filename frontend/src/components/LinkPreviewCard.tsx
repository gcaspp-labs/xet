import type { MessagePreview } from '@/lib/conversation'

function domainOf(url: string) {
  try {
    return new URL(url).host.replace(/^www\./i, '')
  } catch {
    return ''
  }
}

export function LinkPreviewCard({ preview }: { preview: MessagePreview }) {
  if (!/^https?:\/\//i.test(preview.url)) {
    return null
  }
  const domain = domainOf(preview.url)
  return (
    <a
      href={preview.url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={preview.title}
      onClick={(event) => event.stopPropagation()}
      className="group/card flex w-full flex-col overflow-hidden rounded-(--radius-8) border border-line bg-muted text-foreground transition-colors hover:border-ink-faint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <span aria-hidden className="contents">
        {preview.thumbnailMediaId !== null && (
          <img
            src={`/api/media/${preview.thumbnailMediaId}`}
            alt=""
            className="h-40 w-full shrink-0 border-b border-line-soft object-cover"
          />
        )}
        <span className="flex min-w-0 flex-1 flex-col gap-0.5 px-3 py-2">
          <span className="body-strong line-clamp-2 break-words group-hover/card:underline group-hover/card:underline-offset-2">
            {preview.title}
          </span>
          {preview.description && (
            <span className="caption line-clamp-2 break-words text-ink-soft">
              {preview.description}
            </span>
          )}
          {domain && <span className="caption mt-0.5 truncate text-ink-faint">{domain}</span>}
        </span>
      </span>
    </a>
  )
}
