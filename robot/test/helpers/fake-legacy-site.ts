import { createServer } from 'node:http'
import type { IncomingMessage, Server, ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'

/**
 * Tela falsa do legado, para testar a navegação do adaptador real sem tocar no
 * 4R. Ela imita a estrutura que o mapa da tela real encontrou: login GeneXus,
 * menu Movimentos → Atendimentos → Técnicos aberto por hover, a lista de
 * Atendimentos Cadastrados com o "Inserir", a grade com colunas de código
 * escondidas e o Cadastro de Atendimentos.
 *
 * Nenhum dado real: usuário, senha e valores dos campos são fictícios.
 */

export type FakeLaunch = {
  status: string
  finishedAt: string
  contactName: string
  clientCode: string
  sector: string
  user: string
  system: string
  classification: string
  request: string
  solution: string
}

export type FakeLegacySite = {
  baseUrl: string
  launches: FakeLaunch[]
  loginCount: number
  noticesShown: number
  /** Quando a última página da "Pesquisa de Clientes" foi servida (epoch ms). */
  clientLookupServedAt: number | undefined
  /** Quantas buscas foram servidas pelo caminho de navegação no mesmo documento. */
  liveSearchCount: number
  close(): Promise<void>
}

export type FakeLegacyOptions = {
  /**
   * Imita a tela real de hoje, em que "Concluído (data e hora)" vem
   * desabilitado: o robô não preenche e segue.
   */
  finishedAtReadonly?: boolean
  /**
   * Imita a página inicial real, que monta o menu por script alguns segundos
   * depois de o documento carregar.
   */
  menuDelayMs?: number
  /**
   * A lista ignora o filtro da Solicitação: imita uma busca que não chegou a
   * ser aplicada (o robô não pode concluir "nunca foi lançado").
   */
  ignoreSearch?: boolean
  /**
   * A grade chega vazia e só é preenchida depois deste tempo: imita a recarga
   * da GeneXus, que mostra a grade vazia enquanto busca. Vale para a lista de
   * Atendimentos Cadastrados (o `find` não pode concluir "nunca foi lançado"
   * antes de a linha aparecer) e para a "Pesquisa de Clientes" (o robô não
   * pode concluir "Cliente não encontrado" antes de as linhas desenharem).
   * Combinado com `emptyClientLookup`, atrasa também a lista vazia de verdade:
   * a grade — com as linhas, o campo escondido e a paginação — só aparece
   * depois do atraso.
   */
  gridDelayMs?: number
  /**
   * A "Pesquisa de Clientes" abre sem nenhum cliente: imita a lista vazia de
   * verdade, que só vale depois de estável (a grade vazia enquanto busca não é
   * lista vazia).
   */
  emptyClientLookup?: boolean
  /**
   * A grade da "Pesquisa de Clientes" já aparece com a paginação e o campo
   * escondido, mas sem linhas; os clientes só chegam depois deste tempo. Imita
   * a tela que desenha a barra de páginas antes do resultado, caso diferente do
   * `gridDelayMs` (que atrasa a grade inteira, inclusive a paginação). Com o
   * atraso abaixo de `SEARCH_SETTLE_MS`, as linhas chegam antes de a grade
   * vazia parecer estável. Usa-se no lugar de `gridDelayMs`.
   */
  clientRowsDelayMs?: number
  /**
   * O estado do botão "Próximo" não pode ser lido (a tela falha ao responder o
   * `classList`): imita a tela que não deixa o robô provar que não há próxima
   * página. Não pode virar "Cliente não encontrado".
   */
  unreadableNextButton?: boolean
  /**
   * A busca da lista responde atualizando a grade no mesmo documento, sem
   * recarregar a página: imita a GeneXus que devolve a consulta por baixo. O
   * robô não pode depender só de o documento trocar para saber que a lista
   * respondeu.
   */
  asyncSearch?: boolean
  /**
   * A busca muda o endereço no mesmo documento (`hash` ou `pushState`) e só
   * depois atualiza a grade, com o atraso de `gridDelayMs`: imita a GeneXus
   * que altera a URL sem recarregar. Essa navegação não pode contar como
   * lista recarregada.
   */
  sameDocumentSearch?: 'hash' | 'pushState'
  /** Lançamentos que a lista já tem quando o robô entra (sem passar pelo cadastro). */
  seedLaunches?: readonly FakeLaunch[]
  classificationDelayMs?: number
  postLoginAlert?: boolean
  loginDelayMs?: number
  loginErrorMessage?: string
}

const ROBOT_USER = 'robo'
const ROBOT_PASSWORD = 'segredo-de-teste'
const FIRST_NUMBER = 700001

/** Clientes fictícios da "Pesquisa de Clientes" (a chave é o que a tela aceita). */
const FAKE_CLIENTS: readonly { code: string; name: string }[] = [
  { code: '111', name: 'Cliente de Teste Um' },
  { code: '222', name: 'Cliente de Teste Dois' },
  { code: '333', name: 'Cliente de Teste Três' },
  { code: '444', name: 'Cliente de Teste Quatro' },
  { code: '555', name: 'Cliente de Teste Cinco' },
]
/** A pesquisa real mostra dez linhas por página; aqui são duas para paginar. */
const CLIENTS_PER_PAGE = 2

/** Setores fictícios, cada um com as suas listas de usuários, sistemas e classificações. */
const FAKE_SECTORS: readonly {
  name: string
  users: readonly string[]
  systems: readonly string[]
  classifications: readonly string[]
}[] = [
  {
    name: 'Setor de Teste',
    users: ['Atendente de Teste', 'Atendente Dois'],
    systems: ['Sistema de Teste'],
    classifications: ['Abertura do Exercício', 'Dúvidas na execução', 'Erros'],
  },
  { name: 'Setor Sem Nada', users: [], systems: [], classifications: [] },
  {
    name: 'Setor Outro',
    users: ['Atendente de Teste'],
    systems: ['Sistema de Teste'],
    classifications: ['Classificação do Outro'],
  },
]
const TRANSPARENT_GIF =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=='

export async function startFakeLegacySite(options: FakeLegacyOptions = {}): Promise<FakeLegacySite> {
  const state = {
    launches: [...(options.seedLaunches ?? [])] as FakeLaunch[],
    loginCount: 0,
    noticesShown: 0,
    sessions: new Set<string>(),
    nextSessionId: 0,
    /**
     * Último filtro de busca de cada sessão. O 4R guarda o filtro e a lista
     * abre filtrada mesmo sem o parâmetro no endereço; cada login tem o seu,
     * e uma sessão nova começa limpa.
     */
    filters: new Map<string, string>(),
    noticeShownOnce: false,
    finishedAtReadonly: options.finishedAtReadonly ?? false,
    menuDelayMs: options.menuDelayMs ?? 0,
    ignoreSearch: options.ignoreSearch ?? false,
    gridDelayMs: options.gridDelayMs ?? 0,
    emptyClientLookup: options.emptyClientLookup ?? false,
    clientRowsDelayMs: options.clientRowsDelayMs ?? 0,
    unreadableNextButton: options.unreadableNextButton ?? false,
    asyncSearch: options.asyncSearch ?? false,
    sameDocumentSearch: options.sameDocumentSearch,
    classificationDelayMs: options.classificationDelayMs ?? 0,
    postLoginAlert: options.postLoginAlert ?? false,
    loginDelayMs: options.loginDelayMs ?? 0,
    loginErrorMessage: options.loginErrorMessage ?? 'Usuário ou senha inválidos',
    liveSearchCount: 0,
    clientLookupServedAt: undefined as number | undefined,
  }

  const server = createServer((request, response) => {
    void handle(state, request, response)
  })
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const address = server.address() as AddressInfo

  return {
    baseUrl: `http://127.0.0.1:${address.port}/`,
    get launches() {
      return state.launches
    },
    get loginCount() {
      return state.loginCount
    },
    get noticesShown() {
      return state.noticesShown
    },
    get clientLookupServedAt() {
      return state.clientLookupServedAt
    },
    get liveSearchCount() {
      return state.liveSearchCount
    },
    close: () => closeServer(server),
  }
}

type State = {
  launches: FakeLaunch[]
  loginCount: number
  noticesShown: number
  sessions: Set<string>
  nextSessionId: number
  filters: Map<string, string>
  noticeShownOnce: boolean
  finishedAtReadonly: boolean
  menuDelayMs: number
  ignoreSearch: boolean
  gridDelayMs: number
  emptyClientLookup: boolean
  clientRowsDelayMs: number
  unreadableNextButton: boolean
  asyncSearch: boolean
  sameDocumentSearch: 'hash' | 'pushState' | undefined
  classificationDelayMs: number
  postLoginAlert: boolean
  loginDelayMs: number
  loginErrorMessage: string
  liveSearchCount: number
  clientLookupServedAt: number | undefined
}

async function handle(state: State, request: IncomingMessage, response: ServerResponse): Promise<void> {
  const url = new URL(request.url ?? '/', 'http://127.0.0.1')
  const method = request.method ?? 'GET'
  const session = sessionOf(state, request)

  if (method === 'POST' && url.pathname === '/entrar') {
    const body = await readBody(request)
    if (state.loginDelayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, state.loginDelayMs))
    }
    if (body.get('usuario') === ROBOT_USER && body.get('senha') === ROBOT_PASSWORD) {
      const sessionId = String((state.nextSessionId += 1))
      state.sessions.add(sessionId)
      state.loginCount += 1
      response.writeHead(303, { Location: '/', 'Set-Cookie': `sessao=${sessionId}; Path=/` })
      response.end()
      return
    }
    send(response, 401, loginPage(state.loginErrorMessage))
    return
  }

  if (session === undefined) {
    send(response, 200, loginPage())
    return
  }

  if (method === 'POST' && url.pathname === '/novo') {
    const body = await readBody(request)
    const launch: FakeLaunch = {
      status: body.get('status') ?? '',
      finishedAt: body.get('concluido') ?? '',
      contactName: body.get('contato') ?? '',
      clientCode: body.get('cliente') ?? '',
      sector: body.get('setor') ?? '',
      user: body.get('usuario') ?? '',
      system: body.get('sistema') ?? '',
      classification: body.get('classificacao') ?? '',
      request: body.get('solicitacao') ?? '',
      solution: body.get('solucao') ?? '',
    }
    state.launches.push(launch)
    // O legado não devolve o número num aviso: grava e volta para a lista,
    // que abre filtrada por Status = PENDENTE (o lançamento é CONCLUÍDO).
    response.writeHead(303, { Location: '/tecnicos?status=P' })
    response.end()
    return
  }

  switch (url.pathname) {
    case '/':
      send(response, 200, menuPage(state))
      return
    case '/tecnicos': {
      // O 4R guarda o último filtro da sessão: sem o parâmetro no endereço
      // (como no retorno do cadastro para a lista), a lista abre filtrada.
      const search = resolveSearch(state, session, url)
      // A resposta pedida pela navegação no mesmo documento chega sem o atraso
      // da grade: o atraso é aplicado pelo script da própria página.
      const live = url.searchParams.get('ao_vivo') === '1'
      if (live) {
        state.liveSearchCount += 1
      }
      send(
        response,
        200,
        techniciansPage(state, search, url.searchParams.get('status') ?? 'P', live),
      )
      return
    }
    case '/prompt-cliente':
      state.clientLookupServedAt = Date.now()
      send(
        response,
        200,
        clientLookupPage(Number(url.searchParams.get('pagina') ?? '1'), {
          gridDelayMs: state.gridDelayMs,
          emptyClientLookup: state.emptyClientLookup,
          clientRowsDelayMs: state.clientRowsDelayMs,
          unreadableNextButton: state.unreadableNextButton,
        }),
      )
      return
    case '/novo':
      send(
        response,
        200,
        registrationPage(state, {
          client: url.searchParams.get('cliente') ?? undefined,
          sector: url.searchParams.get('setor') ?? undefined,
        }),
      )
      return
    default:
      send(response, 404, page('Não encontrado', '<h1>Não encontrado</h1>'))
  }
}

