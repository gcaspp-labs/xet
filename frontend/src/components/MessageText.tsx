import { Fragment } from 'react'
import { parseMessageText, type TextPart } from '@/lib/message-text'

const markerTag = { bold: 'strong', italic: 'em', strike: 's' } as const

function Parts({ parts }: { parts: TextPart[] }) {
  return (
    <>
      {parts.map((part, index) => {
        switch (part.kind) {
          case 'text':
            return <Fragment key={index}>{part.text}</Fragment>
          case 'link':
            return (
              <a
                key={index}
                href={part.href}
                {...(part.href.startsWith('mailto:')
                  ? {}
                  : { target: '_blank', rel: 'noopener noreferrer' })}
                className="underline underline-offset-2 [overflow-wrap:anywhere] hover:no-underline"
                onClick={(event) => event.stopPropagation()}
              >
                {part.label}
              </a>
            )
          case 'bold':
          case 'italic':
          case 'strike': {
            const Tag = markerTag[part.kind]
            return (
              <Tag key={index}>
                <Parts parts={part.parts} />
              </Tag>
            )
          }
          case 'code':
            return (
              <code key={index} className="[font-family:var(--font-mono)]">
                {part.text}
              </code>
            )
          case 'codeBlock':
            return (
              <code key={index} className="block [font-family:var(--font-mono)]">
                {part.text}
              </code>
            )
        }
      })}
    </>
  )
}

export function MessageText({ text }: { text: string }) {
  return <Parts parts={parseMessageText(text)} />
}
