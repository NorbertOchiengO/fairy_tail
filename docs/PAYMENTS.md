# Payments

Provider-independent: every provider implements `PaymentProvider` (`supabase/functions/_shared/payments/types.ts`) — `initiate`, `verifyWebhook`, `parseWebhook`, `refund`, `query`. The registry picks the adapter by `payments.provider`.

| Adapter | Status |
|---|---|
| `sandbox` | Working, tested. Always labelled "SANDBOX" in the UI, flagged `is_sandbox` in the database, refused when `PAYMENT_SANDBOX_ENABLED` is not `true`. Never use in production. |
| `mpesa` (Daraja STK Push) | **Written, not executed against Safaricom.** Needs credentials, a public HTTPS callback, and sandbox testing before use. |
| `card` | Adapter slot only. Implement for your gateway (Stripe, Paystack, Flutterwave, DPO…). Card data must never touch this app. |
| `manual` | Staff record cash/bank/M-Pesa received outside the system. Requires permission, is audited. |

## Flow
1. `payment-initiate` computes the amount **server-side** (deposit or balance) and creates a `pending` payment with an idempotency key.
2. The customer pays on the provider (STK push / hosted card page).
3. The provider calls `payment-webhook`. The signature/secret is verified; the event is stored once in `payment_webhook_events` (unique on provider + event id); `apply_payment_result` is applied **idempotently**. Duplicate or forged callbacks change nothing.
4. The UI only trusts the status read back from the server — it never marks a payment successful itself. Success is never faked in production.
5. Late payments (after a hold expired) are recorded, the inventory is **not** silently re-allocated, and staff are notified to review or refund.

## Refunds
Request → second staff member approves → process (provider call) → `complete_refund`. Status moves only on provider confirmation. Booking status goes `refund_pending` → `refunded`.

## Reconciliation
Admin → Payments → Reconciliation compares local pending/succeeded payments with provider queries and lists mismatches. Sandbox payments have no external record.

## M-Pesa checklist
Daraja app + Lipa Na M-Pesa shortcode and passkey; set `MPESA_*` secrets; register `https://<project>.functions.supabase.co/payment-webhook?provider=mpesa&token=<MPESA_CALLBACK_SECRET>`; test on the Daraja sandbox; confirm the IP allow-list; then go live with Safaricom approval.
