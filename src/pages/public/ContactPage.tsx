import { Container } from '@/components/ui/Layout'
import { PageHeader } from '@/components/ui/PageHeader'
import { ContactForm } from '@/components/forms/PublicForms'
import { useContent } from '@/hooks/queries'
import { useSeo } from '@/hooks/useSeo'

export default function ContactPage() {
  useSeo({ title: 'Contact', description: 'Contact the reservations team.' })
  const { data: c } = useContent('contact')
  return (
    <>
      <header className="bg-sand pb-14 pt-16"><Container><PageHeader eyebrow="Contact" title={c?.heading ?? ''} intro={c?.intro} /></Container></header>
      <Container className="grid gap-16 py-16 lg:grid-cols-[1fr_380px]">
        <ContactForm />
        <aside className="space-y-6 text-sm" aria-label="Contact details">
          {c?.email && <p><span className="eyebrow block">Email</span><a className="underline" href={`mailto:${c.email}`}>{c.email}</a></p>}
          {c?.phone && <p><span className="eyebrow block">Phone</span><a href={`tel:${c.phone.replace(/\s/g, '')}`}>{c.phone}</a></p>}
          {c?.address && <p><span className="eyebrow block">Address</span>{c.address}</p>}
          {c?.hours && <p><span className="eyebrow block">Hours</span>{c.hours}</p>}
          {c && c.latitude != null && c.longitude != null && <iframe title="Map" loading="lazy" className="h-56 w-full rounded-lg border border-line" src={`https://www.openstreetmap.org/export/embed.html?bbox=${c.longitude - 0.01},${c.latitude - 0.01},${c.longitude + 0.01},${c.latitude + 0.01}&marker=${c.latitude},${c.longitude}`} />}
          {c?.directions.map((d) => <p key={d} className="text-muted">{d}</p>)}
        </aside>
      </Container>
    </>
  )
}
