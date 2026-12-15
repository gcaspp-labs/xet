import { useCallback, useEffect, useRef } from 'react'

const HISTORY_KEY = 'xetPhotoViewer'

export function usePhotoViewerHistory(open: boolean, setOpen: (open: boolean) => void) {
  const openRef = useRef(open)
  const closingRef = useRef(false)

  useEffect(() => {
    openRef.current = open
  }, [open])

  useEffect(() => {
    const onPopState = () => {
      closingRef.current = false
      if (!openRef.current) return
      setOpen(false)
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [setOpen])

  return useCallback(
    (next: boolean) => {
      if (next) {
        closingRef.current = false
        setOpen(true)
        if (!window.history.state?.[HISTORY_KEY]) {
          window.history.pushState({ ...window.history.state, [HISTORY_KEY]: true }, '')
        }
        return
      }
      if (closingRef.current) return
      if (window.history.state?.[HISTORY_KEY]) {
        closingRef.current = true
        window.history.back()
        return
      }
      setOpen(false)
    },
    [setOpen],
  )
}
