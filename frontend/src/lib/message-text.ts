export type TextPart =
  | { kind: 'text'; text: string }
  | { kind: 'link'; href: string; label: string }
  | { kind: 'bold'; parts: TextPart[] }
  | { kind: 'italic'; parts: TextPart[] }
  | { kind: 'strike'; parts: TextPart[] }
  | { kind: 'code'; text: string }
  | { kind: 'codeBlock'; text: string }

const tokenPattern =
  /(?:(?<![\w@])https?:\/\/[^\s<>"'`]+)|(?:(?<![\w@.\/-])www\.[^\s<>"'`]+)|(?:(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,})/giy

function trimTrailing(candidate: string) {
  let end = candidate.length
  while (end > 0) {
    const last = candidate[end - 1]
    if ('.,;:!?'.includes(last)) {
      end -= 1
      continue
    }
    if (last === ')') {
      const inside = candidate.slice(0, end)
      const opened = inside.split('(').length - 1
      const closed = inside.split(')').length - 1
      if (closed > opened) {
        end -= 1
        continue
      }
    }
    break
  }
  return candidate.slice(0, end)
}

function linkOf(token: string): { href: string; label: string } | null {
  if (!/^https?:\/\//i.test(token) && !/^www\./i.test(token)) {
    return { href: `mailto:${token}`, label: token }
  }
  const href = /^https?:\/\//i.test(token) ? token : `https://${token}`
  const address = href.replace(/^https?:\/\//i, '')
  if (!/[A-Za-z0-9]/.test(address)) {
    return null
  }
  return { href, label: token }
}

function linkAt(text: string, index: number) {
  tokenPattern.lastIndex = index
  const match = tokenPattern.exec(text)
  if (!match || match.index !== index) {
    return null
  }
  const token = trimTrailing(match[0])
  const link = linkOf(token)
  if (!link) {
    return null
  }
  return { ...link, length: token.length }
}

const markers = { '*': 'bold', _: 'italic', '~': 'strike' } as const

const FORMAT_LIMIT = 2000

const wordChar = /[\p{L}\p{N}]/u

function isWordChar(char: string | undefined) {
  return char !== undefined && wordChar.test(char)
}

function closeOf(text: string, open: number, marker: string) {
  const first = open + 1
  if (first >= text.length || /\s/.test(text[first])) {
    return -1
  }
  for (let index = first + 1; index < text.length; index += 1) {
    const char = text[index]
    if (char === '\n') {
      return -1
    }
    if (char !== marker) {
      continue
    }
    if (/\s/.test(text[index - 1]) || isWordChar(text[index + 1])) {
      continue
    }
    return index
  }
  return -1
}

export function parseMessageText(text: string): TextPart[] {
  const parts: TextPart[] = []
  let plain = ''
  let index = 0
  let lineStart = 0
  let lineEnd = text.indexOf('\n')
  if (lineEnd === -1) {
    lineEnd = text.length
  }
  let longLine = lineEnd - lineStart > FORMAT_LIMIT
  const flush = () => {
    if (plain) {
      parts.push({ kind: 'text', text: plain })
      plain = ''
    }
  }
  while (index < text.length) {
    if (index > lineEnd) {
      lineStart = text.lastIndexOf('\n', index - 1) + 1
      const next = text.indexOf('\n', index)
      lineEnd = next === -1 ? text.length : next
      longLine = lineEnd - lineStart > FORMAT_LIMIT
    }
    const formatting = !longLine
    if (formatting && text.startsWith('```', index)) {
      const end = text.indexOf('```', index + 3)
      if (end > index + 3) {
        flush()
        parts.push({ kind: 'codeBlock', text: text.slice(index + 3, end) })
        index = end + 3
        continue
      }
    }
    if (formatting && text[index] === '`') {
      const end = text.indexOf('`', index + 1)
      if (end > index + 1 && !text.slice(index + 1, end).includes('\n')) {
        flush()
        parts.push({ kind: 'code', text: text.slice(index + 1, end) })
        index = end + 1
        continue
      }
    }
    const kind = markers[text[index] as keyof typeof markers]
    if (formatting && kind && !isWordChar(text[index - 1])) {
      const end = closeOf(text, index, text[index])
      if (end !== -1) {
        flush()
        parts.push({ kind, parts: parseMessageText(text.slice(index + 1, end)) })
        index = end + 1
        continue
      }
    }
    const link = linkAt(text, index)
    if (link) {
      flush()
      parts.push({ kind: 'link', href: link.href, label: link.label })
      index += link.length
      continue
    }
    plain += text[index]
    index += 1
  }
  flush()
  return parts
}
