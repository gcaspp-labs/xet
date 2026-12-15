import { useCallback, useEffect, useRef } from 'react'

const HISTORY_KEY = 'xetPhotoViewer'

export function usePhotoViewerHistory(
  open: boolean,
  setOpen: (open: boolean) => void,
  onClosed?: () => void,
) {
  const openRef = useRef(open)
  const closingRef = useRef(false)
  const onClosedRef = useRef(onClosed)

  useEffect(() => {
    openRef.current = open
  }, [open])

  useEffect(() => {
    onClosedRef.current = onClosed
  }, [onClosed])

  useEffect(() => {
    const onPopState = () => {
      closingRef.current = false
      if (!openRef.current) return
      setOpen(false)
      onClosedRef.current?.()
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [setOpen])

  useEffect(
    () => () => {
      if (!openRef.current || closingRef.current) return
      if (window.history.state?.[HISTORY_KEY]) window.history.back()
    },
    [],
  )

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
      onClosedRef.current?.()
    },
    [setOpen],
  )
}
