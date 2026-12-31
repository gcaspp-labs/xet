import type { ComponentType } from 'react'

type LazyModules = {
  app: typeof import('@/lazy-app')
  admin: typeof import('@/lazy-admin')
}
type LazyModuleKey = keyof LazyModules
type PageComponent = ComponentType

const loadedModules = new Map<LazyModuleKey, LazyModules[LazyModuleKey]>()
const pendingModules = new Map<LazyModuleKey, Promise<LazyModules[LazyModuleKey]>>()

const moduleLoaders: { [K in LazyModuleKey]: () => Promise<LazyModules[K]> } = {
  app: () => import('@/lazy-app'),
  admin: async () => (await loadModule('app')).loadAdminModule(),
}

export function loadModule<K extends LazyModuleKey>(key: K): Promise<LazyModules[K]> {
  const loaded = loadedModules.get(key)
  if (loaded) return Promise.resolve(loaded as LazyModules[K])
  const pending = pendingModules.get(key)
  if (pending) return pending as Promise<LazyModules[K]>
  const request = moduleLoaders[key]().then(
    (module) => {
      loadedModules.set(key, module)
      pendingModules.delete(key)
      return module
    },
    (error) => {
      pendingModules.delete(key)
      throw error
    },
  )
  pendingModules.set(key, request)
  return request
}

export async function preloadAppModule() {
  try {
    await loadModule('app')
  } catch {}
}

export type PageLoader = (() => Promise<PageComponent>) & {
  cached: () => PageComponent | undefined
}

export function componentLoader<K extends LazyModuleKey, N extends keyof LazyModules[K]>(
  key: K,
  name: N,
): PageLoader {
  const load = async () => {
    const module = await loadModule(key)
    return module[name] as PageComponent
  }
  const loader = load as PageLoader
  loader.cached = () => {
    const module = loadedModules.get(key) as LazyModules[K] | undefined
    return module?.[name] as PageComponent | undefined
  }
  return loader
}
