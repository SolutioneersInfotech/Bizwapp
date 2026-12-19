# B09-B-R1 Acceptance Report — Financial Correctness, Recurring Billing & Entitlement Hardening

## 1. Closed Financial & Security Gaps

1. **Razorpay Recurring Subscriptions & Prepaid Checkout**:
   - `services/billing/RazorpayProvider.js` and `services/billing/MockBillingProvider.js` implement `createSubscriptionSession` (`/v1/subscriptions` with `providerPlanIds`), `verifySubscriptionSignature` (`paymentId|subscriptionId` HMAC-SHA256), `fetchPaymentDetails`, `fetchSubscriptionDetails`, and `cancelProviderSubscription`.
   - `createCheckoutSession` supports `checkoutMode: "subscription" | "prepaid"`.
2. **Strict Checkout Binding & Payment Reuse Prevention**:
   - `BillingTransaction` enforces a unique partial index `{ provider: 1, providerPaymentId: 1 }` on `type: ["checkout", "payment"]`.
   - `verifyAndCompleteCheckout` verifies transaction ownership (`workspaceId`), `providerOrderId`/`providerSubscriptionId` match, HMAC signature, server-side `fetchPaymentDetails` (`status === "captured"`, exact `amountMinor`, exact `currency`, order/subscription binding), and rejects reuse with `409 payment_already_used`.
3. **Durable Webhook Inbox & Scheduled Reconciliation**:
   - `BillingWebhookEvent` tracks `received` -> `processing` -> `processed` / `ignored_out_of_order` / `failed`, with `attempts`, `lockedAt`, `processedAt`, `lastError`, and raw `payload`.
   - `retryFailedWebhooks()` recovers failed/stale events; `reconcileAllSubscriptions()` runs on a 15-minute `.unref()` interval in `server.js` (when `ENABLE_BILLING_RECONCILER !== "false"`).
   - Mounted raw-body webhook endpoint directly at `POST /api/billing/webhooks/:provider` in `server.js` (outside `apiRateLimiter`, using `req.rawBody`).
4. **Tax Exemption Hardening, GSTIN/Place of Supply & Sequential Invoice Numbering**:
   - `upsertBillingProfile` ignores customer-supplied `taxExempt`; only `POST /api/ops/workspaces/:workspaceId/billing-tax-exempt` (`requirePlatformAdmin`) can grant tax exemption.
   - Validates GSTIN format, 2-letter state code, GSTIN state prefix match, and required address fields (`line1`, `postalCode`) when GSTIN is supplied.
   - `BillingCounter` provides atomic sequential invoice/credit-note numbering (`BZW-YYYYMM-0001` / `BZW-CN-YYYYMM-0001`), with immutable `billingSnapshot` stored on `BillingInvoice`.
   - Partial/full refunds allocate proportional `subtotalMinor`, `taxMinor`, `cgstMinor`, `sgstMinor`, and `igstMinor` on `credit_note` invoices and block over-refunding (`400 refund_exceeds_payment`).
5. **Atomic Usage Reservations & Entitlement Enforcement**:
   - `middleware/entitlementMiddleware.js` checks workspace `enforcementOverride` before falling back to `BILLING_ENFORCEMENT_MODE` on error.
   - `changeWorkspacePlan` blocks unpriced non-starter plans (`402 payment_required`).
   - `controllers/contactExtrasController.js` (`importContacts`) enforces `maxContacts` per net new contact before creation.
   - `services/whatsappService.js` (`sendWorkspaceTextMessage` and `sendWorkspaceTemplateMessage`) reserves `messages_sent` atomically via `recordIdempotentUsage(..., { enforceQuota: true })`.
   - `services/campaignService.js` (`processCampaignBatch`) and `services/workflowService.js` (`executeActionNode`) enforce `campaigns` and `automation` entitlements in background workers.

## 2. Payment Lifecycle

```
created -> captured -> active (subscription) -> [renewal: subscription.charged]
                    -> past_due (payment.failed / unpaid past periodEnd) -> suspended (gracePeriodEndsAt expired / subscription.halted)
                    -> cancelled (user cancel / subscription.cancelled)
                    -> refunded (partial/full refund.processed -> credit_note invoice)
trialing -> expired (trialEndsAt < now via reconcileAllSubscriptions)
```

## 3. Exact Razorpay Setup & Environment Variables

- **Production Webhook URL**: `https://api.bizwapp.com/api/billing/webhooks/razorpay`
- **Webhook Events**: `payment.captured`, `payment.failed`, `subscription.activated`, `subscription.charged`, `subscription.halted`, `subscription.cancelled`, `refund.processed`
- **Backend Env Vars**: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `BILLING_SUPPLIER_STATE=KA`, `BILLING_GRACE_PERIOD_DAYS=7`, `BILLING_ENFORCEMENT_MODE=shadow`, `ENABLE_BILLING_RECONCILER=true` (keep `ALLOW_MOCK_BILLING` unset/`false` in production).

## 4. Verification Evidence

- **`bizwapp-BackEnd` (`npm test`)**: **89/89** tests passed across **31** suites (`0` failed, `0` skipped, `0` cancelled), including `tests/b09b-r1-hardening.test.js` (`4/4`) and `tests/b09b-billing.test.js` (`4/4`).
- **`bizwapp-BackEnd` runtime smoke**: `node -e "require('./server'); console.log('runtime_smoke_ok')"` -> `runtime_smoke_ok` (exit `0`).
- **`Bizwapp`**:
  - `npm run typecheck`: **PASS**
  - `npm run lint`: **PASS**
  - `npm test`: **52/52** tests passed across **3** suites (`0` failed, `0` skipped)
  - `npm run build`: **PASS**

## 5. Unresolved Blockers (Owner / Ops Action Required)

1. Live Razorpay API keys (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`) and Razorpay Plan IDs (`providerPlanIds.razorpayMonthly` / `razorpayAnnual`) are not yet provisioned on Northflank.
2. Commercial `SubscriptionPlan.pricing` amounts remain at `0` until business pricing is finalized and `BILLING_ENFORCEMENT_MODE` is switched from `shadow` to `enforce`.
