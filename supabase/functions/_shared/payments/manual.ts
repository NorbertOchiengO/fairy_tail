// Manually verified payments (cash / bank transfer) are RECORDED by staff via admin-action, never initiated by customers.
import type { PaymentProvider, RefundInput, RefundResult } from './types.ts'

export const manualProvider: PaymentProvider = {
  id: 'manual',
  displayName: 'Manual (recorded by staff)',
  methods: ['cash', 'bank'],
  isSandbox: false,
  async initiate() { return { status: 'failed', providerReference: null, redirectUrl: null, customerInstruction: null, error: 'Manual payments are recorded by staff.' } },
  async verifyWebhook() { return false },
  parseWebhook() { return null },
  async refund(_i: RefundInput): Promise<RefundResult> {
    return { status: 'processing', providerReference: null, error: 'Manual payout required. Pay the customer, then confirm the refund in the admin.' }
  },
}
