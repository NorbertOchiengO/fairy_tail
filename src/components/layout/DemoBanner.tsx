import { Link } from 'react-router-dom'
import { Info } from 'lucide-react'
import { useContent } from '@/hooks/queries'
import { isDemoMode, showDemoNotices } from '@/lib/env'

export function DemoBanner() {
  const { data } = useContent('banner')
  return (
    <>
      {isDemoMode && showDemoNotices && (
        <div role="note" className="bg-forest-ink px-4 py-1.5 text-center text-xs text-ivory-soft">
          <Info className="mr-1.5 inline size-3.5 -translate-y-px" aria-hidden />
          Demo mode: no Supabase project is connected. Data lives in this browser only and payments are sandboxed.
        </div>
      )}
      {data?.enabled && (
        <div className="bg-midnight px-4 py-2 text-center text-xs text-ivory/85" style={{ marginTop: 0 }}>
          {data.text} {data.link && <Link to={data.link.href} className="ml-1 text-champagne underline underline-offset-4">{data.link.label}</Link>}
        </div>
      )}
    </>
  )
}
