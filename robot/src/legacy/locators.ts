import type { Locator, Page } from 'playwright'

const MAX_LABEL_CANDIDATES = 30

/**
 * Onde a tela de login mostra o motivo da recusa: o alerta da página ou o
 * visualizador de erros da GeneXus.
 */
export const LOGIN_MESSAGE_SELECTOR = '[role="alert"], #gxErrorViewer, .gx_ev, .ErrorViewer'

/**
 * Busca de controles na tela do legado. A GeneXus não usa formulário padrão em
 * tudo: o rótulo às vezes é a célula ao lado do campo, e o menu é texto
 * clicável. Estes ajudantes aceitam os dois formatos e sempre preferem o que
 * está visível.
 */

/** Primeiro controle visível que casa com um dos rótulos, por `label`. */
export async function firstExisting(page: Page, labels: readonly string[]): Promise<Locator | undefined> {
  for (const label of labels) {
    const byLabel = page.getByLabel(label, { exact: false })
    if ((await byLabel.count()) > 0) {
      return byLabel.first()
    }
  }
  // Formulário em tabela: o rótulo é o texto da célula anterior.
  for (const label of labels) {
    const nodes = page.getByText(new RegExp(`^\\s*${escapeRegExp(label)}\\s*:?\\s*$`, 'i'))
    const count = Math.min(await nodes.count(), MAX_LABEL_CANDIDATES)
    for (let index = 0; index < count; index += 1) {
      const node = nodes.nth(index)
      const row = node.locator('xpath=ancestor::tr[1]')
      const scope = (await row.count()) > 0 ? row : node.locator('xpath=..')
      const control = await firstVisible(scope.locator('input:not([type="hidden"]), select, textarea'))
      if (control !== undefined) {
        return control
      }
    }
  }
  return undefined
}

/** Primeiro controle visível com o texto exato do item de menu. */
export async function findVisibleTextControl(page: Page, labels: readonly string[]): Promise<Locator | undefined> {
  for (const label of labels) {
    const exact = new RegExp(`^\\s*${escapeRegExp(label)}\\s*$`, 'i')
    for (const role of ['menuitem', 'link', 'button'] as const) {
      const byRole = await firstVisible(page.getByRole(role, { name: exact }))
      if (byRole !== undefined) {
        return byRole
      }
    }
    const byText = await firstVisible(page.getByText(exact))
    if (byText !== undefined) {
      return byText
    }
  }
  return undefined
}

export async function firstVisible(locator: Locator, limit = 30): Promise<Locator | undefined> {
  const count = Math.min(await locator.count(), limit)
  for (let index = 0; index < count; index += 1) {
    const item = locator.nth(index)
    if (await isVisible(item)) {
      return item
    }
  }
  return undefined
}

/** Texto visível na página, sem pegar o body inteiro por engano. */
export async function firstVisibleText(page: Page, text: RegExp): Promise<Locator | undefined> {
  const candidates = page.getByText(text)
  const count = Math.min(await candidates.count(), 30)
  for (let index = 0; index < count; index += 1) {
    const item = candidates.nth(index)
    if (!(await isVisible(item))) {
      continue
    }
    const tag = await item.evaluate((element) => element.tagName.toLowerCase()).catch(() => '')
    if (tag === 'html' || tag === 'body') {
      continue
    }
    return item
  }
  return undefined
}

/** O texto do primeiro elemento visível do seletor, sem espaços nas pontas; vazio vira `undefined`. */
export async function visibleTextOf(page: Page, selector: string): Promise<string | undefined> {
  const found = await firstVisible(page.locator(selector))
  if (found === undefined) {
    return undefined
  }
  const text = (await found.innerText().catch(() => '')).trim()
  return text === '' ? undefined : text
}

export async function isVisible(locator: Locator): Promise<boolean> {
  return locator.isVisible().catch(() => false)
}

/**
 * Repete `check` até ela devolver `true` ou o tempo acabar. Com um `signal`, a
 * espera para na hora quando o sinal é abortado (devolve `false`), sem
 * continuar consultando até o tempo limite.
 */
export async function waitUntil(
  check: () => Promise<boolean>,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<boolean> {
  const deadline = Date.now() + timeoutMs
  for (;;) {
    if (signal?.aborted === true) {
      return false
    }
    if (await check()) {
      return true
    }
    // `check` pode demorar: reavalia o abort antes de dormir de novo.
    if (Boolean(signal?.aborted)) {
      return false
    }
    if (Date.now() >= deadline) {
      return false
    }
    await delay(150, signal)
  }
}

/** Espera `ms`, voltando mais cedo se o sinal for abortado. */
export function delay(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted === true) {
    return Promise.resolve()
  }
  return new Promise((resolve) => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const done = (): void => {
      if (timer !== undefined) {
        clearTimeout(timer)
      }
      signal?.removeEventListener('abort', done)
      resolve()
    }
    timer = setTimeout(done, ms)
    signal?.addEventListener('abort', done, { once: true })
    // Abortou entre a checagem de cima e o registro do ouvinte: o evento não
    // seria disparado de novo, então fecha agora.
    if (Boolean(signal?.aborted)) {
      done()
    }
  })
}

/** Repete a checagem até ela devolver um valor ou o tempo acabar. */
export async function waitUntilValue<T>(
  check: () => Promise<T | undefined>,
  timeoutMs: number,
  fallback: T,
): Promise<T> {
  const deadline = Date.now() + timeoutMs
  for (;;) {
    const value = await check()
    if (value !== undefined) {
      return value
    }
    if (Date.now() >= deadline) {
      return fallback
    }
    await new Promise((resolve) => setTimeout(resolve, 150))
  }
}

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
