import { LiveTabs, useLiveTab } from '@/components/LiveLists'
import { PageContent, Topbar } from '@/components/Topbar'
import { useSectors } from '@/lib/admin'
import { useCurrentUser } from '@/lib/auth'
import { useDashboardPending, useDashboardTickets } from '@/lib/dashboard'

export default function AgentDashboardPage() {
  const { data: user } = useCurrentUser()
  const { data: sectors = [] } = useSectors()
  const { tab, setTab } = useLiveTab()
  const { data, error } = useDashboardTickets('')
  const pending = useDashboardPending(undefined)
  if (!user) {
    return null
  }
  return (
    <>
      <Topbar breadcrumb={sectors[0]?.name} title="Dashboard" />
      <PageContent>
        <LiveTabs
          tab={tab}
          onTabChange={setTab}
          data={data}
          error={error}
          pending={pending}
          user={user}
          view={{ showSector: false, fill: false }}
          listLabel="Listas do setor"
        />
        <p className="caption text-ink-faint">
          Ao vivo. As listas se atualizam sozinhas quando um chamado muda.
        </p>
      </PageContent>
    </>
  )
}
