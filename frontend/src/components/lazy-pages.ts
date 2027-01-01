import { createElement, type ComponentType } from 'react'
import { matchPath } from 'react-router'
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

function pageLoaderFor<C extends { [K in keyof C]: PageComponent }>(
  load: () => Promise<C>,
  cached: () => C | undefined,
) {
  return <K extends keyof C>(name: K): PageLoader =>
    pageLoader(
      async () => (await load())[name],
      () => cached()?.[name],
    )
}

function lazyRoute(load: PageLoader): ComponentType {
  function LazyRoute() {
    return createElement(Deferred, { load })
  }
  return LazyRoute
}

const appPage = pageLoaderFor(() => loadModule('app'), loadedAppComponents)
const adminPage = pageLoaderFor(() => loadModule('admin'), loadedAdminComponents)

export const AppLayoutRoute = lazyRoute(appPage('AppLayout'))
export const NotFoundRoute = lazyRoute(appPage('NotFoundPage'))
const DashboardRoute = lazyRoute(adminPage('DashboardPage'))
const AtendimentosRoute = lazyRoute(appPage('AtendimentosPage'))
const ConversasRoute = lazyRoute(appPage('ConversasPage'))
const ClassificationsRoute = lazyRoute(adminPage('ClassificationsPage'))
const LegacyLaunchRoute = lazyRoute(adminPage('LegacyLaunchPage'))
const ModulesRoute = lazyRoute(adminPage('ModulesPage'))
const SubjectsRoute = lazyRoute(adminPage('SubjectsPage'))
const SectorsRoute = lazyRoute(adminPage('SectorsPage'))
const UsersRoute = lazyRoute(adminPage('UsersPage'))
const ConnectionRoute = lazyRoute(adminPage('ConnectionPage'))
const ContactsRoute = lazyRoute(appPage('ContactsPage'))
const OrganizationsRoute = lazyRoute(appPage('OrganizationsPage'))
const TicketRoute = lazyRoute(appPage('TicketPage'))

type ProtectedRoute = {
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

export function isProtectedPath(pathname: string) {
  return protectedRoutes.some(({ path }) => matchPath({ path, end: true }, pathname) !== null)
}
