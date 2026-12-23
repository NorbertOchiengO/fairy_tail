import { Link } from 'react-router-dom'
import { Clock, Users, MapPin, Moon } from 'lucide-react'
import { Media } from '@/components/media/Media'
import { FavouriteButton } from './FavouriteButton'
import { fmtDuration, money, PACKAGE_TYPE_LABEL, plural } from '@/lib/format'
import type { AccommodationView, ExperienceView, PackageView } from '@/services/catalog'
import { cn } from '@/lib/cn'

function Frame({ to, children, tall, name }: { to: string; children: React.ReactNode; tall?: boolean; name: string }) {
  return (
    <Link to={to} aria-label={`View ${name}`} className={cn('group relative block overflow-hidden bg-sand', tall ? 'aspect-[4/5]' : 'aspect-[4/3]')}>
      <div className="size-full transition-transform duration-[1200ms] ease-[var(--ease-out-soft)] group-hover:scale-[1.05]">{children}</div>
    </Link>
  )
}
const Tag = ({ children }: { children: React.ReactNode }) => (
  <span className="absolute left-0 top-5 bg-background px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">{children}</span>
)
const From = ({ minor, unit }: { minor: number; unit: string }) => (
  <p className="shrink-0 text-right text-sm text-muted">from <span className="font-serif text-xl text-foreground">{money(minor)}</span><br />{unit}</p>
)

export function AccommodationCard({ a, tall = true, query = '' }: { a: AccommodationView; tall?: boolean; query?: string }) {
  const to = `/accommodation/${a.slug}${query}`
  return (
    <article className="group">
      <div className="relative">
        <Frame to={to} tall={tall} name={a.name}><Media src={a.cover?.storage_path} alt={a.cover?.alt ?? a.name} sizes="(min-width:1024px) 33vw, 100vw" /></Frame>
        <FavouriteButton kind="accommodation" itemId={a.id} name={a.name} className="absolute right-3 top-3" />
        {a.category && <Tag>{a.category.name}</Tag>}
      </div>
      <div className="pt-5">
        <div className="flex items-baseline justify-between gap-4">
          <h3 className="h3"><Link to={to} className="hover:text-accent">{a.name}</Link></h3>
          {a.fromRateMinor != null && <From minor={a.fromRateMinor} unit="per night" />}
        </div>
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">{a.summary}</p>
        <p className="mt-3 flex items-center gap-4 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5"><Users className="size-3.5" aria-hidden />Up to {a.max_guests}</span>
          {a.bed_configuration && <span className="truncate">{a.bed_configuration}</span>}
        </p>
        <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">{a.amenities.slice(0, 4).map((m) => <li key={m.id}>· {m.name}</li>)}</ul>
        <div className="mt-5 flex gap-5 text-sm font-medium">
          <Link to={to} className="underline decoration-champagne decoration-2 underline-offset-[6px] hover:text-accent">View details</Link>
          <Link to={`${to}#availability`} className="text-muted underline underline-offset-[6px] hover:text-foreground">Check availability</Link>
        </div>
      </div>
    </article>
  )
}

export function ExperienceCard({ x, tall }: { x: ExperienceView; tall?: boolean }) {
  return (
    <article className="group">
      <div className="relative">
        <Frame to={`/experiences/${x.slug}`} tall={tall} name={x.name}><Media src={x.cover?.storage_path} alt={x.cover?.alt ?? x.name} sizes="(min-width:1024px) 33vw, 100vw" /></Frame>
        <FavouriteButton kind="experience" itemId={x.id} name={x.name} className="absolute right-3 top-3" />
        {x.category && <Tag>{x.category.name}</Tag>}
      </div>
      <div className="pt-5">
        <div className="flex items-baseline justify-between gap-4">
          <h3 className="h3"><Link to={`/experiences/${x.slug}`} className="hover:text-accent">{x.name}</Link></h3>
          <From minor={x.price_minor} unit="per person" />
        </div>
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">{x.summary}</p>
        <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5"><Clock className="size-3.5" aria-hidden />{fmtDuration(x.duration_minutes)}</span>
          <span className="inline-flex items-center gap-1.5"><MapPin className="size-3.5" aria-hidden />{x.location}</span>
          {x.sessions.length === 0 && <span className="text-warning">No upcoming sessions</span>}
        </p>
      </div>
    </article>
  )
}

export function PackageCard({ p, tall }: { p: PackageView; tall?: boolean }) {
  return (
    <article className="group">
      <div className="relative">
        <Frame to={`/packages/${p.slug}`} tall={tall} name={p.name}><Media src={p.cover?.storage_path} alt={p.cover?.alt ?? p.name} sizes="(min-width:1024px) 33vw, 100vw" /></Frame>
        <FavouriteButton kind="package" itemId={p.id} name={p.name} className="absolute right-3 top-3" />
        <Tag>{PACKAGE_TYPE_LABEL[p.package_type]}</Tag>
      </div>
      <div className="pt-5">
        <div className="flex items-baseline justify-between gap-4">
          <h3 className="h3"><Link to={`/packages/${p.slug}`} className="hover:text-accent">{p.name}</Link></h3>
          <From minor={p.price_per_person_minor} unit="per person" />
        </div>
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">{p.summary}</p>
        <p className="mt-3 flex items-center gap-4 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5"><Moon className="size-3.5" aria-hidden />{plural(p.duration_nights, 'night')}</span>
          <span className="inline-flex items-center gap-1.5"><Users className="size-3.5" aria-hidden />{p.min_travellers === p.max_travellers ? p.max_travellers : `${p.min_travellers}–${p.max_travellers}`}</span>
          <span>{p.departures.length ? `${p.departures.length} departures` : 'No upcoming departures'}</span>
        </p>
      </div>
    </article>
  )
}
