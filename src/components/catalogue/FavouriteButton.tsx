import { Heart } from 'lucide-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '@/app/AuthProvider'
import { useFavourites } from '@/hooks/queries'
import { toggleFavourite } from '@/services/catalog'
import { useToast } from '@/components/ui'
import { cn } from '@/lib/cn'
import type { Favourite } from '@/types/db'

export function FavouriteButton({ kind, itemId, name, className }: { kind: Favourite['kind']; itemId: string; name: string; className?: string }) {
  const { user } = useAuth()
  const nav = useNavigate()
  const loc = useLocation()
  const qc = useQueryClient()
  const { toast } = useToast()
  const favs = useFavourites()
  const on = !!favs.data?.some((f) => f.kind === kind && f.item_id === itemId)
  const m = useMutation({
    mutationFn: () => toggleFavourite(user!.id, kind, itemId, !on),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['favourites'] }); toast(on ? `Removed ${name} from favourites` : `Saved ${name} to favourites`) },
    onError: () => toast('Could not update favourites. Please try again.', 'error'),
  })
  return (
    <button type="button" aria-pressed={on} aria-label={on ? `Remove ${name} from favourites` : `Save ${name} to favourites`} disabled={m.isPending}
      onClick={() => (user ? m.mutate() : nav('/login', { state: { from: loc.pathname } }))}
      className={cn('grid size-10 place-items-center rounded-full bg-background/90 text-foreground transition hover:scale-110', className)}>
      <Heart className={cn('size-[18px]', on && 'fill-[var(--danger)] text-danger')} aria-hidden />
    </button>
  )
}