/** A sessão do cookie, quando ele aponta para um login válido. */
function sessionOf(state: State, request: IncomingMessage): string | undefined {
  for (const part of (request.headers.cookie ?? '').split(';')) {
    const [name, value] = part.trim().split('=')
    if (name === 'sessao' && value !== undefined && state.sessions.has(value)) {
      return value
    }
  }
  return undefined
}

/**
 * Filtro de busca da lista nesta sessão: o parâmetro do endereço vale e fica
 * guardado; sem ele, a lista abre com o último filtro da sessão, como o 4R.
 */
function resolveSearch(state: State, session: string, url: URL): string {
  const fromAddress = url.searchParams.get('busca')
  if (fromAddress !== null) {
    state.filters.set(session, fromAddress)
    return fromAddress
  }
  return state.filters.get(session) ?? ''
}

async function readBody(request: IncomingMessage): Promise<URLSearchParams> {
  const chunks: Buffer[] = []
  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
  }
  return new URLSearchParams(Buffer.concat(chunks).toString('utf8'))
}

function loginPage(error = ''): string {
  return page(
    'Autenticação',
    `<h1>Autenticação</h1>
     ${error === '' ? '' : `<p role="alert">${escapeHtml(error)}</p>`}
     <form method="post" action="/entrar">
       <table>
         <tr><td><label for="vUSUARIOLOGO">Usuário</label></td>
             <td><input id="vUSUARIOLOGO" name="usuario" type="text"></td></tr>
         <tr><td><label for="vUSUARIOSENHA">Senha</label></td>
             <td><input id="vUSUARIOSENHA" name="senha" type="password"></td></tr>
       </table>
       <input type="image" id="IMAGE2" alt="Confirmar" src="${TRANSPARENT_GIF}">
     </form>`,
  )
}

