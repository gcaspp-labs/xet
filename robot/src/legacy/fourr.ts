import { randomUUID } from 'node:crypto'
import { chromium } from 'playwright'
import type { Browser, BrowserContext, Frame, Locator, Page } from 'playwright'
import type { FindResult, LaunchData, LaunchResult, LegacyAdapter } from './adapter.js'
import { LegacyError } from './adapter.js'
import { enterLegacy, openRegistration, openTechniciansList } from './navigation.js'
import type { NavigationConfig, NavigationStep } from './navigation.js'
import { delay, escapeRegExp, firstExisting, waitUntil } from './locators.js'
import type { Logger } from '../log.js'

/**
 * Implementação real do adaptador: lança o atendimento no Cadastro de
 * Atendimentos do sistema da 4R pela tela, como uma pessoa faria.
 *
 * O caminho até a tela (login, aviso do dia, Movimento → Atendimentos →
 * Técnicos e o "+") está em `navigation.ts`, porque a ferramenta de mapa
 * percorre o mesmo caminho. Aqui ficam só os campos do cadastro, a confirmação
 * e a leitura do resultado; o mapa em `docs/research/legacy-4r-screen.md`
 * registra o que já foi conferido na tela real.
 *
 * A sessão é de um chamado só: cada `find()` abre um contexto de navegador e
 * faz o próprio login; se o `launch()` do mesmo chamado vier em seguida, usa a
 * sessão que o `find()` abriu e a descarta no fim. Um `find()` novo descarta o
 * que sobrou do chamado anterior antes de abrir o seu, e um `launch()` sem
 * `find()` antes abre e fecha a própria sessão. A sessão guarda de qual
 * protocolo é e se recusa a servir outro; assim nenhum estado do legado
 * (filtro, tela aberta, login) atravessa chamados.
 */

type FieldSelector = {
  /** Id do controle na tela real (GeneXus); vazio quando não há um estável. */
  id?: string
  /** Rótulos para achar o controle quando o id não existir mais. */
  labels: readonly string[]
  /**
   * Mensagem do erro de de-para quando o valor não está na lista do legado.
   * Sem ela, a opção ausente é tratada como tela inesperada (pausa o robô).
   * Pode depender do valor procurado (ex.: o de-para e o setor do legado).
   */
  missing?: string | ((value: string) => string)
}

const SELECTORS = {
  registration: {
    /** `input type=button` com o texto Confirmar, sem id na tela real. */
    confirm: 'input[type="button"][value="Confirmar" i], input[type="submit"][value="Confirmar" i], input[value="Confirmar" i]',
  },
  fields: {
    status: { id: '#ATENDIMENTOSTATUS', labels: ['Status'] },
    finishedAt: {
      id: '#ATENDIMENTOATENDIDODATAHORA',
      labels: ['Concluído (data e hora)', 'Concluído', 'Data do Concluído'],
    },
    contactName: { id: '#ATENDIMENTOCONTATODESCRICAO', labels: ['Contato'] },
    clientCode: { id: '#CLIENTEID', labels: ['Cliente'] },
    clientName: { id: '#CLIENTERAZAOSOCIAL', labels: ['Razão social'] },
    sector: {
      id: '#ATENDIMENTOSETORID',
      labels: ['Setor'],
      missing: 'Setor não encontrado na lista do legado',
    },
    user: {
      id: '#USUARIOID',
      labels: ['Usuário', 'Usuario'],
      missing: 'Usuário não encontrado na lista do legado',
    },
    system: {
      id: '#SISTEMACODIGO',
      labels: ['Sistema'],
      missing: 'Sistema não encontrado na lista do legado',
    },
    classification: {
      labels: ['Classificação', 'Classificacao'],
    },
    request: { id: '#ATENDIMENTOCONTEUDOTEXTO', labels: ['Solicitação', 'Solicitacao'] },
    solution: { id: '#ATENDIMENTOSOLUCAOTEXTO', labels: ['Solução', 'Solucao'] },
  } satisfies Record<string, FieldSelector>,
  /**
   * A lupa do campo Cliente abre a "Pesquisa de Clientes" num quadro da
   * própria página. O campo só aceita a CHAVE do cliente; a razão social vem
   * do cadastro do legado. É essa escolha que recarrega a tela e refaz as
   * listas de Usuário e Sistema do setor escolhido.
   */
  clientLookup: {
    trigger: '#PROMPT',
    frameUrl: /prompt[-_]?cliente/i,
    rowSelect: 'input[id^="vSELECT_"]',
  },
  /** Como o legado mostra a recusa de um campo. O número nunca vem em aviso. */
  result: {
    fieldError: /(?:obrigat[óo]ri[oa]|inv[áa]lid[oa]|incorret[oa]|n[ãa]o\s+(?:pode|foi|existe)|erro)/i,
  },
  find: {
    /**
     * A lista abre filtrada por Status = PENDENTE: um chamado já concluído
     * some dela, então o robô limpa o filtro antes de procurar.
     */
    status: { id: '#vATENDIMENTOSTATUS', labels: ['Status'] },
    /** A lista de Atendimentos Cadastrados; só ela tem este filtro. */
    listMarker: '#vATENDIMENTOCONTEUDOTEXTO',
    /**
     * A consulta é a própria lista de Técnicos, com o filtro da Solicitação.
     * Na tela real o campo é `vATENDIMENTOCONTEUDOTEXTO` e o Enter filtra.
     */
    filter: { id: '#vATENDIMENTOCONTEUDOTEXTO', labels: ['Solicitação', 'Pesquisar', 'Filtrar', 'Busca'] },
    searchNames: /pesquisar|buscar|filtrar/i,
  },
} as const

/** Formato em que a tela recebe o fim do chamado. */
const FINISHED_AT_FORMAT: Intl.DateTimeFormatOptions = {
  timeZone: 'America/Sao_Paulo',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
}

const CONCLUDED_STATUS = 'Concluído'

