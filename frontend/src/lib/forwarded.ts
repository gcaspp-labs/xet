export type ForwardedState = {
  forwarded: boolean
  forwardedFrequently: boolean
}

const FORWARDED_LABEL = 'Encaminhada'
const FORWARDED_FREQUENTLY_LABEL = 'Encaminhada com frequência'

export function forwardedLabel(message: ForwardedState): string | null {
  if (!message.forwarded) return null
  return message.forwardedFrequently ? FORWARDED_FREQUENTLY_LABEL : FORWARDED_LABEL
}

export function groupForwardedLabel(messages: ForwardedState[]): string | null {
  if (messages.length === 0 || !messages.every((message) => message.forwarded)) return null
  return messages.every((message) => message.forwardedFrequently)
    ? FORWARDED_FREQUENTLY_LABEL
    : FORWARDED_LABEL
}
