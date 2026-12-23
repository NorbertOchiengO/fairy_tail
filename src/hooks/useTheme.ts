import { useCallback, useEffect, useState } from 'react'

export type ThemeChoice = 'light' | 'dark'
const KEY = 'ft-theme'
function read(): ThemeChoice {
  try { const t = localStorage.getItem(KEY); if (t === 'light' || t === 'dark') return t } catch { /* ignore */ }
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}
export function useTheme() {
  const [theme, setTheme] = useState<ThemeChoice>(read)
  useEffect(() => { document.documentElement.classList.toggle('dark', theme === 'dark') }, [theme])
  const toggle = useCallback(() => setTheme((t) => { const n = t === 'dark' ? 'light' : 'dark'; try { localStorage.setItem(KEY, n) } catch { /* ignore */ } return n }), [])
  return { theme, toggle }
}
