// Confere se saiu uma versão nova do app e recarrega sozinho (#623).
// O build grava dist/version.json com o mesmo id embutido no bundle; em `vite dev` nada roda.
declare const __APP_VERSION__: string

const versionUrl = '/version.json'
const reloadedKey = 'xet.app-version-reloaded'
export const VERSION_CHECK_INTERVAL_MS = 5 * 60 * 1000

function runningVersion(): string | null {
  return typeof __APP_VERSION__ === 'string' && __APP_VERSION__ !== '' ? __APP_VERSION__ : null
}

// Qualquer problema na conferência é silencioso: a tela segue como está.
async function publishedVersion(): Promise<string | null> {
  try {
    // /version.json precisa ficar fora de qualquer regra de cache (Cloudflare ou Caddy):
    // se ele for servido do cache, o app não percebe a versão nova.
    const response = await fetch(versionUrl, { cache: 'no-store' })
    if (!response.ok) return null
    const body: unknown = await response.json()
    if (typeof body !== 'object' || body === null) return null
    const id = (body as { id?: unknown }).id
    return typeof id === 'string' && id !== '' ? id : null
  } catch {
    return null
  }
}

// Sem sessionStorage não há como evitar um laço de recargas, então não recarrega.
function alreadyReloaded(id: string): boolean {
  try {
    return sessionStorage.getItem(reloadedKey) === id
  } catch {
    return true
  }
}

function rememberReload(id: string) {
  try {
    sessionStorage.setItem(reloadedKey, id)
  } catch {
    // Sem storage a conferência seguinte trata como já recarregada.
  }
}

export function startVersionCheck() {
  if (!import.meta.env.PROD) return
  const current = runningVersion()
  if (!current) return

  let checking = false
  const check = async () => {
    if (checking || document.visibilityState !== 'visible') return
    checking = true
    try {
      const published = await publishedVersion()
      if (!published || published === current) return
      if (alreadyReloaded(published)) return
      rememberReload(published)
      location.reload()
    } finally {
      checking = false
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void check()
  })
  window.addEventListener('focus', () => void check())
  window.setInterval(() => void check(), VERSION_CHECK_INTERVAL_MS)
  void check()
}