const ACTION_TIMEOUT_MS = 15_000
const NAVIGATION_TIMEOUT_MS = 30_000
const CONFIRM_TIMEOUT_MS = 60_000
const FIND_TIMEOUT_MS = 20_000
/**
 * Quanto a grade precisa ficar igual para valer como "sem resultado". A recarga
 * da GeneXus pode mostrar a grade vazia por mais de um segundo enquanto busca:
 * uma janela curta devolveria `null` (nunca lançado) com a linha ainda a caminho.
 */
const SEARCH_SETTLE_MS = 2_500
/** Segunda leitura, depois da janela, antes de concluir que a linha não existe. */
const SEARCH_RECHECK_MS = 700
/** Teto de páginas da "Pesquisa de Clientes"; evita laço infinito. */
const MAX_CLIENT_PAGES = 100
const PROTOCOL_LINE = (protocol: string): RegExp =>
  new RegExp(`Protocolo(?: XET)?: ${escapeRegExp(protocol)}(?![0-9])`)

export type FourRConfig = {
  baseUrl: string
  user: string
  password: string
}

export type FourROptions = {
  headless?: boolean
  /** Espera a opção aparecer nas listas do setor (teste usa um valor curto). */
  optionTimeoutMs?: number
  /** Espera a lista responder à busca do protocolo. */
  findTimeoutMs?: number
  /** Espera o login sair da tela (teste usa um valor curto). */
  loginTimeoutMs?: number
  /**
   * Espera a grade da "Pesquisa de Clientes" ficar pronta antes de ler as
   * linhas (teste usa um valor curto). Padrão: `ACTION_TIMEOUT_MS`.
   */
  clientGridTimeoutMs?: number
}

/** Navegador, contexto e página de um chamado; não é compartilhada entre eles. */
type LegacySession = {
  browser: Browser
  context: BrowserContext
  page: Page
  /**
   * Protocolo do chamado dono da sessão. O `launch` do mesmo chamado pode
   * reaproveitar a sessão que o `find` abriu; qualquer outro protocolo não.
   */
  protocol: string
}

/** Os passos do preenchimento e da busca; o mais específico que o robô sabe. */
type FillStep = 'busca' | 'cliente' | 'setor' | 'usuario' | 'sistema' | 'classificacao' | 'textos' | 'confirmar'

type Step = NavigationStep | FillStep

export class FourRAdapter implements LegacyAdapter {
  /** A sessão aberta do chamado atual; `undefined` quando não há nenhuma. */
  private session: LegacySession | undefined
  /**
   * Em que passo da tela o robô está. A navegação avisa quando entra no login,
   * no aviso e no menu; o preenchimento e a busca marcam cada etapa. O erro
   * leva o passo para o log, mesmo quando já é um `LegacyError` pronto.
   */
  private step: Step = 'login'

  constructor(
    private readonly config: FourRConfig,
    private readonly logger: Logger,
    private readonly options: FourROptions = {},
  ) {}

  async launch(data: LaunchData): Promise<LaunchResult> {
    let phase: 'setup' | 'fill' | 'confirm' = 'setup'
    this.step = 'login'
    // O `launch` do mesmo chamado usa a sessão que o `find` deixou; sozinho,
    // abre a própria. Sessão de outro protocolo nunca é reaproveitada.
    if (this.session !== undefined && this.session.protocol !== data.protocol) {
      this.logger.info('session for another protocol discarded', {
        protocol: data.protocol,
        sessionProtocol: this.session.protocol,
      })
      await this.discardSession()
    }
    const session = this.session ?? (await this.openSessionNeutral(data.protocol, 'setup'))
    try {
      const { page } = session
      await enterLegacy(page, this.entryConfig(), this.logger, this.reportNavigationStep)
      await openTechniciansList(page, this.reportNavigationStep)
      await openRegistration(page, this.reportNavigationStep)
      phase = 'fill'
      await this.fillRegistration(page, data)
      phase = 'confirm'
      const legacyNumber = await this.confirm(page, data.protocol)
      this.logger.info('launch finished', { protocol: data.protocol })
      return { legacyNumber }
    } catch (error) {
      throw this.neutralError(error, phase, data.protocol)
    } finally {
      // A sessão morre com o chamado: nada dela passa para o próximo.
      await this.discardSession()
    }
  }

  async find(protocol: string): Promise<FindResult> {
    let phase: 'setup' | 'fill' = 'setup'
    this.step = 'login'
    // Sobra de um chamado anterior (um `find` que achou o lançamento, por
    // exemplo) não pode ser reaproveitada: fecha antes de abrir a nova.
    await this.discardSession()
    const session = await this.openSessionNeutral(protocol, phase)
    try {
      const { page } = session
      await enterLegacy(page, this.entryConfig(), this.logger, this.reportNavigationStep)
      await openTechniciansList(page, this.reportNavigationStep)
      phase = 'fill'
      const legacyNumber = await this.findInList(page, protocol)
      this.logger.info('find finished', { protocol, found: legacyNumber !== null })
      return legacyNumber === null ? null : { legacyNumber }
    } catch (error) {
      // Sessão que falhou não é entregue ao `launch`: o próximo passo abre outra.
      await this.discardSession()
      throw this.neutralError(error, phase, protocol)
    }
  }

  private entryConfig(): NavigationConfig {
    return this.options.loginTimeoutMs === undefined
      ? this.config
      : { ...this.config, loginTimeoutMs: this.options.loginTimeoutMs }
  }

  async close(): Promise<void> {
    await this.discardSession()
  }

  /**
   * O passo da tela em que o robô está. O laço usa no log de erro: a linha
   * `legacy failed` também precisa do passo, e o erro sozinho não o carrega.
   */
  currentStep(): string {
    return this.step
  }

  /** A navegação avisa o passo; o log de erro usa o último que falhou. */
  private readonly reportNavigationStep = (step: NavigationStep): void => {
    this.step = step
  }