function menuPage(state: State): string {
  const notice =
    state.noticeShownOnce || state.noticesShown > 0
      ? ''
      : `<div role="dialog" aria-label="Aviso">
           <p>Aniversariantes do dia</p>
           <button type="button" onclick="this.closest('[role=dialog]').remove()">Fechar</button>
         </div>`
  if (!state.noticeShownOnce) {
    state.noticeShownOnce = true
    state.noticesShown += 1
  }

  const alert = state.postLoginAlert ? '<script>alert("Sua senha expira em 5 dias.")</script>' : ''
  const body = `${alert}${notice}
     <table class="ThemeClassicMenu">
       <tr>
         <td class="ThemeClassicMainItem">
           <span class="ThemeClassicMainFolderText">Movimentos</span>
           <div class="sub ThemeClassicSubMenu" style="display:none">
             <table><tr>
               <td class="ThemeClassicMenuItemText"><span>Atendimentos</span>
                 <div class="sub" style="display:none">
                   <table><tr>
                     <td class="ThemeClassicMenuFolderText">Recepção</td>
                     <td class="ThemeClassicMenuItemText"><a href="/tecnicos">Técnicos</a></td>
                   </tr></table>
                 </div>
               </td>
             </tr></table>
           </div>
         </td>
       </tr>
     </table>
     <style>
       .ThemeClassicMainItem:hover > .sub,
       .ThemeClassicMenuItemText:hover > .sub { display: block !important; }
       .sub { position: absolute; background: #fff; border: 1px solid #999; padding: 4px; }
     </style>`

  if (state.menuDelayMs <= 0) {
    return page('Home Principal', body)
  }
  // A tela real não entrega o menu no HTML: ele aparece depois, por script.
  return page(
    'Home Principal',
    `<div id="conteudo"></div>
     <script>setTimeout(function () {
       document.getElementById('conteudo').innerHTML = ${JSON.stringify(body)}
     }, ${state.menuDelayMs})</script>`,
  )
}

