import { useEffect } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router'
import {
  AppLayoutRoute,
  isProtectedPath,
  NotFoundRoute,
  protectedRoutes,
} from '@/components/lazy-pages'
import { type Role, useCurrentUser } from '@/lib/auth'
import { loadModule } from '@/lib/lazy-modules'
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

  useEffect(() => {
    if (!isProtectedPath(pathname)) return
    void loadModule('app').catch(() => {})
  }, [pathname])

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppLayoutRoute />}>
          <Route path="/" element={<Home />} />
          {protectedRoutes.map(({ path, Component, roles }) =>
            roles ? (
              <Route key={path} element={<RequireRole roles={roles} />}>
                <Route path={path} element={<Component />} />
              </Route>
            ) : (
              <Route key={path} path={path} element={<Component />} />
            ),
          )}
          <Route path="*" element={<NotFoundRoute />} />
        </Route>
      </Route>
    </Routes>
  )
}
