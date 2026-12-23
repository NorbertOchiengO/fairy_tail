import { HttpError } from '../http.ts'
import { cardConfigured, cardProvider } from './card.ts'
import { manualProvider } from './manual.ts'
import { mpesaConfigured, mpesaProvider } from './mpesa.ts'
import { sandboxEnabled, sandboxProvider } from './sandbox.ts'
import type { PaymentMethod, PaymentProvider } from './types.ts'

const ALL: PaymentProvider[] = [sandboxProvider, mpesaProvider, cardProvider, manualProvider]
// To add a gateway: create payments/<name>.ts implementing PaymentProvider and append it above. No booking code changes.

export function getProvider(id: string): PaymentProvider {
  const p = ALL.find((x) => x.id === id)
  if (!p) throw new HttpError('not_found', 'Unknown payment provider.')
  return p
}
/**
 * Pick the provider for a customer-chosen method. Real providers win when configured. The sandbox is used
 * ONLY when explicitly enabled, so production (sandbox disabled, no credentials) fails closed.
 */
export function providerForMethod(method: PaymentMethod): PaymentProvider {
  if (method === 'sandbox') {
    if (!sandboxEnabled()) throw new HttpError('payment', 'Sandbox payments are disabled.')
    return sandboxProvider
  }
  if (method === 'mpesa' && mpesaConfigured()) return mpesaProvider
  if (method === 'card' && cardConfigured()) return cardProvider
  if (sandboxEnabled() && (method === 'mpesa' || method === 'card')) return sandboxProvider
  throw new HttpError('payment', method === 'mpesa' ? 'M-Pesa is not available right now.' : method === 'card' ? 'Card payments are not available right now.' : 'That payment method is not available.')
}