function techniciansPage(state: State, search: string, status: string, live = false): string {
  const rows = state.launches
    .map((launch, index) => ({ launch, number: String(FIRST_NUMBER + index) }))
    .filter(
      ({ launch }) =>
        (state.ignoreSearch || search === '' || launch.request.includes(search)) &&
        (status === '' || launch.status === status),
    )

  const statusOptions = [
    ['', 'SELECIONE'],
    ['A', 'CONCLUÍDO'],
    ['P', 'PENDENTE'],
    ['R', 'RETORNO'],
    ['C', 'CANCELADO'],
  ]
    .map(([value, label]) => `<option value="${value}"${value === status ? ' selected' : ''}>${label}</option>`)
    .join('')

  const body =
    rows.length === 0
      ? ''
      : `<table id="GridContainerTbl">
           <tr>
             <th style="display:none">ID</th>
             <th>NUMERO</th>
             <th>SOLICITAÇÃO</th>
           </tr>
           ${rows
             .map(
               ({ launch, number }, index) =>
                 `<tr id="GridContainerRow_${String(index + 1).padStart(4, '0')}">
                    <td style="display:none">99${index}</td>
                    <td>${escapeHtml(number)}</td>
                    <td>${escapeHtml(launch.request)}</td>
                  </tr>`,
             )
             .join('')}
         </table>`

  // A recarga da GeneXus mostra a grade vazia e só depois as linhas.
  const grid =
    !live && state.gridDelayMs > 0 && rows.length > 0
      ? `<div id="grade"></div>
         <script>setTimeout(function () {
           document.getElementById('grade').innerHTML = ${JSON.stringify(body)}
         }, ${state.gridDelayMs})</script>`
      : body

  // A GeneXus pode responder a busca no mesmo documento. O robô não pode
  // depender só da troca da página para saber que a lista respondeu.
  const asyncSearchScript = state.asyncSearch
    ? `<script>(function () {
         var form = document.querySelector('form')
         form.addEventListener('submit', function (event) {
           event.preventDefault()
           var params = new URLSearchParams(new FormData(form))
           fetch(form.action + '?' + params.toString())
             .then(function (response) { return response.text() })
             .then(function (html) {
               var parsed = new DOMParser().parseFromString(html, 'text/html')
               var source = parsed.getElementById('lista-grade')
               var target = document.getElementById('lista-grade')
               if (source !== null && target !== null) {
                 target.innerHTML = source.innerHTML
               }
             })
         })
       })()</script>`
    : ''

  // A busca pode mudar só o endereço, no mesmo documento, e trazer a grade
  // depois. Essa navegação não é recarga da lista: o robô tem de esperar a
  // grade, não o evento de navegação.
  const sameDocumentSearchScript =
    state.sameDocumentSearch === undefined
      ? ''
      : `<script>(function () {
         var form = document.querySelector('form')
         form.addEventListener('submit', function (event) {
           event.preventDefault()
           var params = new URLSearchParams(new FormData(form))
           if (${JSON.stringify(state.sameDocumentSearch)} === 'hash') {
             location.hash = params.toString()
           } else {
             history.pushState({}, '', '?' + params.toString())
           }
           fetch(form.action + '?' + params.toString() + '&ao_vivo=1')
             .then(function (response) { return response.text() })
             .then(function (html) {
               setTimeout(function () {
                 var parsed = new DOMParser().parseFromString(html, 'text/html')
                 var source = parsed.getElementById('lista-grade')
                 var target = document.getElementById('lista-grade')
                 if (source !== null && target !== null) {
                   target.innerHTML = source.innerHTML
                 }
               }, ${state.gridDelayMs})
             })
         })
       })()</script>`

  return page(
    'Atendimentos Cadastrados',
    `<h1>Atendimentos Cadastrados</h1>
     <table id="layout">
       <tr><td>Layout da tela</td><td>Fora da grade</td></tr>
     </table>
     <form method="get" action="/tecnicos">
       <label for="vATENDIMENTOSTATUS">STATUS</label>
       <select id="vATENDIMENTOSTATUS" name="status" onchange="this.form.submit()">${statusOptions}</select>
       <label for="vATENDIMENTOCONTEUDOTEXTO">SOLICITAÇÃO</label>
       <input id="vATENDIMENTOCONTEUDOTEXTO" name="busca" type="text" value="${escapeHtml(search)}">
     </form>
     <input type="image" id="INSERT" title="Inserir" alt="Inserir" src="${TRANSPARENT_GIF}"
            onclick="location.href='/novo';return false">
     <div id="lista-grade">${grid}</div>
     ${asyncSearchScript}
     ${sameDocumentSearchScript}`,
  )
}

