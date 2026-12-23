import { EmptyState, Skeleton } from '@/components/ui/Feedback'
import { LinkButton } from '@/components/ui/Button'
import { AccommodationCard, ExperienceCard, PackageCard } from '@/components/catalogue/cards'
import { useAccommodations, useExperiences, useFavourites, usePackages } from '@/hooks/queries'
import { useSeo } from '@/hooks/useSeo'

export default function FavouritesPage() {
  useSeo({ title: 'Favourites', noindex: true })
  const fav = useFavourites(), a = useAccommodations(), x = useExperiences(), p = usePackages()
  const has = (k: string, id: string) => fav.data?.some((f) => f.kind === k && f.item_id === id)
  const A = a.data?.filter((i) => has('accommodation', i.id)) ?? [], X = x.data?.filter((i) => has('experience', i.id)) ?? [], P = p.data?.filter((i) => has('package', i.id)) ?? []
  const loading = fav.isLoading || a.isLoading || x.isLoading || p.isLoading
  return (
    <div><h1 className="h1">Favourites</h1>
      <div className="mt-8">{loading ? <Skeleton className="h-64" /> : A.length + X.length + P.length === 0 ? <EmptyState title="Nothing saved yet" body="Tap the heart on any stay, experience or package." action={<LinkButton to="/accommodation" variant="outline">Browse stays</LinkButton>} /> :
        <div className="grid gap-x-8 gap-y-12 sm:grid-cols-2 xl:grid-cols-3">{A.map((i) => <AccommodationCard key={i.id} a={i} />)}{X.map((i) => <ExperienceCard key={i.id} x={i} />)}{P.map((i) => <PackageCard key={i.id} p={i} />)}</div>}</div></div>
  )
}
