import type { Dialog, Frame, Locator, Page } from 'playwright'
import { LegacyError } from './adapter.js'
import {
  escapeRegExp,
  findVisibleTextControl,
  firstExisting,
  firstVisible,
  firstVisibleText,
  isVisible,
  LOGIN_MESSAGE_SELECTOR,
  visibleTextOf,
  waitUntil,
  waitUntilValue,
} from './locators.js'
import type { Logger } from '../log.js'

/**
 * O caminho até o Cadastro de Atendimentos do legado, como uma pessoa faria:
 * página inicial, login (só quando a tela pede), aviso de aniversariante
 * (fechado só quando aparece), Movimento → Atendimentos → Técnicos e o "+".
 *
 * Fica num módulo próprio porque o adaptador e a ferramenta de mapa percorrem
 * exatamente o mesmo caminho; os rótulos abaixo são a única parte específica
 * da tela.
 */

export const NAV = {
  login: {
    password: 'input[type="password"]',
    userLabels: ['Usuário', 'Usuario', 'Login'],
    /** Botão CONFIRMAR da tela real (imagem sem texto). */
    submitSelector: 'input[type="image"]#IMAGE2',
    submitNames: /entrar|acessar|login|confirmar/i,
  },
  /** Aviso de aniversariante do dia, que às vezes cobre a página depois do login. */
  notice: {
    text: /aniversariante|aniversário|parab[ée]ns/i,
    closeNames: /fechar|ok|×|✕/i,
  },
  /** Menu até a página de Técnicos, onde fica a lista e o botão "+". */
  menu: {
    movement: ['Movimento', 'Movimentos'],
    tickets: ['Atendimentos'],
    technicians: ['Técnicos', 'Tecnicos'],
  },
  registration: {
    /** Texto que só existe no Cadastro de Atendimentos. */
    heading: /Cadastro de Atendimentos/i,
    /** Nome acessível do botão de incluir (na tela real, "Inserir"). */
    addAccessibleNames: ['Inserir', 'Incluir', 'Novo', 'Adicionar'],
  },
} as const

const ENTRY_TIMEOUT_MS = 15_000
const NOTICE_TIMEOUT_MS = 5_000
const MENU_HOVER_TIMEOUT_MS = 1_500
const MENU_CLICK_TIMEOUT_MS = 10_000
const NAVIGATION_TIMEOUT_MS = 30_000
const LOGIN_TIMEOUT_MS = 20_000
/** Depois que o legado devolve a tela de login, quanto esperar a mensagem desenhar. */
const LOGIN_MESSAGE_GRACE_MS = 1_000

export type NavigationConfig = {
  baseUrl: string
  user: string
  password: string
  /** Espera o login sair da tela; o padrão é o da tela real. */
  loginTimeoutMs?: number
}

type Log = Pick<Logger, 'info'>

/** Os passos da navegação; o adaptador acrescenta os do preenchimento. */
export type NavigationStep = 'login' | 'aviso' | 'menu' | 'lista'

/** Avisa o adaptador em que passo da tela o robô está, para o log de erro. */
export type StepReporter = (step: NavigationStep) => void

/**
 * Entra pela página inicial do legado. O login só é feito quando a tela pede
 * a senha: dentro da sessão do mesmo chamado ele continua valendo.
 */
export async function enterLegacy(
  page: Page,
  config: NavigationConfig,
  log?: Log,
  reportStep?: StepReporter,
): Promise<void> {
  reportStep?.('login')
  log?.info('legacy entry', {})
  await page.goto(config.baseUrl, { waitUntil: 'domcontentloaded' })
  const state = await waitForEntryState(page, ENTRY_TIMEOUT_MS)
  if (state === 'login') {
    await login(page, config, log)
  } else if (state === 'unknown') {
    throw new LegacyError('screenUnknown', {
      cause: new Error('a página inicial não mostrou nem o login nem o menu'),
    })
  }
  reportStep?.('aviso')
  await dismissNotice(page, log)
}

