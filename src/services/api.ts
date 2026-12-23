import { isSupabaseConfigured } from '@/lib/env'
import { demoApi } from './api.demo'
import { supabaseApi } from './api.supabase'
import type { Api } from './api.types'

/** The single entry point UI code uses. Real Edge Functions when Supabase is configured; clearly-labelled demo otherwise. */
export const api: Api = isSupabaseConfigured ? supabaseApi : demoApi
export * from './api.types'
