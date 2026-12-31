export { default as AppLayout } from '@/components/AppLayout'
export { default as AtendimentosPage } from '@/pages/AtendimentosPage'
export { default as ConversasPage } from '@/pages/ConversasPage'
export { default as TicketPage } from '@/pages/ticket/TicketPage'
export { default as ContactsPage } from '@/pages/directory/ContactsPage'
export { default as OrganizationsPage } from '@/pages/directory/OrganizationsPage'
export { default as NotFoundPage } from '@/pages/NotFoundPage'
export const loadAdminModule = () => import('@/lazy-admin')