  /**
   * Deixa todo erro do Playwright num erro neutro. O erro original vai como
   * `cause`, mas nunca com credencial: a senha não é digitada em mensagem nem
   * em URL. Toda linha de erro leva o passo da tela em que o robô estava e o
   * motivo original, inclusive quando o erro já é um `LegacyError` pronto.
   */
  private neutralError(error: unknown, phase: 'setup' | 'fill' | 'confirm', protocol: string): LegacyError {
    this.logFailure(error, phase, protocol)
    if (error instanceof LegacyError) {
      return error
    }
    if (isUnavailable(error)) {
      return new LegacyError('unavailable', { cause: error })
    }
    if (phase === 'confirm') {
      return new LegacyError('resultUnknown', { cause: error })
    }
    return new LegacyError('screenUnknown', { cause: error })
  }

  /**
   * Registra o erro com a hora, o passo e o motivo, sem trocar o tipo dele.
   * `openSessionNeutral` usa só o registro: o robô nem chegou ao legado, então
   * o erro original segue para o laço e vira `unknown_result`.
   */
  private logFailure(error: unknown, phase: 'setup' | 'fill' | 'confirm', protocol: string): void {
    if (error instanceof LegacyError) {
      this.logger.error('legacy error', {
        protocol,
        step: this.step,
        code: error.code,
        // O erro pronto nem sempre tem `cause` (ex.: cliente fora da lista):
        // a mensagem do próprio erro é o único lugar com o motivo.
        message: error.message,
        ...(error.details ?? {}),
        ...(error.cause === undefined ? {} : { cause: describeCause(error.cause) }),
      })
      return
    }
    this.logger.error('legacy failure', {
      protocol,
      step: this.step,
      phase,
      error: describeCause(error),
    })
  }

  private async openSession(protocol: string): Promise<LegacySession> {
    const browser = await chromium.launch({ headless: this.options.headless ?? true })
    try {
      const context = await browser.newContext({
        locale: 'pt-BR',
        timezoneId: 'America/Sao_Paulo',
        viewport: { width: 1440, height: 900 },
      })
      context.setDefaultTimeout(ACTION_TIMEOUT_MS)
      context.setDefaultNavigationTimeout(NAVIGATION_TIMEOUT_MS)
      const page = await context.newPage()
      const session = { browser, context, page, protocol }
      this.session = session
      return session
    } catch (error) {
      // Sessão que nem chegou a abrir não fica pendurada.
      await browser.close().catch(() => undefined)
      throw error
    }
  }

  /**
   * Abre a sessão do chamado. A falha ao abrir também é um erro do robô e sai
   * no log com a hora, o passo e o motivo, mas o erro original é preservado:
   * o robô nem chegou ao legado, então isso é `unknown_result` (a próxima
   * tentativa procura antes de lançar), não uma tela desconhecida — que
   * pausaria a fila.
   */
  private async openSessionNeutral(
    protocol: string,
    phase: 'setup' | 'fill',
  ): Promise<LegacySession> {
    try {
      return await this.openSession(protocol)
    } catch (error) {
      this.logFailure(error, phase, protocol)
      throw error
    }
  }

  /** Fecha a sessão aberta, se houver; fechar nunca derruba o chamado. */
  private async discardSession(): Promise<void> {
    const session = this.session
    this.session = undefined
    if (session === undefined) {
      return
    }
    await session.context.close().catch(() => undefined)
    await session.browser.close().catch(() => undefined)
  }

  /**
   * A ordem é a da tela: o Setor primeiro, o Cliente pela lupa (é a escolha
   * que recarrega a tela e preenche as listas do setor), depois Usuário e
   * Sistema — que só existem depois da recarga —, o Status, os textos e, por
   * fim, o Confirmar.
   */
  private async fillRegistration(page: Page, data: LaunchData): Promise<void> {
    this.step = 'setor'
    await this.setChoice(page, SELECTORS.fields.sector, data.sector)
    this.step = 'cliente'
    await this.setClientCode(page, data.clientCode)
    const optionTimeout = this.options.optionTimeoutMs ?? ACTION_TIMEOUT_MS
    this.step = 'usuario'
    await this.setChoice(page, SELECTORS.fields.user, data.user, optionTimeout)
    this.step = 'sistema'
    await this.setChoice(page, SELECTORS.fields.system, data.system, optionTimeout)
    this.step = 'classificacao'
    if (data.classification.trim() !== '') {
      const classificationField: FieldSelector = {
        ...SELECTORS.fields.classification,
        missing: (value: string) =>
          `Classificação não encontrada no legado: ${value} no setor ${data.sector}`,
      }
      await this.setChoice(page, classificationField, data.classification, optionTimeout)
    }
    this.step = 'textos'
    await this.setChoice(page, SELECTORS.fields.status, CONCLUDED_STATUS)
    await this.fillFinishedAt(page, data)
    await this.setText(page, SELECTORS.fields.contactName, data.contactName)
    await this.setText(page, SELECTORS.fields.request, data.request)
    await this.setText(page, SELECTORS.fields.solution, data.solution)
  }

  /**
   * Concluído (data e hora). Na tela real o campo vem somente leitura
   * (`disabled`), mesmo com Status = Concluído: o robô não inventa um caminho
   * para escrever nele. Se um dia ele ficar editável, o valor do fim do
   * chamado é preenchido; hoje o legado fica com o que ele mesmo preencher.
   */
  private async fillFinishedAt(page: Page, data: LaunchData): Promise<void> {
    const control = await this.control(page, SELECTORS.fields.finishedAt)
    if (!(await control.isEditable().catch(() => false))) {
      this.logger.info('finishedAt not editable on screen', { protocol: data.protocol })
      return
    }
    await control.fill(formatFinishedAt(data.finishedAt))
  }

