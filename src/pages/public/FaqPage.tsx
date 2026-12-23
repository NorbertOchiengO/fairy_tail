import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { Container } from '@/components/ui/Layout'
import { PageHeader } from '@/components/ui/PageHeader'
import { Skeleton } from '@/components/ui/Feedback'
import { LinkButton } from '@/components/ui/Button'
import { useFaqs } from '@/hooks/queries'
import { useSeo } from '@/hooks/useSeo'

export default function FaqPage() {
  useSeo({ title: 'FAQ', description: 'Answers about booking, payment, cancellation and your stay.' })
  const f = useFaqs()
  const [open, setOpen] = useState<string | null>(null)
  const cats = [...new Set((f.data ?? []).map((x) => x.category))]
  return (
    <>
      <header className="bg-sand pb-14 pt-16"><Container><PageHeader eyebrow="FAQ" title="Questions, answered." /></Container></header>
      <Container narrow className="py-16">
        {f.isLoading && <Skeleton className="h-64" />}
        {cats.map((c) => <section key={c} className="mb-12"><h2 className="h3 mb-4">{c}</h2>
          <ul className="divide-y divide-line border-y border-line">{f.data!.filter((x) => x.category === c).map((x) => (
            <li key={x.id}><h3><button type="button" aria-expanded={open === x.id} aria-controls={`faq-${x.id}`} onClick={() => setOpen(open === x.id ? null : x.id)} className="flex w-full items-center justify-between gap-4 py-5 text-left font-medium">{x.question}<ChevronDown className={`size-5 shrink-0 transition-transform ${open === x.id ? 'rotate-180' : ''}`} aria-hidden /></button></h3>
              <div id={`faq-${x.id}`} hidden={open !== x.id} className="pb-5 text-muted">{x.answer}</div></li>))}</ul></section>)}
        <p className="text-muted">Still unsure? <LinkButton to="/contact" variant="outline" size="sm" className="ml-2">Contact us</LinkButton></p>
      </Container>
    </>
  )
}