/**
 * A "Pesquisa de Clientes" que a lupa abre num quadro da página. Escolher uma
 * linha volta para o cadastro com o cliente e o setor escolhidos — é o que
 * recarrega a tela no legado real e refaz as listas de Usuário e Sistema.
 */
type ClientLookupOptions = {
  gridDelayMs: number
  emptyClientLookup: boolean
  clientRowsDelayMs: number
  unreadableNextButton: boolean
}

function clientLookupPage(pageNumber: number, options: ClientLookupOptions): string {
  const { gridDelayMs, emptyClientLookup: empty, clientRowsDelayMs, unreadableNextButton } = options
  const clients = empty ? [] : FAKE_CLIENTS
  const pages = Math.max(1, Math.ceil(clients.length / CLIENTS_PER_PAGE))
  const current = Math.min(Math.max(1, Number.isFinite(pageNumber) ? pageNumber : 1), pages)
  const shown = clients.slice((current - 1) * CLIENTS_PER_PAGE, current * CLIENTS_PER_PAGE)

  // A grade real guarda as linhas (com a CHAVE, que fica escondida) neste campo.
  const gridFor = (rowsShown: readonly { code: string; name: string }[]): string => {
    const rows = rowsShown
      .map(
        ({ code, name }, index) => `<tr>
       <td>${escapeHtml(name)}</td>
       <td style="display:none">${escapeHtml(code)}</td>
       <td><input type="image" id="vSELECT_${String(index + 1).padStart(4, '0')}" alt="Escolher"
            src="${TRANSPARENT_GIF}"
            onclick="parent.location.href='/novo?cliente=${encodeURIComponent(code)}&setor=' + encodeURIComponent(parent.document.getElementById('ATENDIMENTOSETORID').value); return false"></td>
     </tr>`,
      )
      .join('')
    const data = JSON.stringify(rowsShown.map(({ code, name }) => [name, code, 'Municipio de Teste']))
    const paging = (name: string, title: string, target: number, disabled: boolean): string => {
      const classes = `PagingButtons${name}${disabled ? ' gx-grid-paging-disabled' : ''}`
      const action = disabled ? '' : ` onclick="location.href='/prompt-cliente?pagina=${target}'"`
      return `<span class="${classes}" title="${title}"${action}>&nbsp;&nbsp;</span>`
    }
    return `<table>
       <tr><th>RAZÃO SOCIAL</th><th style="display:none">CHAVE</th><th></th></tr>
       ${rows}
     </table>
     <input type="hidden" name="GridContainerDataV" value="${escapeHtml(data)}">
     <div class="gx-grid-paging-bar">
       ${paging('First', 'Primeiro', 1, current === 1)}
       ${paging('Previous', 'Anterior', current - 1, current === 1)}
       ${paging('Next', 'Próximo', current + 1, current === pages)}
       ${paging('Last', 'Último', pages, current === pages)}
     </div>`
  }

  const grid = ((): string => {
    // A tela que desenha a grade vazia (paginação e campo escondido) e só
    // depois recebe os clientes: as linhas chegam antes de a grade vazia
    // parecer estável, então o robô tem de esperar, não concluir "lista vazia".
    if (clientRowsDelayMs > 0) {
      return `<div id="grade">${gridFor([])}</div>
         <script>setTimeout(function () {
           document.getElementById('grade').innerHTML = ${JSON.stringify(gridFor(shown))}
         }, ${clientRowsDelayMs})</script>`
    }
    // A GeneXus mostra a grade vazia enquanto busca e só depois desenha o
    // resultado: as linhas ou a lista vazia de verdade. Enquanto o atraso corre,
    // a grade ainda não existe — nem as linhas, nem a lista vazia, nem a
    // paginação —, então vazio por um instante não é "lista vazia".
    if (gridDelayMs > 0) {
      return `<div id="grade"></div>
         <script>setTimeout(function () {
           document.getElementById('grade').innerHTML = ${JSON.stringify(gridFor(shown))}
         }, ${gridDelayMs})</script>`
    }
    return gridFor(shown)
  })()

  const breakNext = unreadableNextButton
    ? `<script>(function () {
         var next = document.querySelector('.PagingButtonsNext')
         if (next !== null) {
           Object.defineProperty(next, 'classList', {
             get: function () { throw new Error('estado do botão indisponível') },
           })
         }
       })()</script>`
    : ''

  return page(
    'Pesquisa de Clientes',
    `<h1>Pesquisa de Clientes</h1>
     ${grid}
     ${breakNext}`,
  )
}

