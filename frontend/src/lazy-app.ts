import AppLayout from '@/components/AppLayout'
import AtendimentosPage from '@/pages/AtendimentosPage'
import ConversasPage from '@/pages/ConversasPage'
import NotFoundPage from '@/pages/NotFoundPage'
import ContactsPage from '@/pages/directory/ContactsPage'
import OrganizationsPage from '@/pages/directory/OrganizationsPage'
import TicketPage from '@/pages/ticket/TicketPage'

export const appComponents = {
  AppLayout,
  AtendimentosPage,
  ConversasPage,
  TicketPage,
  ContactsPage,
  OrganizationsPage,
  NotFoundPage,
}

export const loadAdminModule = () => import('@/lazy-admin')
