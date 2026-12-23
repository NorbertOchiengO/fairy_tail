import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/Feedback'
import { SelectField, TextArea, TextField } from '@/components/ui/Field'
import { contactSchema, diningSchema, eventEnquirySchema, type ContactInput, type DiningInput, type EventEnquiryInput } from '@/schemas/forms'
import { store } from '@/services/store'
import { useAuth } from '@/app/AuthProvider'
import { useSubmit } from './useSubmit'
import { EVENT_TYPE_LABEL } from '@/lib/format'
import { today } from '@shared/dates.ts'

const Success = ({ title, body, onAgain }: { title: string; body: string; onAgain: () => void }) => (
  <div role="status" className="rounded-xl border border-success/40 bg-success/10 p-8 text-center"><CheckCircle2 className="mx-auto size-10 text-success" aria-hidden /><h3 className="mt-4 font-serif text-3xl">{title}</h3><p className="mx-auto mt-2 max-w-md text-sm text-muted">{body}</p><Button variant="outline" className="mt-6" onClick={onAgain}>Send another</Button></div>
)
const Honeypot = ({ reg }: { reg: object }) => <div className="absolute -left-[9999px]" aria-hidden><label>Leave this empty<input tabIndex={-1} autoComplete="off" {...reg} /></label></div>
const times = ['12:30', '13:00', '13:30', '14:00', '18:30', '19:00', '19:30', '20:00', '20:30', '21:00']

export function ContactForm({ kind = 'general', subject }: { kind?: ContactInput['kind']; subject?: string }) {
  const { profile, user } = useAuth()
  const f = useForm<ContactInput>({ resolver: zodResolver(contactSchema), defaultValues: { kind, name: profile?.full_name ?? '', email: user?.email ?? '', phone: profile?.phone ?? '', subject: subject ?? '', message: '' } })
  const s = useSubmit<ContactInput>(async (v) => {
    if (v.website) return // bot
    await store.insert('enquiries', { kind: v.kind, name: v.name, email: v.email, phone: v.phone || null, subject: v.subject || null, message: v.message, status: 'new', handled_by: null })
  })
  if (s.status === 'success') return <Success title="Message sent" body="Thank you — our reservations team will reply to your email shortly." onAgain={() => { f.reset(); s.reset() }} />
  return (
    <form onSubmit={f.handleSubmit(s.run)} noValidate className="relative grid gap-5" aria-label="Contact form">
      <Honeypot reg={f.register('website')} />
      <div className="grid gap-5 sm:grid-cols-2"><TextField label="Full name" autoComplete="name" error={f.formState.errors.name?.message} {...f.register('name')} /><TextField label="Email" type="email" autoComplete="email" error={f.formState.errors.email?.message} {...f.register('email')} /></div>
      <div className="grid gap-5 sm:grid-cols-2"><TextField label="Phone (optional)" type="tel" autoComplete="tel" error={f.formState.errors.phone?.message} {...f.register('phone')} /><TextField label="Subject (optional)" error={f.formState.errors.subject?.message} {...f.register('subject')} /></div>
      <TextArea label="How can we help?" error={f.formState.errors.message?.message} {...f.register('message')} />
      {s.status === 'error' && <Alert tone="danger">{s.error}</Alert>}
      <Button type="submit" size="lg" loading={s.status === 'loading'} className="justify-self-start">Send message</Button>
    </form>
  )
}