type RegistrationSelection = {
  client?: string | undefined
  sector?: string | undefined
}

function registrationPage(state: State, selection: RegistrationSelection = {}): string {
  const finishedAt = state.finishedAtReadonly
    ? '<input id="ATENDIMENTOATENDIDODATAHORA" type="text" disabled>'
    : '<input id="ATENDIMENTOATENDIDODATAHORA" name="concluido" type="text">'

  const sector = FAKE_SECTORS.find((item) => item.name === selection.sector)
  const client = FAKE_CLIENTS.find((item) => item.code === selection.client)
  const options = (values: readonly string[], selected?: string): string =>
    values
      .map(
        (value) =>
          `<option${value === selected ? ' selected' : ''}>${escapeHtml(value)}</option>`,
      )
      .join('')
  const classificationValues = sector?.classifications ?? []
  const classificationOptions = options(classificationValues)
  const classificationSelect =
    state.classificationDelayMs > 0
      ? `<select id="CLASSIFICACAOID" name="classificacao">
           <option value="">SELECIONE</option>
         </select>
         <script>setTimeout(function () {
           document.getElementById('CLASSIFICACAOID').innerHTML =
             ${JSON.stringify(`<option value="">SELECIONE</option>${classificationOptions}`)}
         }, ${state.classificationDelayMs})</script>`
      : `<select id="CLASSIFICACAOID" name="classificacao">
           <option value="">SELECIONE</option>${classificationOptions}
         </select>`

  return page(
    'Atendimento',
    `<h1>Cadastro de Atendimentos</h1>
     <form method="post" action="/novo">
       <table>
         <tr><td><label for="ATENDIMENTOSTATUS">Status</label></td><td>
           <select id="ATENDIMENTOSTATUS" name="status">
             <option value="">SELECIONE</option>
             <option value="A">CONCLUÍDO</option>
             <option value="P" selected>PENDENTE</option>
             <option value="R">RETORNO</option>
             <option value="C">CANCELADO</option>
           </select>
         </td></tr>
         <tr><td><label for="ATENDIMENTOATENDIDODATAHORA">Concluído (data e hora)</label></td><td>${finishedAt}</td></tr>
         <tr><td><label for="ATENDIMENTOCONTATODESCRICAO">Contato</label></td><td><input id="ATENDIMENTOCONTATODESCRICAO" name="contato" type="text"></td></tr>
         <tr><td><label for="CLIENTEID">Cliente</label></td><td>
           <input id="CLIENTEID" name="cliente" type="text" value="${escapeHtml(selection.client ?? '')}">
           <input type="image" id="PROMPT" alt="Pesquisa de Clientes" src="${TRANSPARENT_GIF}"
                  onclick="document.getElementById('prompt-frame').src='/prompt-cliente';document.getElementById('prompt').style.display='block';return false">
           <input id="CLIENTERAZAOSOCIAL" type="text" readonly value="${escapeHtml(client?.name ?? '')}">
         </td></tr>
         <tr><td><label for="ATENDIMENTOSETORID">Setor</label></td><td>
           <select id="ATENDIMENTOSETORID" name="setor">
             <option>SELECIONE</option>${options(
               FAKE_SECTORS.map((item) => item.name),
               selection.sector,
             )}
           </select>
         </td></tr>
         <tr><td><label for="USUARIOID">Usuário</label></td><td>
           <select id="USUARIOID" name="usuario">
             <option>SELECIONE</option>${options(sector?.users ?? [])}
           </select>
         </td></tr>
         <tr><td><label for="SISTEMACODIGO">Sistema</label></td><td>
           <select id="SISTEMACODIGO" name="sistema">
             <option>SELECIONE</option>${options(sector?.systems ?? [])}
           </select>
         </td></tr>
         <tr><td><span id="TEXTBLOCKCLASSIFICACAOID">CLASSIFICAÇÃO</span></td><td>
           ${classificationSelect}
         </td></tr>
         <tr><td><label for="ATENDIMENTOCONTEUDOTEXTO">Solicitação</label></td><td><textarea id="ATENDIMENTOCONTEUDOTEXTO" name="solicitacao"></textarea></td></tr>
         <tr><td><label for="ATENDIMENTOSOLUCAOTEXTO">Solução</label></td><td><textarea id="ATENDIMENTOSOLUCAOTEXTO" name="solucao"></textarea></td></tr>
       </table>
       <div id="prompt" style="display:none"><iframe id="prompt-frame" width="720" height="400"></iframe></div>
       <input type="button" value="Confirmar" onclick="document.forms[0].submit()">
     </form>`,
  )
}

function page(title: string, body: string): string {
  return `<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><title>${escapeHtml(title)}</title></head>
<body>${body}</body>
</html>`
}

function send(response: ServerResponse, status: number, html: string): void {
  response.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' })
  response.end(html)
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function closeServer(server: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((error) => (error === undefined ? resolve() : reject(error)))
  })
}
