// Default CMS content. These are the *published fallbacks* used when `site_content` has no row for a key,
// and the source for the seeded published rows. Editable at runtime in Admin → Content.
// Default website copy. Edit anything here (or, once live, in Admin → Content). Replace placeholder contact details with the real business's.

export interface HeroContent {
  eyebrow: string
  headline: string
  highlight: string
  subheading: string
  primaryCta: { label: string; href: string }
  secondaryCta: { label: string; href: string }
  image: string
  imageAlt: string
}
export interface StoryContent {
  eyebrow: string
  heading: string
  body: string[]
  imageA: string
  imageAAlt: string
  imageB: string
  imageBAlt: string
  stats: { value: string; label: string }[]
}
export interface PromoContent {
  enabled: boolean
  eyebrow: string
  heading: string
  body: string
  code: string
  cta: { label: string; href: string }
}
export interface BannerContent {
  enabled: boolean
  text: string
  link?: { label: string; href: string }
}
export interface AboutContent {
  heading: string
  intro: string
  sections: { title: string; body: string }[]
  values: { title: string; body: string }[]
}
export interface ContactContent {
  heading: string
  intro: string
  email: string
  phone: string
  whatsapp: string // digits only, e.g. 2547XXXXXXXX. Empty => WhatsApp links hidden.
  address: string
  hours: string
  latitude: number | null
  longitude: number | null
  directions: string[]
  nearby: { name: string; distance: string }[]
}
export interface FooterContent {
  tagline: string
  social: { label: string; href: string }[]
  legal: string
}
export interface PoliciesContent {
  privacy: string
  terms: string
  cancellation: string
  cookies: string
}
export interface DiningContent {
  heading: string
  intro: string
  hours: { label: string; time: string }[]
  note: string
}
export interface LocationContent {
  heading: string
  intro: string
}

export const CONTENT_DEFAULTS = {
  'home.hero': {
    eyebrow: 'Resort · Escapes · Experiences',
    headline: 'Every adventure needs a',
    highlight: 'place to return to.',
    subheading: 'Lodges in the trees, long-table dinners, valley trails and celebrations made to be remembered — a resort and travel house for people who like their escape to feel effortless.',
    primaryCta: { label: 'Explore experiences', href: '/experiences' },
    secondaryCta: { label: 'Book your stay', href: '/booking' },
    image: 'unsplash:photo-1770843093638-1941ee5cbc64',
    imageAlt: 'Sunrise over the African savanna with acacia trees',
  } satisfies HeroContent,
  'home.story': {
    eyebrow: 'The Fairy Tail idea',
    heading: 'A hideaway that keeps the whole story in one place.',
    body: [
      'Fairy Tail brings the pieces of a good escape together: quiet lodges to sleep in, trails and water to wake up to, a table big enough for everyone and a fire to end the day beside.',
      'Stay a night, book a week, or let us shape a custom getaway, a wedding or a team retreat around the people you are travelling with.',
    ],
    imageA: 'demo:lake-mist',
    imageAAlt: 'A misty lake with trees along the shore',
    imageB: 'demo:forest-light',
    imageBAlt: 'Sunbeams breaking through forest trees',
    stats: [
      { value: '6', label: 'Stay styles' },
      { value: '10', label: 'Experiences' },
      { value: '6', label: 'Curated packages' },
    ],
  } satisfies StoryContent,
  'home.promo': {
    enabled: true,
    eyebrow: 'Welcome offer',
    heading: 'Your first escape, a little lighter.',
    body: 'Enter the code below at checkout and the discount is applied to your stay, experience or package.',
    code: 'WELCOME10',
    cta: { label: 'Start a booking', href: '/booking' },
  } satisfies PromoContent,
  banner: {
    enabled: false,
    text: 'Book direct and enjoy 10% off your first stay with code WELCOME10.',
    link: { label: 'View stays', href: '/accommodation' },
  } satisfies BannerContent,
  about: {
    heading: 'A resort and a travel house, under one roof.',
    intro: 'Fairy Tail brings a resort and a travel house together: places to stay, days worth remembering, tables to gather around and journeys arranged end to end.',
    sections: [
      { title: 'Stay', body: 'Lodges, suites, cottages and tented rooms, each with its own mood and the same promise of a proper night’s rest.' },
      { title: 'Explore', body: 'Guided trails, water mornings, riding, stargazing and slow rituals — scheduled sessions with honest capacity limits.' },
      { title: 'Gather', body: 'A restaurant built around shared tables, plus venues for weddings, milestones, retreats and conferences.' },
      { title: 'Journey', body: 'Curated multi-night packages and custom itineraries that bundle stays, experiences and meals into one booking.' },
    ],
    values: [
      { title: 'Considered hospitality', body: 'Warm, unhurried service and details that feel thought through.' },
      { title: 'Rooted in place', body: 'Nature is the main attraction; we design around it, not over it.' },
      { title: 'Honest promises', body: 'Clear prices, clear policies and availability you can trust.' },
    ],
  } satisfies AboutContent,
  contact: {
    heading: 'Let’s plan your escape.',
    intro: 'Send us a message and the reservations team will reply within one working day.',
    email: 'hello@fairytail.example',
    phone: '+000 000 000 000',
    whatsapp: '',
    address: 'Lake Naivasha, Nakuru County, Kenya',
    hours: 'Reservations desk: daily 08:00–20:00 (EAT)',
    latitude: -0.7172,
    longitude: 36.431,
    directions: [
      'Roughly 90 minutes by road from Nairobi; full directions are sent with your booking confirmation.',
      'Airport and station transfers can be arranged as an add-on at checkout.',
    ],
    nearby: [
      { name: 'Valley viewpoint', distance: '15 min' },
      { name: 'Lakeside picnic site', distance: '25 min' },
      { name: 'Local craft market', distance: '40 min' },
    ],
  } satisfies ContactContent,
  footer: {
    tagline: 'Every adventure needs a place to return to.',
    social: [] as { label: string; href: string }[],
    legal: '© Fairy Tail. All rights reserved.',
  } satisfies FooterContent,
  policies: {
    privacy: 'We collect only the information needed to manage your booking and enquiries. Your details are never sold. Contact us to access or delete your data.',
    terms: 'Bookings are subject to availability and the cancellation policy shown at checkout. Full terms are available on request.',
    cancellation: 'Each accommodation, experience and package shows its own cancellation policy before you pay.',
    cookies: 'We use local storage only to remember your theme preference and your booking in progress. No advertising cookies are set.',
  } satisfies PoliciesContent,
  'dining.intro': {
    heading: 'Seasonal plates, a shared table, a fire to finish the day beside.',
    intro: 'Breakfast on the veranda, long-table suppers and sundowners by the fire. Reserve a table, or ask about private dining for your group.',
    hours: [
      { label: 'Breakfast', time: '07:00 – 10:30' },
      { label: 'Lunch', time: '12:30 – 15:00' },
      { label: 'Supper', time: '18:30 – 21:30' },
    ],
    note: 'Menus change with the season. Please tell us about allergies and dietary needs when you reserve.',
  } satisfies DiningContent,
  location: {
    heading: 'Find your way here.',
    intro: 'A map appears once real coordinates are configured. Until then this section shows how directions and nearby places are presented.',
  } satisfies LocationContent,
} as const

export type ContentKey = keyof typeof CONTENT_DEFAULTS
export type ContentOf<K extends ContentKey> = (typeof CONTENT_DEFAULTS)[K]