  /**
   * Escolhe o cliente pela lupa. O campo não aceita o nome: só a CHAVE, que
   * vem do de-para do órgão. A escolha dispara a recarga da tela; quando ela
   * volta, o Setor continua escolhido e Usuário/Sistema já são os do setor.
   */
  private async setClientCode(page: Page, code: string): Promise<void> {
    const trigger = page.locator(SELECTORS.clientLookup.trigger).first()
    if ((await trigger.count()) === 0) {
      throw new LegacyError('screenUnknown', { cause: new Error('a lupa do cliente não está na tela') })
    }
    await trigger.click()

    const opened = await waitUntil(
      async () => page.frames().some((frame) => SELECTORS.clientLookup.frameUrl.test(frame.url())),
      ACTION_TIMEOUT_MS,
    )
    const frame = page.frames().find((item) => SELECTORS.clientLookup.frameUrl.test(item.url()))
    if (!opened || frame === undefined) {
      throw new LegacyError('screenUnknown', { cause: new Error('a pesquisa de clientes não abriu') })
    }
    // A grade da pesquisa começa vazia enquanto a GeneXus busca. Ler as linhas
    // antes de ela desenhar concluiria "não encontrado" por engano.
    const gridTimeout = this.options.clientGridTimeoutMs ?? ACTION_TIMEOUT_MS
    if (!(await this.waitForClientGrid(frame, gridTimeout))) {
      throw new LegacyError('screenUnknown', {
        cause: new Error('a pesquisa de clientes não terminou de carregar'),
      })
    }

    // A pesquisa mostra dez linhas por página; a CHAVE pode estar em qualquer
    // uma delas. Procura na página atual e, sem achar, avança até o fim.
    let picked = false
    for (let pageIndex = 0; pageIndex < MAX_CLIENT_PAGES; pageIndex += 1) {
      picked = await this.pickClientOnPage(frame, code)
      if (picked || !(await this.nextClientPage(frame, gridTimeout))) {
        break
      }
    }
    if (!picked) {
      throw new LegacyError('fieldRefused', {
        fieldMessage: 'Cliente não encontrado na lista do legado',
      })
    }

    const confirmed = await waitUntil(
      async () => {
        const value = await page.locator(SELECTORS.fields.clientCode.id ?? '').inputValue().catch(() => '')
        return value.trim() === code
      },
      ACTION_TIMEOUT_MS,
    )
    if (!confirmed) {
      throw new LegacyError('screenUnknown', { cause: new Error('o legado não confirmou o cliente escolhido') })
    }
  }

  /**
   * Procura a CHAVE na página atual da "Pesquisa de Clientes" e clica na linha.
   * A CHAVE fica numa célula escondida da própria linha (`td` com
   * `display:none`); o campo `GridContainerDataV` da grade não acompanha a
   * troca de página, então a leitura é da linha de cada `vSELECT_`.
   */
  private async pickClientOnPage(frame: Frame, code: string): Promise<boolean> {
    return frame
      .evaluate((wanted) => {
        for (const select of Array.from(document.querySelectorAll<HTMLElement>('input[id^="vSELECT_"]'))) {
          const row = select.closest('tr')
          if (row === null) {
            continue
          }
          const cells = Array.from(row.querySelectorAll(':scope > td')).map((cell) =>
            (cell.textContent ?? '').trim(),
          )
          if (cells.includes(wanted)) {
            select.click()
            return true
          }
        }
        return false
      }, code)
      .catch(() => false)
  }

  /**
   * Avança uma página da "Pesquisa de Clientes"; `false` quando não há mais.
   * O chamador só chega aqui com a grade da página atual pronta (o
   * `setClientCode` espera antes de procurar), então o botão ausente é o fim
   * da lista. Tempo esgotado ou página que não troca vira `screenUnknown`,
   * nunca "Cliente não encontrado".
   */
  private async nextClientPage(frame: Frame, timeoutMs: number): Promise<boolean> {
    const next = frame
      .locator('span.PagingButtonsNext, [title="Próximo" i], [title="Próxima" i]')
      .first()
    if ((await next.count()) === 0) {
      return false
    }
    // Só o botão ausente ou comprovadamente desabilitado prova que não há
    // próxima página. Se não der para ler o estado do botão, a tela é
    // desconhecida: "Cliente não encontrado" seria um erro falso.
    let disabled: boolean
    try {
      disabled = await next.evaluate(
        (element) =>
          element.classList.contains('gx-grid-paging-disabled') ||
          element.getAttribute('aria-disabled') === 'true',
      )
    } catch (cause) {
      throw new LegacyError('screenUnknown', {
        cause: new Error('não foi possível verificar o botão "Próximo" da pesquisa de clientes', {
          cause,
        }),
      })
    }
    if (disabled) {
      return false
    }
    const before = await this.clientGridSignature(frame)
    // Sem engolir o erro do clique: um clique que falha não pode virar "não há
    // mais páginas" e esconder a chave que está numa página seguinte.
    await next.click()
    const changed = await waitUntil(
      async () => (await this.clientGridSignature(frame)) !== before,
      timeoutMs,
    )
    if (!changed) {
      throw new LegacyError('screenUnknown', {
        cause: new Error('a pesquisa de clientes não avançou de página'),
      })
    }
    // A assinatura mudar não basta: a grade da página nova também precisa
    // terminar de desenhar antes de o robô ler as linhas.
    if (!(await this.waitForClientGrid(frame, timeoutMs))) {
      throw new LegacyError('screenUnknown', {
        cause: new Error('a pesquisa de clientes não terminou de carregar'),
      })
    }
    return true
  }

  /**
   * Espera a grade da "Pesquisa de Clientes" terminar de desenhar: há linhas,
   * ou a grade está vazia e assim ficou por `SEARCH_SETTLE_MS` — a GeneXus
   * mostra a grade vazia enquanto busca, então vazio por um instante não é
   * "lista vazia". Devolve `false` no tempo limite.
   */
  private async waitForClientGrid(frame: Frame, timeoutMs: number): Promise<boolean> {
    const deadline = Date.now() + timeoutMs
    let last: string | undefined
    let stableSince: number | undefined
    for (;;) {
      const state = await this.clientGridState(frame)
      if (state.rows > 0) {
        return true
      }
      if (state.hasGrid && !state.loading) {
        if (state.signature === last) {
          stableSince ??= Date.now()
          if (Date.now() - stableSince >= SEARCH_SETTLE_MS) {
            return true
          }
        } else {
          last = state.signature
          stableSince = undefined
        }
      } else {
        // Documento antigo ou ainda carregando: não conta como lista vazia.
        last = undefined
        stableSince = undefined
      }
      if (Date.now() >= deadline) {
        return false
      }
      await new Promise((resolve) => setTimeout(resolve, 150))
    }
  }

