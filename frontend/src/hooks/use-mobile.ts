import * as React from 'react'

const MOBILE_BREAKPOINT = 760

export function useMediaQuery(query: string) {
  const subscribe = React.useCallback(
    (onChange: () => void) => {
      const mql = window.matchMedia(query)
      mql.addEventListener('change', onChange)
      return () => mql.removeEventListener('change', onChange)
    },
    [query],
  )
  const getSnapshot = React.useCallback(() => window.matchMedia(query).matches, [query])
  return React.useSyncExternalStore(subscribe, getSnapshot)
}

export function useMinWidth(minWidth: number) {
  return useMediaQuery(`(min-width: ${minWidth}px)`)
}

export function useIsMobile() {
  return useMediaQuery(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`)
}
