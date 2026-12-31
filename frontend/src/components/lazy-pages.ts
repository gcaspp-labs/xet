import { createElement, type ComponentType } from 'react'
import { Deferred } from '@/components/DeferredModule'
import { type Role } from '@/lib/auth'
import {
  loadModule,
  loadedAdminComponents,
  loadedAppComponents,
  type PageComponent,
  type PageLoader,
} from '@/lib/lazy-modules'

function pageLoader(
  load: () => Promise<PageComponent>,
  cached: () => PageComponent | undefined,
): PageLoader {
  return Object.assign(load, { cached })
}

function lazyRoute(load: PageLoader): ComponentType {
  function LazyRoute() {
    return createElement(Deferred, { load })
  }
  return LazyRoute
}

const loadAppLayout = pageLoader(
  async () => (await loadModule('app')).AppLayout,
  () => loadedAppComponents()?.AppLayout,
)
const loadAtendimentos = pageLoader(
  async () => (await loadModule('app')).AtendimentosPage,
  () => loadedAppComponents()?.AtendimentosPage,
)
const loadConversas = pageLoader(
  async () => (await loadModule('app')).ConversasPage,
  () => loadedAppComponents()?.ConversasPage,
)
const loadTicket = pageLoader(
  async () => (await loadModule('app')).TicketPage,
  () => loadedAppComponents()?.TicketPage,
)
const loadContacts = pageLoader(
  async () => (await loadModule('app')).ContactsPage,
  () => loadedAppComponents()?.ContactsPage,
)
const loadOrganizations = pageLoader(
  async () => (await loadModule('app')).OrganizationsPage,
  () => loadedAppComponents()?.OrganizationsPage,
)
const loadNotFound = pageLoader(
  async () => (await loadModule('app')).NotFoundPage,
  () => loadedAppComponents()?.NotFoundPage,
)
const loadDashboard = pageLoader(
  async () => (await loadModule('admin')).DashboardPage,
  () => loadedAdminComponents()?.DashboardPage,
)
const loadClassifications = pageLoader(
  async () => (await loadModule('admin')).ClassificationsPage,
  () => loadedAdminComponents()?.ClassificationsPage,
)
const loadLegacyLaunch = pageLoader(
  async () => (await loadModule('admin')).LegacyLaunchPage,
  () => loadedAdminComponents()?.LegacyLaunchPage,
)
const loadModules = pageLoader(
  async () => (await loadModule('admin')).ModulesPage,
  () => loadedAdminComponents()?.ModulesPage,
)
const loadSubjects = pageLoader(
  async () => (await loadModule('admin')).SubjectsPage,
  () => loadedAdminComponents()?.SubjectsPage,
)
const loadSectors = pageLoader(
  async () => (await loadModule('admin')).SectorsPage,
  () => loadedAdminComponents()?.SectorsPage,
)
const loadUsers = pageLoader(
  async () => (await loadModule('admin')).UsersPage,
  () => loadedAdminComponents()?.UsersPage,
)
const loadConnection = pageLoader(
  async () => (await loadModule('admin')).ConnectionPage,
  () => loadedAdminComponents()?.ConnectionPage,
)

export const AppLayoutRoute = lazyRoute(loadAppLayout)
export const DashboardRoute = lazyRoute(loadDashboard)
export const NotFoundRoute = lazyRoute(loadNotFound)
export const AtendimentosRoute = lazyRoute(loadAtendimentos)
export const ConversasRoute = lazyRoute(loadConversas)
export const ClassificationsRoute = lazyRoute(loadClassifications)
export const LegacyLaunchRoute = lazyRoute(loadLegacyLaunch)
export const ModulesRoute = lazyRoute(loadModules)
export const SubjectsRoute = lazyRoute(loadSubjects)
export const SectorsRoute = lazyRoute(loadSectors)
export const UsersRoute = lazyRoute(loadUsers)
export const ConnectionRoute = lazyRoute(loadConnection)
export const ContactsRoute = lazyRoute(loadContacts)
export const OrganizationsRoute = lazyRoute(loadOrganizations)
export const TicketRoute = lazyRoute(loadTicket)

export type ProtectedRoute = {
  path: string
  Component: ComponentType
  roles?: Role[]
}

export const protectedRoutes: ProtectedRoute[] = [
  { path: '/atendimentos', Component: AtendimentosRoute },
  { path: '/atendimentos/:ticketId', Component: TicketRoute },
  { path: '/chamados', Component: ConversasRoute },
  { path: '/chamados/:ticketId', Component: ConversasRoute },
  { path: '/contatos', Component: ContactsRoute },
  { path: '/orgaos', Component: OrganizationsRoute },
  { path: '/dashboard', Component: DashboardRoute, roles: ['supervisor', 'admin'] },
  { path: '/modulos', Component: ModulesRoute, roles: ['supervisor', 'admin'] },
  { path: '/assuntos', Component: SubjectsRoute, roles: ['supervisor', 'admin'] },
  { path: '/classificacoes', Component: ClassificationsRoute, roles: ['supervisor', 'admin'] },
  { path: '/conexao', Component: ConnectionRoute, roles: ['supervisor', 'admin'] },
  { path: '/admin/setores', Component: SectorsRoute, roles: ['supervisor', 'admin'] },
  { path: '/admin/usuarios', Component: UsersRoute, roles: ['admin'] },
  { path: '/admin/legado', Component: LegacyLaunchRoute },
]

const protectedPathPrefixes = [...new Set(protectedRoutes.map(({ path }) => path.split('/:')[0]))]

export function isProtectedPath(pathname: string) {
  return protectedPathPrefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  )
}
