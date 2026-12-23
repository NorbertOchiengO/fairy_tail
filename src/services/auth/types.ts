import type { AppRole, Permission } from '@shared/types.ts'
import type { Profile } from '@/types/db'

export interface AuthUser { id: string; email: string }
export interface AuthSnapshot {
  user: AuthUser | null
  profile: Profile | null
  roles: AppRole[]
  permissions: Permission[]
}
export interface AuthService {
  getSnapshot(): Promise<AuthSnapshot>
  signIn(email: string, password: string): Promise<void>
  signUp(input: { email: string; password: string; fullName: string; phone?: string | null }): Promise<{ needsEmailConfirmation: boolean }>
  signOut(): Promise<void>
  sendPasswordReset(email: string): Promise<void>
  updatePassword(newPassword: string): Promise<void>
  updateProfile(patch: Partial<Pick<Profile, 'full_name' | 'phone' | 'country' | 'marketing_opt_in'>>): Promise<Profile>
  /** Subscribe to sign-in/out. Returns unsubscribe. */
  onChange(cb: () => void): () => void
}
