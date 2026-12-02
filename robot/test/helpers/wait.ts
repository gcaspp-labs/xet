import assert from 'node:assert/strict'

/** Espera uma condição virar verdadeira, sem dormir um tempo fixo. */
export async function waitFor(
  predicate: () => boolean,
  message: string,
  timeoutMs = 3_000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (!predicate()) {
    if (Date.now() > deadline) {
      assert.fail(`tempo esgotado esperando: ${message}`)
    }
    await new Promise((resolve) => setTimeout(resolve, 5))
  }
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
