export type ForwardedState = {
  forwarded: boolean
  forwardedFrequently: boolean
}

export function forwardedLabel(message: ForwardedState): string | null {
  if (!message.forwarded) return null
  return message.forwardedFrequently ? 'Encaminhada com frequência' : 'Encaminhada'
}

export function groupForwardedLabel(messages: ForwardedState[]): string | null {
  if (messages.length === 0 || !messages.every((message) => message.forwarded)) return null
  return messages.every((message) => message.forwardedFrequently)
    ? 'Encaminhada com frequência'
    : 'Encaminhada'
}
