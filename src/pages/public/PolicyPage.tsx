import NotFoundPage from './NotFoundPage'
import { useParams } from 'react-router-dom'
import { Container } from '@/components/ui/Layout'
import { PageHeader } from '@/components/ui/PageHeader'
import { useContent } from '@/hooks/queries'
import { useSeo } from '@/hooks/useSeo'

const KEYS = ['privacy', 'terms', 'cancellation', 'cookies'] as const
export default function PolicyPage() {
  const { type: kind } = useParams()
  const { data } = useContent('policies')
  const k = KEYS.find((x) => x === kind)
  useSeo({ title: k ? `${k[0]!.toUpperCase()}${k.slice(1)} policy` : 'Policy' })
  if (!k) return <NotFoundPage />
  return <><header className="bg-sand pb-14 pt-16"><Container><PageHeader eyebrow="Policy" title={`${k[0]!.toUpperCase()}${k.slice(1)}`} /></Container></header><Container narrow className="py-16"><p className="prose-ft whitespace-pre-line">{data?.[k]}</p></Container></>
}