async function login(page: Page, config: NavigationConfig, log?: Log): Promise<void> {
  log?.info('legacy login', {})
  const password = page.locator(NAV.login.password).first()
  const user = await firstExisting(page, NAV.login.userLabels)
  if (user === undefined) {
    throw new LegacyError('screenUnknown', { cause: new Error('campo de usuário não encontrado') })
  }
  await user.fill(config.user)
  await password.fill(config.password)

  let dialogMessage: string | undefined
  const onDialog = (dialog: Dialog): void => {
    dialogMessage ??= dialog.message().trim() || undefined
    void dialog.accept().catch(() => undefined)
  }
  let answered = false
  let answeredAt: number | undefined
  const onNavigated = (frame: Frame): void => {
    if (frame === page.mainFrame()) {
      answered = true
      answeredAt = undefined
    }
  }
  page.on('dialog', onDialog)
  page.on('framenavigated', onNavigated)
  try {
    // O clique espera a navegação que ele dispara: aguardar aqui deixaria o
    // prazo do login começar só depois de o legado responder.
    let submitError: unknown
    const submitting = submitLogin(page, password).catch((error: unknown) => {
      submitError = error
    })
    const timeoutMs = config.loginTimeoutMs ?? LOGIN_TIMEOUT_MS
    const outcome = await waitUntilValue<LoginOutcome>(
      async () => {
        if (submitError !== undefined) {
          throw submitError
        }
        if (dialogMessage !== undefined) {
          return { kind: 'refused', message: dialogMessage }
        }
        const screen = await loginScreenState(page)
        if (screen === 'gone') {
          return { kind: 'in' }
        }
        const message = await visibleTextOf(page, LOGIN_MESSAGE_SELECTOR)
        if (message !== undefined) {
          return { kind: 'refused', message }
        }
        if (answered && screen === 'login') {
          answeredAt ??= Date.now()
          if (Date.now() - answeredAt >= LOGIN_MESSAGE_GRACE_MS) {
            return { kind: 'refused' }
          }
        }
        return undefined
      },
      timeoutMs,
      { kind: 'timeout' },
    )
    if (outcome.kind === 'in') {
      await submitting
      return
    }
    if (outcome.kind === 'refused') {
      throw new LegacyError('loginRefused', outcome.message === undefined ? {} : { fieldMessage: outcome.message })
    }
    const late = dialogMessage ?? (await visibleTextOf(page, LOGIN_MESSAGE_SELECTOR))
    if (late !== undefined) {
      throw new LegacyError('loginRefused', { fieldMessage: late })
    }
    if (answered && (await loginScreenState(page)) === 'login') {
      throw new LegacyError('loginRefused')
    }
    throw new LegacyError('unavailable', {
      cause: new Error(`o legado não respondeu ao login em ${String(timeoutMs)} ms`),
    })
  } finally {
    page.off('dialog', onDialog)
    page.off('framenavigated', onNavigated)
  }
}

type LoginOutcome = { kind: 'in' } | { kind: 'refused'; message?: string } | { kind: 'timeout' }

async function submitLogin(page: Page, password: Locator): Promise<void> {
  const imageSubmit = page.locator(NAV.login.submitSelector).first()
  if (await isVisible(imageSubmit)) {
    await imageSubmit.click()
    return
  }
  const submit = page.getByRole('button', { name: NAV.login.submitNames }).first()
  if (await isVisible(submit)) {
    await submit.click()
    return
  }
  await password.press('Enter')
}

/**
 * `gone`: o documento carregado não tem mais o campo de senha (entrou).
 * `login`: o documento carregado ainda mostra a senha. `pending`: a página
 * está trocando e ainda não dá para ler.
 */
async function loginScreenState(page: Page): Promise<'gone' | 'login' | 'pending'> {
  return page
    .evaluate((selector) => {
      if (document.readyState === 'loading') {
        return 'pending' as const
      }
      return document.querySelector(selector) === null ? ('gone' as const) : ('login' as const)
    }, NAV.login.password)
    .catch(() => 'pending' as const)
}

/** Fecha o aviso do dia quando ele aparece; sem aviso, segue direto. */
async function dismissNotice(page: Page, log?: Log): Promise<void> {
  if ((await firstVisibleText(page, NAV.notice.text)) === undefined) {
    return
  }
  const close = await noticeCloseControl(page)
  if (close !== undefined) {
    await close.click()
  } else {
    await page.keyboard.press('Escape')
  }
  const closed = await waitUntil(
    async () => (await firstVisibleText(page, NAV.notice.text)) === undefined,
    NOTICE_TIMEOUT_MS,
  )
  if (!closed) {
    throw new LegacyError('screenUnknown', { cause: new Error('o aviso de aniversariante não fechou') })
  }
  log?.info('legacy notice closed', {})
}

async function noticeCloseControl(page: Page): Promise<Locator | undefined> {
  const byRole = await firstVisible(page.getByRole('button', { name: NAV.notice.closeNames }))
  if (byRole !== undefined) {
    return byRole
  }
  const candidates = [
    page.locator('[aria-label="Fechar" i], [title="Fechar" i]'),
    page.locator('img[alt="Fechar" i]'),
    page.locator('input[type="button"][value="Fechar" i], input[type="button"][value="OK" i]'),
    page.getByText('×', { exact: true }),
    page.getByText('✕', { exact: true }),
  ]
  for (const candidate of candidates) {
    const found = await firstVisible(candidate)
    if (found !== undefined) {
      return found
    }
  }
  return undefined
}

/** Percorre Movimento → Atendimentos → Técnicos e espera a lista abrir. */
export async function openTechniciansList(page: Page, reportStep?: StepReporter): Promise<void> {
  reportStep?.('menu')
  await revealMenu(page, NAV.menu.movement, NAV.menu.tickets)
  await revealMenu(page, NAV.menu.tickets, NAV.menu.technicians)
  const technicians = await findVisibleTextControl(page, NAV.menu.technicians)
  if (technicians === undefined) {
    throw new LegacyError('screenUnknown', {
      cause: new Error('item "Técnicos" do menu não encontrado'),
    })
  }
  reportStep?.('lista')
  await technicians.click()
  const ready = await waitUntil(async () => (await addControl(page)) !== undefined, NAVIGATION_TIMEOUT_MS)
  if (!ready) {
    throw new LegacyError('screenUnknown', { cause: new Error('a lista de Técnicos não abriu') })
  }
}

