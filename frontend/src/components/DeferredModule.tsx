import { createElement, useEffect, useRef, useState } from 'react'
import { RouteLoadError, RouteLoading } from '@/components/RouteFallback'
import { reloadIfNewVersion } from '@/lib/app-version'
import type { PageLoader } from '@/lib/lazy-modules'

function focusRecoveredContent() {
  const main = document.querySelector<HTMLElement>('main')
  const heading = main?.querySelector<HTMLElement>('h1')
  const target = heading ?? main
  if (!target) return
  target.tabIndex = -1
  target.focus()
}

type LoadState =
  | { kind: 'loading'; recover: boolean }
  | { kind: 'error'; recover: boolean }
  | { kind: 'ready'; Page: NonNullable<ReturnType<PageLoader['cached']>>; recover: boolean }

export function Deferred({ load }: { load: PageLoader }) {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<LoadState>(() => {
    const cached = load.cached()
    return cached
      ? { kind: 'ready', Page: cached, recover: false }
      : { kind: 'loading', recover: false }
  })
  const needsLoad = useRef(state.kind !== 'ready')

  useEffect(() => {
    if (!needsLoad.current) return
    let active = true
    load().then(
      (Page) => {
        needsLoad.current = false
        if (active) {
          setState((current) => ({ kind: 'ready', Page, recover: current.recover }))
        }
      },
      () => {
        if (!active) return
        setState((current) => ({ kind: 'error', recover: current.recover }))
        void reloadIfNewVersion()
      },
    )
    return () => {
      active = false
    }
  }, [load, attempt])

  useEffect(() => {
    if (state.kind !== 'ready' || !state.recover) return
    focusRecoveredContent()
  }, [state])

  const retry = () => {
    needsLoad.current = true
    setState({ kind: 'loading', recover: true })
    setAttempt((current) => current + 1)
  }

  if (state.kind === 'loading') return <RouteLoading focus={state.recover} />
  if (state.kind === 'error') return <RouteLoadError onRetry={retry} focus={state.recover} />
  return createElement(state.Page)
}