  private async clientGridState(
    frame: Frame,
  ): Promise<{ rows: number; loading: boolean; hasGrid: boolean; signature: string }> {
    return frame
      .evaluate(() => {
        const selects = Array.from(document.querySelectorAll<HTMLElement>('input[id^="vSELECT_"]'))
        const paging = Array.from(document.querySelectorAll('[class*="PagingButtons"]'))
        const firstRow = selects[0]?.closest('tr')?.innerText ?? ''
        return {
          rows: selects.length,
          loading: document.readyState === 'loading',
          hasGrid:
            selects.length > 0 ||
            paging.length > 0 ||
            document.querySelector('input[name="GridContainerDataV"]') !== null,
          signature: `${selects.map((item) => item.id).join(',')}|${firstRow}|${paging
            .map((item) => item.className)
            .join('|')}`,
        }
      })
      .catch(() => ({ rows: 0, loading: true, hasGrid: false, signature: '' }))
  }

  private async clientGridSignature(frame: Frame): Promise<string> {
    return (await this.clientGridState(frame)).signature
  }

  /**
   * Confirma e lê o número. Na tela real o legado não devolve o número num
   * aviso: ele grava, preenche o "Concluído" e volta para a lista de
   * Atendimentos Cadastrados. O número é o da linha com a linha do protocolo.
   */
  private async confirm(page: Page, protocol: string): Promise<string> {
    this.step = 'confirmar'
    const button = page.locator(SELECTORS.registration.confirm).first()
    if ((await button.count()) === 0) {
      throw new LegacyError('screenUnknown', { cause: new Error('botão de confirmar não encontrado') })
    }

    let dialogText: string | undefined
    const onDialog = (dialog: { message(): string; accept(): Promise<void> }) => {
      dialogText ??= dialog.message()
      void dialog.accept().catch(() => undefined)
    }
    page.on('dialog', onDialog)
    try {
      const before = await visibleText(page)
      await button.click()

      // O legado não devolve o número em aviso (o mapa da tela real confirma):
      // o diálogo só serve para a recusa de campo. Ler número de um aviso que
      // repita a Solicitação devolveria o ano do protocolo, não o atendimento.
      const early = dialogText
      if (early !== undefined && SELECTORS.result.fieldError.test(early)) {
        throw new LegacyError('fieldRefused', { fieldMessage: early })
      }

      // O legado volta para a lista; é lá que o número aparece.
      const listed = await waitUntil(async () => (await page.locator(SELECTORS.find.listMarker).count()) > 0, CONFIRM_TIMEOUT_MS)
      if (!listed) {
        // O alerta de recusa pode chegar depois do clique: olha de novo antes
        // de dizer que não deu para saber.
        const late = dialogText
        if (late !== undefined && SELECTORS.result.fieldError.test(late)) {
          throw new LegacyError('fieldRefused', { fieldMessage: late })
        }
        const text = await visibleText(page)
        const fieldError = findFieldError(freshLines(text, before))
        if (fieldError !== undefined) {
          throw new LegacyError('fieldRefused', { fieldMessage: fieldError })
        }
        throw new LegacyError('resultUnknown')
      }

      const number = await this.findInList(page, protocol)
      if (number === null) {
        throw new LegacyError('resultUnknown')
      }
      return number
    } finally {
      page.off('dialog', onDialog)
    }
  }

  private async findInList(page: Page, protocol: string): Promise<string | null> {
    this.step = 'busca'
    const needle = protocol
    const pattern = PROTOCOL_LINE(protocol).source
    await this.clearStatusFilter(page)
    const filter = await this.control(page, SELECTORS.find.filter)
    // O 4R guarda o filtro da busca anterior: digitar por cima do valor antigo
    // repetiria a busca velha. Limpa e espera a lista recarregar antes de
    // aplicar o protocolo deste chamado.
    await this.clearSearchFilter(page, filter)
    const before = await this.dataRows(page)
    await this.submitFilter(
      page,
      async () => {
        await filter.fill(needle)
        await filter.press('Enter')
      },
      SELECTORS.find.filter,
      needle,
    )

    const outcome = await this.waitForSearch(page, needle, pattern, before)
    if (outcome.kind === 'timeout') {
      // Não deu para saber se a lista respondeu: melhor erro do que um `null`
      // falso, que levaria a um lançamento repetido.
      throw new LegacyError('screenUnknown', {
        cause: new Error('a busca do protocolo não terminou na lista'),
      })
    }
    if (outcome.kind === 'absent') {
      return null
    }
    return outcome.legacyNumber
  }

