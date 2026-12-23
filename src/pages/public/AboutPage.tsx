import { Container, Section, SectionHeading } from '@/components/ui/Layout'
import { PageHeader } from '@/components/ui/PageHeader'
import { LinkButton } from '@/components/ui/Button'
import { useContent } from '@/hooks/queries'
import { useSeo } from '@/hooks/useSeo'

export default function AboutPage() {
  useSeo({ title: 'About', description: 'The story and values behind Fairy Tail.' })
  const { data: a } = useContent('about')
  return (
    <>
      <header className="bg-sand pb-14 pt-16"><Container><PageHeader eyebrow="About" title={a?.heading ?? ''} intro={a?.intro} /></Container></header>
      <Container className="grid gap-12 py-16 sm:grid-cols-2">{a?.sections.map((s) => <div key={s.title}><h2 className="h3">{s.title}</h2><p className="mt-3 text-muted">{s.body}</p></div>)}</Container>
      <Section tone="sand"><Container><SectionHeading eyebrow="Values" title="What we hold to." />
        <div className="mt-10 grid gap-10 md:grid-cols-3">{a?.values.map((v) => <div key={v.title} className="border-t border-line pt-5"><h3 className="font-serif text-2xl">{v.title}</h3><p className="mt-2 text-sm text-muted">{v.body}</p></div>)}</div>
        <LinkButton to="/contact" className="mt-12">Get in touch</LinkButton></Container></Section>
    </>
  )
}
