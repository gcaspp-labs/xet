import { createElement, type ComponentType } from 'react'
import { Deferred } from '@/components/DeferredModule'
import { componentLoader, type PageLoader } from '@/lib/lazy-modules'

function lazyRoute(load: PageLoader): ComponentType {
  function LazyRoute() {
    return createElement(Deferred, { load })
  }
  return LazyRoute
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
