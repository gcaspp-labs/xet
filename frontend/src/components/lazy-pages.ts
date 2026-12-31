import { createElement, type ComponentType } from 'react'
import { Deferred } from '@/components/DeferredModule'
import { loadModule, type PageComponent, type PageLoader } from '@/lib/lazy-modules'

function pageLoader(load: () => Promise<PageComponent>): PageLoader {
  let cached: PageComponent | undefined
  return Object.assign(
    async () => {
      cached = await load()
      return cached
    },
    { cached: () => cached },
  )
}

function lazyRoute(load: PageLoader): ComponentType {
  function LazyRoute() {
    return createElement(Deferred, { load })
  }
  return LazyRoute
}

const loadAppLayout = pageLoader(async () => (await loadModule('app')).AppLayout)
const loadAtendimentos = pageLoader(async () => (await loadModule('app')).AtendimentosPage)
const loadConversas = pageLoader(async () => (await loadModule('app')).ConversasPage)
const loadTicket = pageLoader(async () => (await loadModule('app')).TicketPage)
const loadContacts = pageLoader(async () => (await loadModule('app')).ContactsPage)
const loadOrganizations = pageLoader(async () => (await loadModule('app')).OrganizationsPage)
const loadNotFound = pageLoader(async () => (await loadModule('app')).NotFoundPage)
const loadDashboard = pageLoader(async () => (await loadModule('admin')).DashboardPage)
const loadClassifications = pageLoader(async () => (await loadModule('admin')).ClassificationsPage)
const loadLegacyLaunch = pageLoader(async () => (await loadModule('admin')).LegacyLaunchPage)
const loadModules = pageLoader(async () => (await loadModule('admin')).ModulesPage)
const loadSubjects = pageLoader(async () => (await loadModule('admin')).SubjectsPage)
const loadSectors = pageLoader(async () => (await loadModule('admin')).SectorsPage)
const loadUsers = pageLoader(async () => (await loadModule('admin')).UsersPage)
const loadConnection = pageLoader(async () => (await loadModule('admin')).ConnectionPage)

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
