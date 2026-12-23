const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? ''
const anon = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? ''

export const env = {
  supabaseUrl: url,
  supabaseAnonKey: anon,
  siteUrl: ((import.meta.env.VITE_SITE_URL as string | undefined) ?? '').replace(/\/$/, ''),
  publicBucket: (import.meta.env.VITE_STORAGE_BUCKET_PUBLIC as string | undefined) || 'public-media',
}

/** True when real Supabase credentials are configured. Otherwise the app runs in clearly-labelled DEMO MODE. */
export const isSupabaseConfigured = Boolean(url && anon)
export const isDemoMode = !isSupabaseConfigured
/** Set VITE_SHOW_DEMO_NOTICES=true to show the demo banner, demo sign-in shortcuts and sample-data notes. Off by default. */
export const showDemoNotices = (import.meta.env.VITE_SHOW_DEMO_NOTICES as string | undefined) === 'true'
