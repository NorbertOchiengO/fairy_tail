import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
/** Scroll to top (or hash target) on navigation, and move focus to the main landmark for screen readers. */
export function ScrollManager() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) { document.getElementById(hash.slice(1))?.scrollIntoView(); return }
    window.scrollTo(0, 0)
    document.getElementById('main')?.focus({ preventScroll: true })
  }, [pathname, hash])
  return null
}
