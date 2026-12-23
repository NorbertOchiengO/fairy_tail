import { useQuery } from '@tanstack/react-query'
import type { QuoteRequest } from '@shared/types.ts'
import { api } from '@/services/api'
import { useDebounce } from './useDebounce'

/** Server-authoritative quote (Edge Function in Supabase mode). The browser never computes the price it charges. */
export function useQuote(req: QuoteRequest | null) {
  const debounced = useDebounce(req, 300)
  return useQuery({
    queryKey: ['quote', debounced],
    enabled: !!debounced,
    queryFn: async () => ({ quote: await api.quote(debounced!), availability: await api.checkAvailability(debounced!) }),
    placeholderData: (prev) => prev,
    staleTime: 15_000,
  })
}
