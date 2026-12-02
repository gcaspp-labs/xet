import type { Page } from 'playwright'

/**
 * Retrato da estrutura de uma tela do legado: títulos, botões, campos (com
 * tipo, rótulo e opções de lista) e linhas de tabela. Serve à ferramenta de
 * mapa e à de caminhada. Não lê valor de campo: só a estrutura.
 */

export type Dump = {
  capturedAt: string
  withOptionLabels: boolean
  page: { url: string; title: string }
  frames: FrameDump[]
}

export type FrameDump = {
  url: string
  headings: string[]
  buttons: string[]
  controls: ControlDump[]
  rows: RowDump[]
  tables: { headers: string[] }[]
}

export type ControlDump = {
  tag: string
  type: string | undefined
  name: string | undefined
  id: string | undefined
  ariaLabel: string | undefined
  placeholder: string | undefined
  labelText: string | undefined
  /** Texto da célula à esquerda do controle, no caso de tabela de formulário. */
  cellLabel: string | undefined
  rowText: string | undefined
  disabled: boolean
  readOnly: boolean
  optionCount: number | undefined
  options: string[] | undefined
  href: string | undefined
  text: string | undefined
}

export type RowDump = {
  cells: string[]
  controls: { tag: string; type: string | undefined; name: string | undefined; labelText: string | undefined }[]
}

export async function capture(page: Page, withOptionLabels: boolean): Promise<Dump> {
  const frames: FrameDump[] = []
  for (const frame of page.frames()) {
    try {
      frames.push({ url: sanitizeUrl(frame.url()), ...(await frame.evaluate(dumpFrame, { withOptionLabels })) })
    } catch (error) {
      frames.push({
        url: sanitizeUrl(frame.url()),
        headings: [],
        buttons: [`[erro ao ler o frame: ${error instanceof Error ? error.message : 'desconhecido'}]`],
        controls: [],
        rows: [],
        tables: [],
      })
    }
  }
  return {
    capturedAt: new Date().toISOString(),
    withOptionLabels,
    page: { url: sanitizeUrl(page.url()), title: await page.title().catch(() => '') },
    frames,
  }
}

/**
 * Roda dentro da página. Não lê valor de campo nenhum: só a estrutura.
 * Opções de lista (que podem ter nome de pessoa) só entram com `withOptionLabels`.
 */