  /**
   * Espera a busca terminar. Só diz "absent" quando o filtro foi aplicado, a
   * grade ficou parada e a linha do protocolo não está nela; tempo esgotado é
   * `timeout`, nunca "nunca foi lançado". A linha e o número saem da mesma
   * leitura (`gridSnapshot`): a grade é trocada inteira, e ler em dois passos
   * pode pegar a linha do documento antigo, já fora da tela, sem o número.
   */
  private async waitForSearch(
    page: Page,
    needle: string,
    pattern: string,
    before: readonly string[],
  ): Promise<SearchOutcome> {
    const deadline = Date.now() + (this.options.findTimeoutMs ?? FIND_TIMEOUT_MS)
    let last: string[] | undefined
    let stableSince: number | undefined

    while (Date.now() < deadline) {
      let snapshot: GridSnapshot | undefined
      try {
        snapshot = await this.gridSnapshot(page, pattern)
      } catch {
        // A consulta pode recarregar a página; espera o documento novo.
        snapshot = undefined
      }

      if (snapshot !== undefined) {
        const rows = snapshot.rows
        if (snapshot.number !== undefined) {
          return { kind: 'found', legacyNumber: snapshot.number }
        }
        if (snapshot.sawRow) {
          // A linha e o número vêm da mesma leitura: se a linha está na grade
          // e o número não, a tela não é a esperada (não é troca de grade no
          // meio, que a leitura seguinte resolve sozinha).
          throw new LegacyError('screenUnknown', {
            cause: new Error('linha encontrada sem o número do legado'),
          })
        }
        const filterValue = await page
          .locator(SELECTORS.find.filter.id ?? '')
          .first()
          .inputValue()
          .catch(() => '')
        const applied = filterValue === needle
        const changed = JSON.stringify(rows) !== JSON.stringify(before)
        const same = last !== undefined && JSON.stringify(rows) === JSON.stringify(last)

        if (same) {
          stableSince ??= Date.now()
          if (
            applied &&
            Date.now() - stableSince >= SEARCH_SETTLE_MS &&
            (changed || rows.length === 0)
          ) {
            // Antes de dizer "nunca foi lançado", lê a grade de novo, depois
            // da janela: a recarga da GeneXus pode ter mostrado vazio e só
            // depois trazer a linha.
            const confirmed = await this.confirmAbsent(page, pattern, rows)
            if (confirmed) {
              return { kind: 'absent' }
            }
            stableSince = undefined
          }
        } else {
          last = rows
          stableSince = undefined
        }
      }

      await page.waitForTimeout(150)
    }

    return { kind: 'timeout' }
  }

  /**
   * Segunda leitura antes de concluir que a linha não existe: a grade precisa
   * continuar sem o protocolo e igual à leitura anterior. Se a página recarregou
   * de novo ou trouxe a linha, não é "nunca foi lançado".
   */
  private async confirmAbsent(page: Page, pattern: string, previous: readonly string[]): Promise<boolean> {
    await page.waitForTimeout(SEARCH_RECHECK_MS)
    let rows: string[] | undefined
    try {
      rows = await this.dataRows(page)
    } catch {
      return false
    }
    if (rows === undefined || rows.some((row) => rowHasProtocolLine(row, pattern))) {
      return false
    }
    return JSON.stringify(rows) === JSON.stringify(previous)
  }

  /**
   * A lista abre filtrada por Status = PENDENTE. Um lançamento concluído não
   * aparece ali; para conferir se gravou, o robô escolhe a primeira opção do
   * filtro (SELECIONE) e confirma que o filtro saiu.
   */
  private async clearStatusFilter(page: Page): Promise<void> {
    const selector = SELECTORS.find.status.id ?? ''
    const status = page.locator(selector).first()
    if ((await status.count()) === 0) {
      return
    }
    const first = status.locator('option').first()
    if ((await first.count()) === 0) {
      return
    }
    const clearValue = (await first.getAttribute('value')) ?? ''
    const current = await status.inputValue().catch(() => undefined)
    if (current === clearValue) {
      return
    }
    await this.submitFilter(
      page,
      async () => {
        await status.selectOption({ index: 0 })
      },
      SELECTORS.find.status,
      clearValue,
    )
  }

  /**
   * Limpa o filtro de texto (SOLICITAÇÃO) quando ele veio preenchido da busca
   * anterior: o 4R guarda o último filtro e a lista abre filtrada mesmo sem o
   * parâmetro no endereço. Confirma que o campo ficou vazio e a lista
   * respondeu antes de o chamador digitar o protocolo.
   */
  private async clearSearchFilter(page: Page, filter: Locator): Promise<void> {
    const current = await filter.inputValue().catch(() => '')
    if (current.trim() === '') {
      return
    }
    await this.submitFilter(
      page,
      async () => {
        await filter.fill('')
        await filter.press('Enter')
      },
      SELECTORS.find.filter,
      '',
    )
  }

  /**
   * Dispara uma submissão do filtro e espera a lista responder de fato.
   *
   * `waitForLoadState('load')` depois da ação não serve: o documento atual já
   * está carregado, então ele volta na hora, antes de a submissão sair e a
   * grade nova chegar. Aqui a troca de documento é registrada **antes** da
   * ação, por uma marca posta no documento atual: um documento novo não tem a
   * marca, e a mesma página continua com ela. O `framenavigated` sozinho não
   * serve para isso: ele também dispara em navegação no mesmo documento (hash
   * ou `pushState`), que não recarrega a grade. Se a GeneXus responder sem
   * trocar o documento (AJAX/postback na mesma página), a lista conta como
   * respondida quando o campo fica com o valor pedido e a grade para de mudar
   * por uma janela curta. Sem troca de documento e sem essa resposta, é tela
   * desconhecida — nunca "não encontrado".
   *
   * Os dois lados da corrida compartilham um `AbortController`: quem vence
   * aborta o outro, que não fica consultando a página até o
   * `ACTION_TIMEOUT_MS`.
   */
  private async submitFilter(
    page: Page,
    action: () => Promise<void>,
    field: FieldSelector,
    value: string,
  ): Promise<void> {
    const controller = new AbortController()
    const signal = controller.signal
    try {
      // A marca é do documento, não da sessão: recarregar a página a apaga;
      // mudar só o endereço no mesmo documento a mantém.
      const documentToken = randomUUID()
      await page.evaluate((token: string) => {
        ;(window as unknown as { __xetRobotDocument?: string }).__xetRobotDocument = token
      }, documentToken)
      const navigation = page
        .waitForFunction(
          (token: string) =>
            (window as unknown as { __xetRobotDocument?: string }).__xetRobotDocument !== token,
          documentToken,
          { polling: 100, timeout: ACTION_TIMEOUT_MS, signal },
        )
        // Só conta a troca depois do `load`, como antes.
        .then(() => page.waitForLoadState('load', { timeout: ACTION_TIMEOUT_MS, signal }))
        .then(() => 'reload' as const)
        .catch(() => undefined)
      await action()
      const responded = await Promise.race([
        navigation,
        waitUntil(
          async () => {
            if ((await this.filterValue(page, field)) !== value) {
              return false
            }
            return this.gridSettled(page, SEARCH_SETTLE_MS, signal)
          },
          ACTION_TIMEOUT_MS,
          signal,
        ).then((settled) => (settled ? ('updated' as const) : undefined)),
      ])
      if (responded === undefined) {
        throw new LegacyError('screenUnknown', {
          cause: new Error('a lista não respondeu ao filtro'),
        })
      }
    } finally {
      controller.abort()
    }
    // Documento novo ou não, o campo tem de ficar com o valor pedido: sem isso
    // o chamador digitaria o protocolo numa lista que não aplicou o filtro.
    const confirmed = await waitUntil(
      async () => (await this.filterValue(page, field)) === value,
      ACTION_TIMEOUT_MS,
    )
    if (!confirmed) {
      throw new LegacyError('screenUnknown', {
        cause: new Error('o campo do filtro não ficou com o valor pedido'),
      })
    }
  }

