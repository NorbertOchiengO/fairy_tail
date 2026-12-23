import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react'

type Tone = 'success' | 'error' | 'info'
interface T { id: number; tone: Tone; message: string }
const Ctx = createContext<{ toast: (message: string, tone?: Tone) => void }>({ toast: () => undefined })
export const useToast = () => useContext(Ctx)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<T[]>([])
  const toast = useCallback((message: string, tone: Tone = 'success') => {
    const id = Date.now() + Math.random()
    setItems((x) => [...x, { id, tone, message }])
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 5500)
  }, [])
  const value = useMemo(() => ({ toast }), [toast])
  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[90] flex flex-col items-center gap-2 px-4" aria-live="polite" aria-atomic="false">
        {items.map((t) => {
          const Icon = t.tone === 'success' ? CheckCircle2 : t.tone === 'error' ? AlertTriangle : Info
          return (
            <div key={t.id} role={t.tone === 'error' ? 'alert' : 'status'} className="pointer-events-auto flex max-w-md items-start gap-3 rounded-xl bg-midnight px-4 py-3 text-sm text-ivory-soft shadow-xl">
              <Icon className={`mt-0.5 size-4 shrink-0 ${t.tone === 'error' ? 'text-[#ff9a86]' : 'text-champagne'}`} aria-hidden />
              <span>{t.message}</span>
              <button aria-label="Dismiss" onClick={() => setItems((x) => x.filter((i) => i.id !== t.id))} className="ml-2 opacity-70 hover:opacity-100"><X className="size-4" aria-hidden /></button>
            </div>
          )
        })}
      </div>
    </Ctx.Provider>
  )
}
