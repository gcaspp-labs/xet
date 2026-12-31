import type { ComponentType } from 'react'

type LazyModules = {
  app: (typeof import('@/lazy-app'))['appComponents']
  admin: (typeof import('@/lazy-admin'))['adminComponents']
}
type LazyModuleKey = keyof LazyModules
export type PageComponent = ComponentType

const loadedModules = new Map<LazyModuleKey, LazyModules[LazyModuleKey]>()
const pendingModules = new Map<LazyModuleKey, Promise<LazyModules[LazyModuleKey]>>()
let appModule: Promise<typeof import('@/lazy-app')> | null = null

function loadAppModule(): Promise<typeof import('@/lazy-app')> {
  if (!appModule) {
    appModule = import('@/lazy-app').catch((error) => {
      appModule = null
      throw error
    })
  }
  return appModule
}

const moduleLoaders: { [K in LazyModuleKey]: () => Promise<LazyModules[K]> } = {
  app: async () => (await loadAppModule()).appComponents,
  admin: async () => (await (await loadAppModule()).loadAdminModule()).adminComponents,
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

export function loadedAppComponents() {
  return loadedModules.get('app') as LazyModules['app'] | undefined
}

export function loadedAdminComponents() {
  return loadedModules.get('admin') as LazyModules['admin'] | undefined
}
