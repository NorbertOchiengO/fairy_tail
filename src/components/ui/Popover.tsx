import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

/** Lightweight disclosure popover: click-outside + Esc to close, returns focus to the trigger. */
export function Popover({ trigger, children, className, align = 'left' }: { trigger: (p: { open: boolean; toggle: () => void; id: string; ref: React.RefObject<HTMLButtonElement> }) => ReactNode; children: (close: () => void) => ReactNode; className?: string; align?: 'left' | 'right' }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    const down = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false) }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus() } }
    document.addEventListener('mousedown', down); document.addEventListener('keydown', key)
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key) }
  }, [open])
  return (
    <div ref={root} className="relative">
      {trigger({ open, toggle: () => setOpen((o) => !o), id, ref: btn })}
      {open && <div id={id} role="dialog" aria-label="Options" className={cn('absolute top-[calc(100%+8px)] z-40 rounded-2xl border border-line bg-background p-4 text-foreground shadow-2xl', align === 'right' ? 'right-0' : 'left-0', className)}>{children(() => { setOpen(false); btn.current?.focus() })}</div>}
    </div>
  )
}
