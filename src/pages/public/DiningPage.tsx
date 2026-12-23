import { useState } from 'react'
import { Container, Section, SectionHeading } from '@/components/ui/Layout'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Feedback'
import { Media } from '@/components/media/Media'
import { ContactForm, DiningReservationForm } from '@/components/forms/PublicForms'
import { useContent, useMenus } from '@/hooks/queries'
import { LOCAL_PHOTOS } from '@/data/localPhotos'
import { useSeo } from '@/hooks/useSeo'
import { money } from '@/lib/format'

const STRIP = ['breakfast-1', 'grill-platter', 'breakfast-3', 'beef-plantain', 'brunch-table', 'breakfast-6']
void LOCAL_PHOTOS

export default function DiningPage() {
  useSeo({ title: 'Dining', description: 'Seasonal menus, restaurant reservations and private dining.' })
  const { data: c } = useContent('dining.intro')
  const menus = useMenus()
  const [active, setActive] = useState(0)
  const menu = menus.data?.[active]
  const sections = menu ? [...new Set(menu.items.map((i) => i.section))] : []
  return (
    <>
      <PageHeader eyebrow="Dining" title={c?.heading ?? ''} intro={c?.intro}>
        <ul className="mt-8 flex flex-wrap gap-x-10 gap-y-2 text-sm">{c?.hours.map((h) => <li key={h.label}><span className="font-medium">{h.label}</span> <span className="text-muted">{h.time}</span></li>)}</ul>
      </PageHeader>
      <div aria-hidden className="grid grid-cols-2 gap-1 sm:grid-cols-4 lg:grid-cols-6">
        {STRIP.map((slug, i) => <div key={slug} className={`aspect-[4/3] overflow-hidden ${i > 1 ? 'hidden sm:block' : ''} ${i > 3 ? 'sm:hidden lg:block' : ''}`}><Media src={`photo:${slug}`} alt="" sizes="(min-width:1024px) 17vw, 50vw" /></div>)}
      </div>
      <nav aria-label="On this page" className="sticky top-[72px] z-30 hidden border-b border-line bg-background/95 backdrop-blur lg:block">
        <Container><ul className="flex gap-8 text-sm">{[['Menus', '#menus'], ['Reserve a table', '#reserve'], ['Private dining', '#private']].map(([l, h]) => <li key={h}><a href={h} className="flex h-12 items-center hover:text-accent">{l}</a></li>)}</ul></Container>
      </nav>
      <div id="menus" className="scroll-mt-32"><Container className="py-16">
        <h2 className="sr-only">Menus</h2>
        {menus.isLoading ? <Skeleton className="h-64" /> : (
          <div className="grid gap-10 lg:grid-cols-[240px_1fr]">
            <div role="tablist" aria-label="Menus" className="flex gap-2 overflow-x-auto lg:flex-col">
              {menus.data?.map((m, i) => <Button key={m.id} role="tab" aria-selected={i === active} variant={i === active ? 'primary' : 'outline'} onClick={() => setActive(i)} className="shrink-0 justify-start">{m.name}</Button>)}
            </div>
            {menu && <div role="tabpanel" aria-label={menu.name}>
              {menu.image_path && <div className="relative mb-8 aspect-[16/7] overflow-hidden rounded-xl"><Media src={menu.image_path} alt="" className="absolute inset-0" /></div>}
              {menu.description && <p className="lead mb-8">{menu.description}</p>}
              {sections.map((s) => <section key={s} className="mb-10"><h3 className="h3 mb-4 border-b border-line pb-2">{s}</h3>
                <ul className="grid gap-5">{menu.items.filter((i) => i.section === s).map((i) => <li key={i.id} className="flex justify-between gap-6"><div><p className="font-medium">{i.name}{i.dietary.length > 0 && <span className="ml-2 text-xs text-muted">{i.dietary.join(' · ')}</span>}</p>{i.description && <p className="text-sm text-muted">{i.description}</p>}</div>{i.price_minor != null && <p className="shrink-0 tabular-nums">{money(i.price_minor)}</p>}</li>)}</ul></section>)}
              <p className="text-sm text-muted">{c?.note}</p>
            </div>}
          </div>)}
      </Container></div>
      <Section id="reserve" tone="sand" className="scroll-mt-32"><Container narrow><SectionHeading eyebrow="Reserve" title="Request a table." intro="Reservations are requests until we confirm them by email." /><div className="mt-10"><DiningReservationForm /></div></Container></Section>
      <Section id="private" className="scroll-mt-32"><Container narrow><SectionHeading eyebrow="Private dining" title="Dine with your own party." intro="Chef’s tables, birthdays and family suppers for groups." /><div className="mt-10"><ContactForm kind="private_dining" subject="Private dining enquiry" /></div></Container></Section>
    </>
  )
}