  /** Valor atual do campo de filtro, em qualquer documento; `undefined` sem ele. */
  private async filterValue(page: Page, field: FieldSelector): Promise<string | undefined> {
    try {
      const control = await this.control(page, field)
      return await control.inputValue()
    } catch {
      return undefined
    }
  }

  /**
   * A grade da lista ficou igual por `windowMs`? Com um `signal`, a janela é
   * interrompida no abort (quem já respondeu não espera o outro lado).
   */
  private async gridSettled(page: Page, windowMs: number, signal?: AbortSignal): Promise<boolean> {
    let before: string
    try {
      before = JSON.stringify(await this.dataRows(page))
      await delay(windowMs, signal)
      if (signal?.aborted === true) {
        return false
      }
      const after = JSON.stringify(await this.dataRows(page))
      return before === after
    } catch {
      return false
    }
  }

  /**
   * Texto das linhas de dados da lista. Só conta a grade da GeneXus
   * (`#GridContainerTbl tr[id^="GridContainerRow_"]`); tabela de layout,
   * cabeçalho e paginação ficam de fora. Sem a grade não há linha de dado.
   */
  private async dataRows(page: Page): Promise<string[]> {
    return page.evaluate(() =>
      Array.from(
        document.querySelectorAll<HTMLElement>('#GridContainerTbl tr[id^="GridContainerRow_"]'),
        (row) => row.innerText,
      ),
    )
  }

  /**
   * Estado da grade numa leitura só: o texto das linhas e, quando o protocolo
   * está numa delas, o número do legado daquela mesma linha.
   *
   * A GeneXus troca a grade inteira (o `innerHTML` do container). Procurar a
   * linha num passo e ler o número no passo seguinte podia pegar a linha do
   * documento antigo depois de a grade nova entrar: ela ficava fora da tela,
   * sem posição para casar com o cabeçalho, e a busca virava "linha encontrada
   * sem o número". Aqui a linha e o cabeçalho saem do mesmo documento, e a
   * próxima leitura (que o laço repete) já vê a grade nova inteira.
   */
  private async gridSnapshot(page: Page, pattern: string): Promise<GridSnapshot> {
    return page.evaluate((patternSource: string): GridSnapshot => {
      const gridRows = Array.from(
        document.querySelectorAll<HTMLElement>('#GridContainerTbl tr[id^="GridContainerRow_"]'),
      )
      const rows = gridRows.map((row) => row.innerText)
      // A linha do protocolo é reconhecida no formato novo e no antigo, e o
      // protocolo tem de terminar ali (o próximo caractere não é dígito): um
      // protocolo maior que começa igual não pode ser confundido com este.
      const protocolLine = new RegExp(patternSource)
      const index = rows.findIndex((text) => protocolLine.test(text))
      if (index === -1) {
        return { rows, sawRow: false }
      }
      const row = gridRows[index]
      if (row === undefined) {
        return { rows, sawRow: true }
      }
      const visible = (element: Element): boolean => {
        const rect = element.getBoundingClientRect()
        return rect.width > 0 && rect.height > 0
      }
      let columnX: number | undefined
      // O cabeçalho é a célula `th`; procurar o texto em qualquer elemento
      // acha antes o rótulo de outro lugar da tela, com outra posição.
      for (const element of document.querySelectorAll('th')) {
        const text = (element.textContent ?? '').trim().toUpperCase()
        if (text === 'NUMERO' && visible(element)) {
          columnX = element.getBoundingClientRect().x
          break
        }
      }
      // Sem o cabeçalho não há como dizer qual célula é o número: as outras
      // colunas também são numéricas (a O.S., por exemplo).
      if (columnX === undefined) {
        return { rows, sawRow: true }
      }
      let best: string | undefined
      let bestDistance = 40
      for (const cell of Array.from(row.children)) {
        if (!visible(cell)) {
          continue
        }
        const value = (cell.textContent ?? '').trim()
        if (!/^\d{1,12}$/.test(value)) {
          continue
        }
        const distance = Math.abs(cell.getBoundingClientRect().x - columnX)
        if (distance <= bestDistance) {
          best = value
          bestDistance = distance
        }
      }
      return best === undefined ? { rows, sawRow: true } : { rows, sawRow: true, number: best }
    }, pattern)
  }

  private async setText(page: Page, field: FieldSelector, value: string): Promise<void> {
    const control = await this.control(page, field)
    await control.fill(value)
  }

  /**
   * Escolhe numa lista. `waitMs` espera a opção aparecer: as listas de
   * Usuário e Sistema do setor só chegam depois da recarga da tela.
   */
  private async setChoice(page: Page, field: FieldSelector, value: string, waitMs = 0): Promise<void> {
    const control = await this.control(page, field)
    const tag = await control.evaluate((element) => element.tagName.toLowerCase())
    if (tag === 'select') {
      const match = await this.findOption(page, field, value, waitMs)
      await control.selectOption({ label: match })
      return
    }
    // Lista da GeneXus: campo de texto que abre as opções.
    await control.click()
    await control.fill(value)
    const option = page.getByRole('option', { name: value, exact: true }).first()
    if ((await option.count()) === 0) {
      // Os nomes que a lista oferecia naquele momento ajudam a corrigir o
      // de-para sem abrir a tela. Nenhum deles é senha.
      const offered = await page
        .getByRole('option')
        .allInnerTexts()
        .catch(() => [] as string[])
      throw this.missingOptionError(field, value, offered)
    }
    await option.click()
  }

