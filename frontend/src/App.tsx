import { type ComponentType, createElement, useEffect, useState } from 'react'
import { Navigate, Outlet, Route, Routes } from 'react-router'
import { RouteLoadError, RouteLoading } from '@/components/RouteFallback'
import { type Role, useCurrentUser } from '@/lib/auth'
import LoginPage from '@/pages/LoginPage'

type PageLoader = () => Promise<{ default: ComponentType }>
type LoadState = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; Page: ComponentType }

const loadAppLayout = () => import('@/components/AppLayout')
const loadDashboard = () => import('@/pages/DashboardPage')
const loadNotFound = () => import('@/pages/NotFoundPage')
const loadAtendimentos = () => import('@/pages/AtendimentosPage')
const loadConversas = () => import('@/pages/ConversasPage')
const loadClassifications = () => import('@/pages/admin/ClassificationsPage')
const loadLegacyLaunch = () => import('@/pages/admin/LegacyLaunchPage')
const loadModules = () => import('@/pages/admin/ModulesPage')
const loadSubjects = () => import('@/pages/admin/SubjectsPage')
const loadSectors = () => import('@/pages/admin/SectorsPage')
const loadUsers = () => import('@/pages/admin/UsersPage')
const loadConnection = () => import('@/pages/connection/ConnectionPage')
const loadContacts = () => import('@/pages/directory/ContactsPage')
const loadOrganizations = () => import('@/pages/directory/OrganizationsPage')
const loadTicket = () => import('@/pages/ticket/TicketPage')

function Deferred({ load }: { load: PageLoader }) {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<LoadState>({ kind: 'loading' })

  useEffect(() => {
    let active = true
    load().then(
      (module) => {
        if (active) setState({ kind: 'ready', Page: module.default })
      },
      () => {
        if (active) setState({ kind: 'error' })
      },
    )
    return () => {
      active = false
    }
  }, [load, attempt])

  const retry = () => {
    setState({ kind: 'loading' })
    setAttempt((current) => current + 1)
  }

  if (state.kind === 'loading') return <RouteLoading />
  if (state.kind === 'error') return <RouteLoadError onRetry={retry} />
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
