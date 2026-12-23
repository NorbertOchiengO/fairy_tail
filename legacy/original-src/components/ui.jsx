import { useState } from 'react'
import { motion } from 'motion/react'

export const Mark = ({ className = '' }) => (
  <svg viewBox="0 0 100 100" className={className} fill="currentColor" aria-hidden>
    <path d="M50 4c3 26 10 40 46 46-36 6-43 20-46 46-3-26-10-40-46-46C40 44 47 30 50 4z" />
  </svg>
)

export const Reveal = ({ children, className = '', delay = 0 }) => (
  <motion.div className={className}
    initial={{ opacity: 0, y: 34 }} whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, margin: '-60px' }}
    transition={{ duration: 1, delay, ease: [0.22, 1, 0.36, 1] }}>{children}</motion.div>
)

export const Eyebrow = ({ children }) => (
  <span className="inline-flex items-center gap-3 text-xs font-medium uppercase tracking-luxury text-gold">
    <span className="h-px w-10 bg-current" />{children}
  </span>
)

export const Heading = ({ eyebrow, children, lead }) => (
  <Reveal>
    <Eyebrow>{eyebrow}</Eyebrow>
    <h2 className="mb-4 mt-3 text-5xl sm:text-6xl lg:text-7xl [&_em]:italic [&_em]:text-gold-light">{children}</h2>
    {lead && <p className="max-w-xl text-lg text-muted">{lead}</p>}
  </Reveal>
)

export const Btn = ({ variant = 'gold', className = '', ...p }) => (
  <a {...p} className={`inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-medium transition-transform hover:scale-105 ${
    variant === 'gold'
      ? 'bg-gold-light text-ink shadow-lg shadow-gold-light/40'
      : 'border border-white/35 bg-white/10 text-white backdrop-blur-md hover:text-gold-light'
  } ${className}`} />
)

export const waLink = (number, text) => `https://wa.me/${number}?text=${encodeURIComponent(text)}`

export function Photo({ className = '', alt = '', ...p }) {
  const [bad, setBad] = useState(false)
  return bad ? <div role="img" aria-label={alt} className={`bg-gradient-to-br from-ink to-gold/40 ${className}`} />
    : <img {...p} alt={alt} loading="lazy" onError={() => setBad(true)} className={className} />
}