  /** A opção que corresponde ao valor, esperando a lista do setor chegar. */
  private async findOption(page: Page, field: FieldSelector, value: string, waitMs: number): Promise<string> {
    const wanted = normalizeChoice(value)
    const deadline = Date.now() + waitMs
    for (;;) {
      const control = await this.control(page, field)
      const options = await control.locator('option').allInnerTexts()
      const matches = options.filter((option) => normalizeChoice(option) === wanted)
      if (matches.length > 1) {
        // Duas opções iguais: escolher uma seria silencioso e poderia lançar
        // no atendente errado.
        throw new LegacyError('fieldRefused', {
          fieldMessage: `${field.labels[0] ?? 'Campo'} aparece mais de uma vez na lista do legado`,
        })
      }
      const [match] = matches
      if (match !== undefined) {
        return match
      }
      if (Date.now() >= deadline) {
        throw this.missingOptionError(field, value, options)
      }
      await page.waitForTimeout(200)
    }
  }

  /**
   * Erro de de-para: leva, para o log, o campo, o valor procurado e os nomes
   * que a lista oferecia quando o robô desistiu. A mensagem ao XET continua a
   * mesma (`fieldMessage`).
   */
  private missingOptionError(
    field: FieldSelector,
    value: string,
    options: readonly string[] = [],
  ): LegacyError {
    const details = { field: field.labels[0] ?? '', value, options }
    const missing = typeof field.missing === 'function' ? field.missing(value) : field.missing
    if (missing !== undefined) {
      return new LegacyError('fieldRefused', { fieldMessage: missing, details })
    }
    return new LegacyError('screenUnknown', {
      cause: new Error(`opção "${value}" não está na lista do campo "${field.labels[0] ?? ''}"`),
      details,
    })
  }

  /** O controle do campo: pelo id da tela real ou pelo rótulo ao lado. */
  private async control(page: Page, field: FieldSelector): Promise<Locator> {
    if (field.id !== undefined) {
      const byId = page.locator(field.id).first()
      if ((await byId.count()) > 0) {
        return byId
      }
    }
    const found = await firstExisting(page, field.labels)
    if (found !== undefined) {
      return found
    }
    throw new LegacyError('screenUnknown', {
      cause: new Error(`campo "${field.labels[0] ?? ''}" não encontrado`),
    })
  }
}

/**
 * Compara o valor do de-para com o rótulo da tela: sem caixa, sem espaços
 * repetidos e sem o sufixo da empresa que o legado põe em alguns nomes
 * (por exemplo, "FULANO DE TAL GCASPP").
 */
export function normalizeChoice(value: string): string {
  return value
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase()
    .replace(/\s+GCASPP$/, '')
}

/** Exportado para teste: o fuso e o formato do campo têm de ser estáveis. */
export function formatFinishedAt(iso: string): string {
  const parts = new Intl.DateTimeFormat('pt-BR', FINISHED_AT_FORMAT).formatToParts(new Date(iso))
  const value = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? ''
  return `${value('day')}/${value('month')}/${value('year')} ${value('hour')}:${value('minute')}`
}

async function visibleText(page: Page): Promise<string> {
  try {
    return await page.locator('body').innerText({ timeout: 2_000 })
  } catch {
    return ''
  }
}

/** A linha da grade traz a linha do protocolo deste chamado, em qualquer formato. */
function rowHasProtocolLine(row: string, pattern: string): boolean {
  return new RegExp(pattern).test(row)
}

/**
 * Uma leitura da grade da lista: o texto de cada linha de dado e, quando o
 * protocolo aparece numa linha (`sawRow`), o número do legado dela. `number`
 * fica vazio se a linha existe mas o número não pôde ser lido naquela leitura.
 */
type GridSnapshot = {
  rows: string[]
  sawRow: boolean
  number?: string
}

/** Como terminou a espera da busca do protocolo na lista. */
type SearchOutcome =
  | { kind: 'found'; legacyNumber: string }
  | { kind: 'absent' }
  | { kind: 'timeout' }

/** Linhas que apareceram depois de uma ação (a tela já pode ter "erro" antes). */
function freshLines(text: string, before: string): string {
  return text
    .split('\n')
    .filter((line) => line.trim() !== '' && !before.includes(line.trim()))
    .join('\n')
}

/** Primeira linha visível com cara de recusa do legado. */
function findFieldError(text: string): string | undefined {
  for (const line of text.split('\n')) {
    const trimmed = line.trim()
    if (trimmed !== '' && SELECTORS.result.fieldError.test(trimmed)) {
      return trimmed
    }
  }
  return undefined
}

/**
 * O motivo do erro em algo que o `JSON.stringify` não descarta: `Error` vira
 * `{ name, message }` (as propriedades do erro não são enumeráveis) e o
 * `cause` encadeado é mantido, para o log dizer o que falhou de verdade.
 */
function describeCause(value: unknown, depth = 0): unknown {
  if (value instanceof Error) {
    const info: Record<string, unknown> = { name: value.name, message: value.message }
    if (value.cause !== undefined && depth < 3) {
      info.cause = describeCause(value.cause, depth + 1)
    }
    return info
  }
  return value
}

function isUnavailable(error: unknown): boolean {
  if (error instanceof Error) {
    return (
      error.message.includes('net::ERR') ||
      error.message.includes('ECONNREFUSED') ||
      error.message.includes('ETIMEDOUT') ||
      error.message.includes('ENOTFOUND')
    )
  }
  return false
}
