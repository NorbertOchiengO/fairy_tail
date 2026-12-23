import { isSupabaseConfigured } from '@/lib/env'
import { demoStore } from './demoStore'
import { supabaseStore } from './supabaseStore'
import type { DataStore } from './types'

export const store: DataStore = isSupabaseConfigured ? supabaseStore : demoStore
export * from './types'
export { resetDemoDatabase } from './demoStore'
