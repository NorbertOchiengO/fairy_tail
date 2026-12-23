import { isSupabaseConfigured } from '@/lib/env'
import { demoAuth } from './demoAuth'
import { supabaseAuth } from './supabaseAuth'
import type { AuthService } from './types'

export const authService: AuthService = isSupabaseConfigured ? supabaseAuth : demoAuth
export * from './types'
