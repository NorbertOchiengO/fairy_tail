import { useEffect, useState } from 'react'
/** Seconds remaining until an ISO timestamp (0 when past). Display only — expiry is enforced server-side. */
export function useCountdown(iso: string | null | undefined) {
  const calc = () => (iso ? Math.max(0, Math.floor((new Date(iso).getTime() - Date.now()) / 1000)) : 0)
  const [s, setS] = useState(calc)
  useEffect(() => { setS(calc()); const t = setInterval(() => setS(calc()), 1000); return () => clearInterval(t) }, [iso]) // eslint-disable-line react-hooks/exhaustive-deps
  const mm = String(Math.floor(s / 60)).padStart(2, '0'), ss = String(s % 60).padStart(2, '0')
  return { seconds: s, label: `${mm}:${ss}`, expired: !!iso && s === 0 }
}