export function DiningReservationForm() {
  const { profile, user } = useAuth()
  const f = useForm<DiningInput>({ resolver: zodResolver(diningSchema), defaultValues: { name: profile?.full_name ?? '', email: user?.email ?? '', phone: profile?.phone ?? '', reservation_date: '', reservation_time: '19:00', party_size: 2, occasion: '', notes: '' } })
  const s = useSubmit<DiningInput>(async (v) => {
    if (v.website) return
    await store.insert('dining_reservations', { user_id: user?.id ?? null, name: v.name, email: v.email, phone: v.phone, reservation_date: v.reservation_date, reservation_time: v.reservation_time, party_size: v.party_size, occasion: v.occasion || null, notes: v.notes || null, status: 'requested' })
  })
  if (s.status === 'success') return <Success title="Table requested" body="We’ll confirm your reservation by email. Until then it is a request, not a confirmed booking." onAgain={() => { f.reset(); s.reset() }} />
  return (
    <form onSubmit={f.handleSubmit(s.run)} noValidate className="relative grid gap-5" aria-label="Restaurant reservation request">
      <Honeypot reg={f.register('website')} />
      <div className="grid gap-5 sm:grid-cols-2"><TextField label="Full name" autoComplete="name" error={f.formState.errors.name?.message} {...f.register('name')} /><TextField label="Email" type="email" autoComplete="email" error={f.formState.errors.email?.message} {...f.register('email')} /></div>
      <TextField label="Phone" type="tel" autoComplete="tel" error={f.formState.errors.phone?.message} {...f.register('phone')} />
      <div className="grid gap-5 sm:grid-cols-3"><TextField label="Date" type="date" min={today()} error={f.formState.errors.reservation_date?.message} {...f.register('reservation_date')} />
        <SelectField label="Time" error={f.formState.errors.reservation_time?.message} {...f.register('reservation_time')}>{times.map((t) => <option key={t}>{t}</option>)}</SelectField>
        <TextField label="Guests" type="number" min={1} max={30} error={f.formState.errors.party_size?.message} {...f.register('party_size')} /></div>
      <TextField label="Occasion (optional)" error={f.formState.errors.occasion?.message} {...f.register('occasion')} />
      <TextArea label="Dietary needs or notes (optional)" rows={3} error={f.formState.errors.notes?.message} {...f.register('notes')} />
      {s.status === 'error' && <Alert tone="danger">{s.error}</Alert>}
      <Button type="submit" size="lg" loading={s.status === 'loading'} className="justify-self-start">Request a table</Button>
    </form>
  )
}

export function EventEnquiryForm({ eventType, eventId }: { eventType?: EventEnquiryInput['event_type']; eventId?: string | null }) {
  const { profile, user } = useAuth()
  const f = useForm<EventEnquiryInput>({ resolver: zodResolver(eventEnquirySchema), defaultValues: { event_type: eventType ?? 'wedding', name: profile?.full_name ?? '', email: user?.email ?? '', phone: profile?.phone ?? '', event_date: '', guests: 50, message: '' } })
  const s = useSubmit<EventEnquiryInput>(async (v) => {
    if (v.website) return
    await store.insert('event_enquiries', { event_id: eventId ?? null, event_type: v.event_type, name: v.name, email: v.email, phone: v.phone || null, event_date: v.event_date, guests: v.guests, message: v.message || null, status: 'new', assigned_to: null })
  })
  if (s.status === 'success') return <Success title="Enquiry received" body="Our events team will prepare a quotation and be in touch." onAgain={() => { f.reset(); s.reset() }} />
  return (
    <form onSubmit={f.handleSubmit(s.run)} noValidate className="relative grid gap-5" aria-label="Event quotation request">
      <Honeypot reg={f.register('website')} />
      <SelectField label="Type of event" {...f.register('event_type')}>{Object.entries(EVENT_TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</SelectField>
      <div className="grid gap-5 sm:grid-cols-2"><TextField label="Full name" autoComplete="name" error={f.formState.errors.name?.message} {...f.register('name')} /><TextField label="Email" type="email" autoComplete="email" error={f.formState.errors.email?.message} {...f.register('email')} /></div>
      <div className="grid gap-5 sm:grid-cols-3"><TextField label="Phone (optional)" type="tel" error={f.formState.errors.phone?.message} {...f.register('phone')} /><TextField label="Approximate date" type="date" min={today()} error={f.formState.errors.event_date?.message} {...f.register('event_date')} /><TextField label="Guests" type="number" min={1} error={f.formState.errors.guests?.message} {...f.register('guests')} /></div>
      <TextArea label="Tell us about your event (optional)" error={f.formState.errors.message?.message} {...f.register('message')} />
      {s.status === 'error' && <Alert tone="danger">{s.error}</Alert>}
      <Button type="submit" size="lg" loading={s.status === 'loading'} className="justify-self-start">Request a quotation</Button>
    </form>
  )
}
