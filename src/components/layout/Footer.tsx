import { Link } from 'react-router-dom'
import { Container } from '@/components/ui/Layout'
import { btn } from '@/components/ui/Button'
import { useContent } from '@/hooks/queries'
import { Mail, MapPin, Phone } from 'lucide-react'

export function Footer() {
  const footer = useContent('footer').data
  const contact = useContent('contact').data
  return (
    <footer className="on-midnight">
      <Container className="py-20">
        <div className="grid gap-14 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
          <div>
            <Link to="/" aria-label="Fairy Tail — home"><img src="/brand/lockup-960.webp" width={960} height={675} alt="Fairy Tail Resort & Restaurant" loading="lazy" className="h-auto w-full max-w-[220px]" /></Link>
            <Link to="/booking" className={btn('primary', 'md', 'mt-8')}>Book your stay</Link>
          </div>
          <nav aria-label="Explore"><h2 className="eyebrow mb-5 font-sans">Explore</h2><ul className="space-y-3 text-sm text-ivory/80">
            {[['Accommodation', '/accommodation'], ['Experiences', '/experiences'], ['Holiday packages', '/packages'], ['Dining', '/dining'], ['Weddings & Events', '/events'], ['Gallery', '/gallery']].map(([l, h]) => <li key={h}><Link className="hover:text-champagne" to={h}>{l}</Link></li>)}</ul></nav>
          <nav aria-label="Information"><h2 className="eyebrow mb-5 font-sans">Information</h2><ul className="space-y-3 text-sm text-ivory/80">
            {[['About', '/about'], ['Contact', '/contact'], ['FAQ', '/faq'], ['My account', '/account'], ['Privacy policy', '/policies/privacy'], ['Terms of booking', '/policies/terms'], ['Cancellation policy', '/policies/cancellation']].map(([l, h]) => <li key={h}><Link className="hover:text-champagne" to={h}>{l}</Link></li>)}</ul></nav>
          <div><h2 className="eyebrow mb-5 font-sans">Contact</h2><ul className="space-y-3 text-sm text-ivory/80">
            <li className="flex gap-3"><Mail className="mt-0.5 size-4 shrink-0 text-champagne" aria-hidden /><a href={`mailto:${contact?.email}`} className="hover:text-champagne">{contact?.email}</a></li>
            <li className="flex gap-3"><Phone className="mt-0.5 size-4 shrink-0 text-champagne" aria-hidden /><span>{contact?.phone}</span></li>
            <li className="flex gap-3"><MapPin className="mt-0.5 size-4 shrink-0 text-champagne" aria-hidden /><span>{contact?.address}</span></li></ul>
            {!!footer?.social.length && <ul className="mt-6 flex gap-4 text-sm">{footer.social.map((s) => <li key={s.href}><a className="underline-offset-4 hover:text-champagne hover:underline" href={s.href} rel="noopener noreferrer" target="_blank">{s.label}</a></li>)}</ul>}
          </div>
        </div>
        <div className="hairline mt-16 !bg-[#2a3945]" />
        <p className="mt-6 text-xs leading-relaxed text-ivory/60">© {new Date().getFullYear()} Fairy Tail. {footer?.legal}</p>
      </Container>
    </footer>
  )
}
