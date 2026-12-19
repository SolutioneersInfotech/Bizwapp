# B09-B Acceptance Report — Provider-Neutral Subscription Billing & Razorpay Integration

## 1. B09-A Commercial Security Gaps Closed

| Gap | Resolution | Verification |
|---|---|---|
| Unpaid plan upgrades / self-reactivation | `changeWorkspacePlan` in `services/subscriptionService.js` rejects `expired`, `suspended`, `cancelled` reactivation and any paid plan switch (`monthlyAmountMinor > 0`) with `402 payment_required`. | `b09b-billing.test.js` test 1 (`PASS`) |
| Fail-open entitlement checks | `middleware/entitlementMiddleware.js` returns `503 entitlement_unavailable` when `BILLING_ENFORCEMENT_MODE=enforce` and validation throws. Preserves `shadow` mode compatibility. | `b09b-billing.test.js` test 2 (`PASS`) |
| Permission mismatch on plan management | Fixed `routes/auth.js` from `"workspace:update"` to canonical `"workspace:manage"` across `/subscription/plan` and billing routes. | `b09b-billing.test.js` (`PASS`) |
| Quota enforcement gaps | Wired `requireWorkspaceEntitlement` onto `POST /contacts/import`, `POST /workspaces/:workspaceId/invitations`, `POST /whatsapp/embedded-signup/complete`, and `POST /whatsapp/twilio/connect`. | `b09a-subscription.test.js`, `b09b-billing.test.js` (`PASS`) |
| Usage billing cycle alignment | `getCurrentPeriodKey` aligns metering periods to `subscription.currentPeriodStart_currentPeriodEnd`. | `b09a-subscription.test.js` (`PASS`) |

## 2. Provider-Neutral Billing & Razorpay Architecture

- **Provider Registry (`services/billing/index.js`)**:
  - `RazorpayProvider` (`services/billing/RazorpayProvider.js`): `/v1/orders` checkout session creation, HMAC-SHA256 checkout signature verification, and raw-body `x-razorpay-signature` webhook verification.
  - `MockBillingProvider` (`services/billing/MockBillingProvider.js`): Isolated test adapter (disabled in production unless `ALLOW_MOCK_BILLING=true`).
  - Future Stripe compatibility preserved via `billingProvider` enum (`none`, `razorpay`, `stripe`, `mock`) and `providerPlanIds`.
- **Server-Side Pricing & GST (`services/billingService.js`)**:
  - Frontend-supplied amounts are ignored; totals are computed exclusively from `SubscriptionPlan.pricing` (`monthlyAmountMinor` / `annualAmountMinor`, `taxRateBps`).
  - Intra-state (`address.state === BILLING_SUPPLIER_STATE`) splits GST into `cgstMinor` + `sgstMinor`; inter-state assigns `igstMinor`; `taxExempt` sets tax to `0`.
- **Immutable Financial Records & Webhooks**:
  - `BillingProfile`: GSTIN validation (`15`-char format), legal name, billing email, tax-exempt flag, address.
  - `BillingTransaction`: Immutable checkout/payment/refund records with unique `{ workspaceId, idempotencyKey }`.
  - `BillingInvoice`: Sequential GST-compatible invoices & `credit_note` records (`BZW-YYYYMM-*` / `BZW-CN-YYYYMM-*`).
  - `BillingWebhookEvent`: Unique `{ provider, eventId }` replay deduplication + `lastBillingEventAt` out-of-order protection.

## 3. Subscription State Transitions

- `trialing` -> `active` (on verified checkout or `payment.captured` / `subscription.activated` webhook)
- `trialing` -> `expired` (when `trialEndsAt < now` via reconciliation)
- `active` -> `past_due` (on `payment.failed` webhook, sets `gracePeriodEndsAt`)
- `past_due` -> `suspended` (on `subscription.halted` webhook or `gracePeriodEndsAt < now` via reconciliation)
- `active` / `past_due` -> `cancelled` (via `/billing/cancel` or `subscription.cancelled` webhook)
- `refund.processed` webhook -> records refund transaction and issues negative-total `credit_note` invoice.

## 4. Required Environment Variables & Razorpay Setup

| Variable | Purpose |
|---|---|
| `RAZORPAY_KEY_ID` | Razorpay API Key ID (backend + Checkout keyId) |
| `RAZORPAY_KEY_SECRET` | Razorpay API Key Secret (server-only, never exposed to browser) |
| `RAZORPAY_WEBHOOK_SECRET` | Razorpay Webhook Secret for raw-body `x-razorpay-signature` HMAC verification |
| `BILLING_SUPPLIER_STATE` | 2-letter supplier state code for CGST/SGST vs IGST calculation (default `KA`) |
| `BILLING_GRACE_PERIOD_DAYS` | Days before `past_due` suspends (default `7`) |
| `BILLING_ENFORCEMENT_MODE` | `shadow` (default) or `enforce` |
| `ALLOW_MOCK_BILLING` | Must remain unset/`false` in production |

**Razorpay Webhook URL**: `https://api.bizwapp.com/api/billing/webhooks/razorpay`  
**Subscribed Events**: `payment.captured`, `payment.failed`, `subscription.activated`, `subscription.charged`, `subscription.halted`, `subscription.cancelled`, `refund.processed`.

## 5. Verification Results

- **Backend (`bizwapp-BackEnd`)**: `npm test` -> `85/85` tests passed across `30` suites (`0` failed, `0` skipped, `0` cancelled).
- **Frontend (`Bizwapp`)**:
  - `npm run typecheck` -> `PASS` (0 errors)
  - `npm run lint` -> `PASS` (0 warnings/errors)
  - `npm test` -> `52/52` tests passed across `3` suites (`0` failed, `0` skipped)
  - `npm run build` -> `PASS` (`next build` static + dynamic routes compiled)

## 6. Acceptance Verdict

- **B09-B Implementation & Security Contracts**: **PASS** (verified against isolated MongoDB and `MockBillingProvider`).
- **Live Razorpay Checkout & Webhook Delivery**: **PENDING OWNER CONFIGURATION** (requires configuring live/test `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` on Northflank and commercial prices on `SubscriptionPlan`).
