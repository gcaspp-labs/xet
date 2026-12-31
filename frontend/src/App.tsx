import { useEffect } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router'
import { type Role, useCurrentUser } from '@/lib/auth'
import { loadModule } from '@/lib/lazy-modules'
import {
  AppLayoutRoute,
  AtendimentosRoute,
  ClassificationsRoute,
  ConnectionRoute,
  ContactsRoute,
  ConversasRoute,
  DashboardRoute,
  LegacyLaunchRoute,
  ModulesRoute,
  NotFoundRoute,
  OrganizationsRoute,
  SectorsRoute,
  SubjectsRoute,
  TicketRoute,
  UsersRoute,
} from '@/components/lazy-pages'
import LoginPage from '@/pages/LoginPage'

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
  const { data: user } = useCurrentUser()

  useEffect(() => {
    if (!user || pathname === '/login' || pathname === '/login/') return
    void loadModule('app').catch(() => {})
  }, [pathname, user])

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
