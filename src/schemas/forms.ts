import { z } from 'zod'

const name = z.string().trim().min(2, 'Please enter your full name').max(120)
const email = z.string().trim().toLowerCase().email('Enter a valid email address').max(200)
const phoneOptional = z.string().trim().max(30).regex(/^[+\d\s()-]*$/, 'Use digits, spaces, + or - only').optional().or(z.literal(''))
const phoneRequired = z.string().trim().min(7, 'Enter a phone number').max(30).regex(/^[+\d\s()-]+$/, 'Use digits, spaces, + or - only')
const futureDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a date').refine((d) => d >= new Date().toISOString().slice(0, 10), 'Date cannot be in the past')

export const contactSchema = z.object({
  kind: z.enum(['general', 'private_dining', 'custom_getaway', 'corporate']).default('general'),
  name, email, phone: phoneOptional,
  subject: z.string().trim().max(160).optional().or(z.literal('')),
  message: z.string().trim().min(10, 'Please tell us a little more (10+ characters)').max(3000),
  website: z.string().max(0).optional(), // honeypot
})
export type ContactInput = z.infer<typeof contactSchema>

export const diningSchema = z.object({
  name, email, phone: phoneRequired,
  reservation_date: futureDate,
  reservation_time: z.string().regex(/^\d{2}:\d{2}$/, 'Choose a time'),
  party_size: z.coerce.number().int().min(1, 'At least 1 guest').max(30, 'For parties over 30 please use the events enquiry'),
  occasion: z.string().trim().max(80).optional().or(z.literal('')),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
  website: z.string().max(0).optional(),
})
export type DiningInput = z.infer<typeof diningSchema>

export const eventEnquirySchema = z.object({
  event_type: z.enum(['wedding', 'birthday', 'anniversary', 'corporate_retreat', 'conference', 'private_celebration']),
  name, email, phone: phoneOptional,
  event_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose an approximate date').refine((d) => d >= new Date().toISOString().slice(0, 10), 'Date cannot be in the past'),
  guests: z.coerce.number().int().min(1, 'Enter the number of guests').max(2000),
  message: z.string().trim().max(3000).optional().or(z.literal('')),
  website: z.string().max(0).optional(),
})
export type EventEnquiryInput = z.infer<typeof eventEnquirySchema>

export const loginSchema = z.object({ email, password: z.string().min(1, 'Enter your password') })
export const registerSchema = z.object({
  fullName: name, email, phone: phoneOptional,
  password: z.string().min(8, 'Use at least 8 characters').max(72).regex(/[A-Za-z]/, 'Include a letter').regex(/\d/, 'Include a number'),
  confirm: z.string(),
  terms: z.literal(true, { errorMap: () => ({ message: 'Please accept the terms to continue' }) }),
}).refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Passwords do not match' })
export const forgotSchema = z.object({ email })
export const resetSchema = z.object({ password: z.string().min(8, 'Use at least 8 characters').regex(/[A-Za-z]/, 'Include a letter').regex(/\d/, 'Include a number'), confirm: z.string() }).refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Passwords do not match' })
export const profileSchema = z.object({ full_name: name, phone: phoneOptional, country: z.string().trim().max(60).optional().or(z.literal('')), marketing_opt_in: z.boolean() })

export const guestDetailsSchema = z.object({
  name, email, phone: phoneRequired,
  special: z.string().trim().max(1000).optional().or(z.literal('')),
  payOption: z.enum(['deposit', 'full']),
  terms: z.literal(true, { errorMap: () => ({ message: 'Please accept the booking terms' }) }),
})
export type GuestDetailsInput = z.infer<typeof guestDetailsSchema>
export const reviewSchema = z.object({ rating: z.coerce.number().int().min(1).max(5), title: z.string().trim().max(120).optional().or(z.literal('')), body: z.string().trim().min(10, 'Write at least 10 characters').max(2000) })