/** Clica no "+" da lista, que abre o Cadastro de Atendimentos. */
export async function openRegistration(page: Page, reportStep?: StepReporter): Promise<void> {
  reportStep?.('lista')
  const add = await addControl(page)
  if (add === undefined) {
    throw new LegacyError('screenUnknown', {
      cause: new Error('botão "+" da lista de Técnicos não encontrado'),
    })
  }
  await add.click()
  const ready = await waitUntil(
    async () => (await firstVisibleText(page, NAV.registration.heading)) !== undefined,
    NAVIGATION_TIMEOUT_MS,
  )
  if (!ready) {
    throw new LegacyError('screenUnknown', {
      cause: new Error('a tela de Cadastro de Atendimentos não abriu'),
    })
  }
}

/** Login (se preciso), aviso do dia, menu até a lista e o "+". */
export async function openRegistrationScreen(
  page: Page,
  config: NavigationConfig,
  log?: Log,
  reportStep?: StepReporter,
): Promise<void> {
  await enterLegacy(page, config, log, reportStep)
  await openTechniciansList(page, reportStep)
  await openRegistration(page, reportStep)
}

/**
 * Abre o próximo nível do menu. Em GeneXus o submenu pode abrir no hover ou
 * no clique; tentamos o hover primeiro e só clicamos se ele não aparecer.
 */
async function revealMenu(page: Page, itemLabels: readonly string[], nextLabels: readonly string[]): Promise<void> {
  // Depois do login o menu leva alguns segundos para aparecer (a página
  // inicial monta por script); espera o item existir antes de tentar o hover.
  await waitUntil(
    async () => (await findVisibleTextControl(page, itemLabels)) !== undefined,
    NAVIGATION_TIMEOUT_MS,
  )
  const item = await findVisibleTextControl(page, itemLabels)
  if (item === undefined) {
    throw new LegacyError('screenUnknown', {
      cause: new Error(`item "${itemLabels[0] ?? ''}" do menu não encontrado`),
    })
  }
  await item.hover().catch(() => undefined)
  if (await waitForVisibleTextControl(page, nextLabels, MENU_HOVER_TIMEOUT_MS)) {
    return
  }
  await item.click()
  if (await waitForVisibleTextControl(page, nextLabels, MENU_CLICK_TIMEOUT_MS)) {
    return
  }
  throw new LegacyError('screenUnknown', {
    cause: new Error(`o menu "${itemLabels[0] ?? ''}" não abriu "${nextLabels[0] ?? ''}"`),
  })
}

/** Botão de incluir da lista: "+", ou um controle com nome Inserir/Incluir/Novo/Adicionar. */
async function addControl(page: Page): Promise<Locator | undefined> {
  const known = await firstVisible(page.locator('input#INSERT, input[title="Inserir" i]'))
  if (known !== undefined) {
    return known
  }

  for (const role of ['button', 'link'] as const) {
    const found = await firstVisible(page.getByRole(role, { name: /^\s*\+\s*$/ }))
    if (found !== undefined) {
      return found
    }
  }

  const inputs = page.locator('input[type="button"], input[type="submit"]')
  const inputCount = Math.min(await inputs.count(), 40)
  for (let index = 0; index < inputCount; index += 1) {
    const input = inputs.nth(index)
    const value = await input.inputValue().catch(() => '')
    if (value.trim() === '+' && (await isVisible(input))) {
      return input
    }
  }

  for (const name of NAV.registration.addAccessibleNames) {
    const accessible = page.locator(`[aria-label="${name}" i], [title="${name}" i]`)
    const found = await firstVisible(accessible)
    if (found !== undefined) {
      return found
    }
    const byRole = await firstVisible(page.getByRole('button', { name: new RegExp(`^\\s*${escapeRegExp(name)}\\s*$`, 'i') }))
    if (byRole !== undefined) {
      return byRole
    }
  }

  return firstVisible(page.getByText('+', { exact: true }))
}

/** Espera a página inicial mostrar o login, o menu ou o aviso do dia. */
async function waitForEntryState(
  page: Page,
  timeoutMs: number,
): Promise<'login' | 'app' | 'unknown'> {
  return waitUntilValue<'login' | 'app' | 'unknown'>(async () => {
    if (await isVisible(page.locator(NAV.login.password).first())) {
      return 'login'
    }
    if ((await findVisibleTextControl(page, NAV.menu.movement)) !== undefined) {
      return 'app'
    }
    if ((await firstVisibleText(page, NAV.notice.text)) !== undefined) {
      return 'app'
    }
    return undefined
  }, timeoutMs, 'unknown')
}

/** Manda o clique/hover e espera o próximo nível do menu aparecer. */
async function waitForVisibleTextControl(
  page: Page,
  labels: readonly string[],
  timeoutMs: number,
): Promise<boolean> {
  return waitUntil(
    async () => (await findVisibleTextControl(page, labels)) !== undefined,
    timeoutMs,
  )
}
