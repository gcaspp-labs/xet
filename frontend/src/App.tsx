import { type ComponentType, createElement, useEffect, useRef, useState } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router'
import { RouteLoadError, RouteLoading } from '@/components/RouteFallback'
import { reloadIfNewVersion } from '@/lib/app-version'
import { type Role, useCurrentUser } from '@/lib/auth'
import LoginPage from '@/pages/LoginPage'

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
  admin: () => import('@/lazy-admin'),
}

function loadModule<K extends LazyModuleKey>(key: K): Promise<LazyModules[K]> {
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

type PageLoader = (() => Promise<PageComponent>) & {
  cached: () => PageComponent | undefined
}

function componentLoader(key: LazyModuleKey, name: string): PageLoader {
  const load = async () => {
    const module = (await loadModule(key)) as Record<string, PageComponent>
    return module[name]
  }
  const loader = load as PageLoader
  loader.cached = () => {
    const module = loadedModules.get(key) as Record<string, PageComponent> | undefined
    return module?.[name]
  }
  return loader
}

const loadAppLayout = componentLoader('app', 'AppLayout')
const loadAtendimentos = componentLoader('app', 'AtendimentosPage')
const loadConversas = componentLoader('app', 'ConversasPage')
const loadTicket = componentLoader('app', 'TicketPage')
const loadContacts = componentLoader('app', 'ContactsPage')
const loadOrganizations = componentLoader('app', 'OrganizationsPage')
const loadNotFound = componentLoader('app', 'NotFoundPage')
const loadDashboard = componentLoader('admin', 'DashboardPage')
const loadClassifications = componentLoader('admin', 'ClassificationsPage')
const loadLegacyLaunch = componentLoader('admin', 'LegacyLaunchPage')
const loadModules = componentLoader('admin', 'ModulesPage')
const loadSubjects = componentLoader('admin', 'SubjectsPage')
const loadSectors = componentLoader('admin', 'SectorsPage')
const loadUsers = componentLoader('admin', 'UsersPage')
const loadConnection = componentLoader('admin', 'ConnectionPage')

function focusRecoveredContent() {
  const main = document.querySelector<HTMLElement>('main')
  const heading = main?.querySelector<HTMLElement>('h1')
  const target = heading ?? main
  if (!target) return
  target.tabIndex = -1
  target.focus()
}

type LoadState =
  | { kind: 'loading'; recover: boolean }
  | { kind: 'error'; recover: boolean }
  | { kind: 'ready'; Page: PageComponent; recover: boolean }

function Deferred({ load }: { load: PageLoader }) {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<LoadState>(() => {
    const cached = load.cached()
    return cached
      ? { kind: 'ready', Page: cached, recover: false }
      : { kind: 'loading', recover: false }
  })
  const needsLoad = useRef(state.kind !== 'ready')

  useEffect(() => {
    if (!needsLoad.current) return
    let active = true
    load().then(
      (Page) => {
        needsLoad.current = false
        if (active) {
          setState((current) => ({ kind: 'ready', Page, recover: current.recover }))
        }
      },
      () => {
        if (!active) return
        setState((current) => ({ kind: 'error', recover: current.recover }))
        void reloadIfNewVersion()
      },
    )
    return () => {
      active = false
    }
  }, [load, attempt])

  useEffect(() => {
    if (state.kind !== 'ready' || !state.recover) return
    focusRecoveredContent()
  }, [state])

  const retry = () => {
    needsLoad.current = true
    setState({ kind: 'loading', recover: true })
    setAttempt((current) => current + 1)
  }

  if (state.kind === 'loading') return <RouteLoading focus={state.recover} />
  if (state.kind === 'error') return <RouteLoadError onRetry={retry} focus={state.recover} />
  return createElement(state.Page)
}

function lazyRoute(load: PageLoader) {
  function LazyRoute() {
    return <Deferred load={load} />
  }
  return LazyRoute
}

const AppLayoutRoute = lazyRoute(loadAppLayout)
const DashboardRoute = lazyRoute(loadDashboard)
const NotFoundRoute = lazyRoute(loadNotFound)
const AtendimentosRoute = lazyRoute(loadAtendimentos)
const ConversasRoute = lazyRoute(loadConversas)
const ClassificationsRoute = lazyRoute(loadClassifications)
const LegacyLaunchRoute = lazyRoute(loadLegacyLaunch)
const ModulesRoute = lazyRoute(loadModules)
const SubjectsRoute = lazyRoute(loadSubjects)
const SectorsRoute = lazyRoute(loadSectors)
const UsersRoute = lazyRoute(loadUsers)
const ConnectionRoute = lazyRoute(loadConnection)
const ContactsRoute = lazyRoute(loadContacts)
const OrganizationsRoute = lazyRoute(loadOrganizations)
const TicketRoute = lazyRoute(loadTicket)

const protectedPrefixes = [
  '/atendimentos',
  '/chamados',
  '/contatos',
  '/orgaos',
  '/dashboard',
  '/modulos',
  '/assuntos',
  '/classificacoes',
  '/conexao',
  '/admin',
]

function isProtectedPath(pathname: string) {
  return protectedPrefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  )
}

function RequireAuth() {
  const { data: user, isPending } = useCurrentUser()
  if (isPending) {
    return null
  }
  if (!user) {
    return <Navigate to="/login" replace />
  }
  return <Outlet />
}

function Home() {
  const { data: user } = useCurrentUser()
  return <Navigate to={user?.role === 'agent' ? '/atendimentos' : '/dashboard'} replace />
}

function RequireRole({ roles }: { roles: Role[] }) {
  const { data: user } = useCurrentUser()
  if (!user || !roles.includes(user.role)) {
    return <Navigate to="/" replace />
  }
  return <Outlet />
}

export default function App() {
  const { pathname } = useLocation()

  useEffect(() => {
    if (!isProtectedPath(pathname)) return
    void loadModule('app').catch(() => {})
  }, [pathname])

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppLayoutRoute />}>
          <Route path="/" element={<Home />} />
          <Route path="/atendimentos" element={<AtendimentosRoute />} />
          <Route path="/atendimentos/:ticketId" element={<TicketRoute />} />
          <Route path="/chamados" element={<ConversasRoute />} />
          <Route path="/chamados/:ticketId" element={<ConversasRoute />} />
          <Route path="/contatos" element={<ContactsRoute />} />
          <Route path="/orgaos" element={<OrganizationsRoute />} />
          <Route element={<RequireRole roles={['supervisor', 'admin']} />}>
            <Route path="/dashboard" element={<DashboardRoute />} />
            <Route path="/modulos" element={<ModulesRoute />} />
            <Route path="/assuntos" element={<SubjectsRoute />} />
            <Route path="/classificacoes" element={<ClassificationsRoute />} />
            <Route path="/conexao" element={<ConnectionRoute />} />
            <Route path="/admin/setores" element={<SectorsRoute />} />
          </Route>
          <Route element={<RequireRole roles={['admin']} />}>
            <Route path="/admin/usuarios" element={<UsersRoute />} />
          </Route>
          <Route path="/admin/legado" element={<LegacyLaunchRoute />} />

          <Route path="*" element={<NotFoundRoute />} />
        </Route>
      </Route>
    </Routes>
  )
}
