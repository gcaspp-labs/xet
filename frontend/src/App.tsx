import { Navigate, Outlet, Route, Routes } from 'react-router'
import AppLayout from '@/components/AppLayout'
import { type Role, useCurrentUser } from '@/lib/auth'
import DashboardPage from '@/pages/DashboardPage'
import LoginPage from '@/pages/LoginPage'
import NotFoundPage from '@/pages/NotFoundPage'
import AtendimentosPage from '@/pages/AtendimentosPage'
import ConversasPage from '@/pages/ConversasPage'
import LegacyLaunchPage from '@/pages/admin/LegacyLaunchPage'
import ModulesPage from '@/pages/admin/ModulesPage'
import SubjectsPage from '@/pages/admin/SubjectsPage'
import SectorsPage from '@/pages/admin/SectorsPage'
import UsersPage from '@/pages/admin/UsersPage'
import ConnectionPage from '@/pages/connection/ConnectionPage'
import ContactsPage from '@/pages/directory/ContactsPage'
import OrganizationsPage from '@/pages/directory/OrganizationsPage'
import TicketPage from '@/pages/ticket/TicketPage'
import Prototype755 from '@/pages/Prototype755'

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
  return <Navigate to={user?.role === 'agent' ? '/chamados' : '/dashboard'} replace />
}

function RequireRole({ roles }: { roles: Role[] }) {
  const { data: user } = useCurrentUser()
  if (!user || !roles.includes(user.role)) {
    return <Navigate to="/" replace />
  }
  return <Outlet />
}

export default function App() {
  // PROTÓTIPO #755: estados do balão da mensagem em envio no chat de Chamados.
  // Descartável: a implementação reescreve a mudança a partir das capturas e do componente.
  if (new URLSearchParams(window.location.search).get('prototype') === '755') {
    return <Prototype755 />
  }
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/atendimentos" element={<AtendimentosPage />} />
          <Route path="/atendimentos/:ticketId" element={<TicketPage />} />
          <Route path="/chamados" element={<ConversasPage />} />
          <Route path="/chamados/:ticketId" element={<ConversasPage />} />
          <Route path="/contatos" element={<ContactsPage />} />
          <Route path="/orgaos" element={<OrganizationsPage />} />
          <Route element={<RequireRole roles={['supervisor', 'admin']} />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/modulos" element={<ModulesPage />} />
            <Route path="/assuntos" element={<SubjectsPage />} />
            <Route path="/conexao" element={<ConnectionPage />} />
          </Route>
          <Route element={<RequireRole roles={['admin']} />}>
            <Route path="/admin/setores" element={<SectorsPage />} />
            <Route path="/admin/usuarios" element={<UsersPage />} />
            <Route path="/admin/legado" element={<LegacyLaunchPage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  )
}
