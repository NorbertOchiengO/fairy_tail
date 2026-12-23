import { Link, Outlet } from 'react-router-dom'
import { Logo, ThemeToggle } from '@/components/layout/Brand'
import { Media } from '@/components/media/Media'

export function AuthLayout() {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.05fr]">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <div className="flex items-center justify-between"><Logo /><ThemeToggle /></div>
        <main id="main" tabIndex={-1} className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-12 outline-none"><Outlet /></main>
        <p className="text-xs text-muted"><Link to="/" className="underline underline-offset-4">Back to the website</Link></p>
      </div>
      <div className="relative hidden lg:block" aria-hidden><Media src="demo:valley-dawn#12" alt="" className="absolute inset-0" /><div className="absolute inset-0 bg-midnight/30" />
        <p className="absolute bottom-12 left-12 right-12 font-serif text-4xl italic text-ivory-soft">Every adventure needs a place to return to.</p></div>
    </div>
  )
}