function dumpFrame({ withOptionLabels }: { withOptionLabels: boolean }): Omit<FrameDump, 'url'> {
  const MAX_TEXT = 200
  const clean = (value: string | null | undefined): string | undefined => {
    const text = (value ?? '').replace(/\s+/g, ' ').trim()
    return text === '' ? undefined : text.slice(0, MAX_TEXT)
  }
  const isVisible = (element: Element): boolean => {
    const rect = element.getBoundingClientRect()
    const style = window.getComputedStyle(element)
    return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none'
  }
  const labelledBy = (element: Element): string | undefined => {
    const ids = element.getAttribute('aria-labelledby')
    if (!ids) {
      return undefined
    }
    return clean(
      ids
        .split(/\s+/)
        .map((id) => document.getElementById(id)?.textContent ?? '')
        .join(' '),
    )
  }
  const labelFor = (element: Element): string | undefined => {
    const labels = (element as HTMLInputElement).labels
    if (labels && labels.length > 0) {
      return clean(labels[0]?.textContent)
    }
    const aria = element.getAttribute('aria-label')
    if (aria) {
      return clean(aria)
    }
    const referenced = labelledBy(element)
    if (referenced) {
      return referenced
    }
    const id = element.getAttribute('id')
    if (id) {
      const explicit = document.querySelector(`label[for="${CSS.escape(id)}"]`)
      if (explicit) {
        return clean(explicit.textContent)
      }
    }
    return undefined
  }
  const rowOf = (element: Element): HTMLTableRowElement | null => element.closest('tr')
  /** Rótulo na célula anterior da mesma linha (formulário em tabela da GeneXus). */
  const cellLabel = (element: Element): string | undefined => {
    const cell = element.closest('td, th')
    if (cell === null) {
      return undefined
    }
    const previous = cell.previousElementSibling
    return previous === null ? undefined : clean(previous.textContent)
  }
  const rowText = (element: Element): string | undefined => {
    const row = rowOf(element)
    if (!row) {
      return undefined
    }
    return clean(row.textContent)
  }

  const headings = Array.from(document.querySelectorAll('h1, h2, h3, h4, legend, caption'))
    .filter(isVisible)
    .map((element) => clean(element.textContent))
    .filter((text): text is string => text !== undefined)

  const buttons = Array.from(
    document.querySelectorAll('button, input[type="submit"], input[type="button"], a.botao, a.Button'),
  )
    .filter(isVisible)
    .map((element) =>
      clean(element.tagName.toLowerCase() === 'input' ? (element as HTMLInputElement).value : element.textContent),
    )
    .filter((text): text is string => text !== undefined)

  const controls: ControlDump[] = []
  for (const element of Array.from(document.querySelectorAll('input, select, textarea'))) {
    if (!isVisible(element)) {
      continue
    }
    const input = element as HTMLInputElement
    const tag = element.tagName.toLowerCase()
    const type = tag === 'input' ? (input.type || 'text') : undefined
    if (type === 'hidden') {
      continue
    }
    const optionElements = tag === 'select' ? Array.from((element as HTMLSelectElement).options) : []
    controls.push({
      tag,
      type,
      name: clean(input.name),
      id: clean(input.id),
      ariaLabel: clean(input.getAttribute('aria-label')),
      placeholder: clean(input.getAttribute('placeholder')),
      labelText: labelFor(element),
      cellLabel: cellLabel(element),
      rowText: rowText(element),
      disabled: input.disabled,
      readOnly: Boolean(input.readOnly),
      optionCount: tag === 'select' ? optionElements.length : undefined,
      options: tag === 'select' && withOptionLabels ? optionElements.map((option) => clean(option.text) ?? '') : undefined,
      href: undefined,
      text: undefined,
    })
  }

  const rows: RowDump[] = []
  for (const row of Array.from(document.querySelectorAll('tr'))) {
    if (!isVisible(row)) {
      continue
    }
    const controlsInRow = Array.from(row.querySelectorAll('input, select, textarea'))
      .filter((element) => isVisible(element))
      .filter((element) => (element as HTMLInputElement).type !== 'hidden')
    if (controlsInRow.length === 0) {
      continue
    }
    rows.push({
      cells: Array.from(row.cells)
        .slice(0, 4)
        .map((cell) => clean(cell.textContent) ?? ''),
      controls: controlsInRow.map((element) => ({
        tag: element.tagName.toLowerCase(),
        type: element.tagName.toLowerCase() === 'input' ? (element as HTMLInputElement).type : undefined,
        name: clean((element as HTMLInputElement).name),
        labelText: labelFor(element),
      })),
    })
  }

  const tables = Array.from(document.querySelectorAll('table'))
    .filter(isVisible)
    .slice(0, 10)
    .map((table) => ({
      headers: Array.from(table.querySelectorAll('th'))
        .filter(isVisible)
        .map((cell) => clean(cell.textContent) ?? ''),
    }))

  return { headings, buttons, controls, rows, tables }
}

export function sanitizeUrl(url: string): string {
  try {
    const parsed = new URL(url)
    parsed.search = ''
    parsed.hash = ''
    return parsed.toString()
  } catch {
    return url
  }
}

export function summarize(dump: Dump): string {
  const lines: string[] = []
  lines.push(`Página: ${dump.page.title} (${dump.page.url})`)
  for (const [index, frame] of dump.frames.entries()) {
    lines.push('')
    lines.push(`Frame ${index + 1}: ${frame.url}`)
    if (frame.headings.length > 0) {
      lines.push(`  Títulos: ${frame.headings.join(' | ')}`)
    }
    if (frame.buttons.length > 0) {
      lines.push(`  Botões: ${frame.buttons.join(' | ')}`)
    }
    for (const control of frame.controls) {
      const label =
        control.labelText ??
        control.cellLabel ??
        control.ariaLabel ??
        control.placeholder ??
        control.name ??
        control.id ??
        '?'
      const options = control.optionCount === undefined ? '' : `, ${control.optionCount} opções`
      lines.push(
        `  Campo "${label}": ${control.tag}${control.type === undefined ? '' : `[${control.type}]`}${options}` +
          `${control.disabled ? ' (desabilitado)' : ''}${control.readOnly ? ' (somente leitura)' : ''}`,
      )
    }
    for (const table of frame.tables) {
      if (table.headers.length > 0) {
        lines.push(`  Colunas: ${table.headers.join(' | ')}`)
      }
    }
  }
  return lines.join('\n')
}

export function stamp(): string {
  return new Date().toISOString().replace(/[:.]/g, '-')
}
