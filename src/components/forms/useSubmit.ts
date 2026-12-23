import { useState } from 'react'

/** Small helper giving every form uniform loading / error / success handling. */
export function useSubmit<T>(fn: (v: T) => Promise<void>) {
  const [state, setState] = useState<{ status: 'idle' | 'loading' | 'success' | 'error'; error?: string }>({ status: 'idle' })
  const run = async (v: T) => {
    setState({ status: 'loading' })
    try { await fn(v); setState({ status: 'success' }) } catch (e) { setState({ status: 'error', error: e instanceof Error ? e.message : 'Something went wrong. Please try again.' }) }
  }
  return { ...state, run, reset: () => setState({ status: 'idle' }) }
}
