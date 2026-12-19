# B09-D2 Acceptance Report — Final Financial Correctness, Commercial Security & Entitlement Hardening

## 1. Financial Invariants Verified

| Invariant | Implementation | Verification |
|---|---|---|
| Checkout intent persisted before provider call | `createCheckoutSession` & `createAddonCheckoutSession` insert `BillingTransaction` (`status: "intent"`, unique `{ workspaceId, idempotencyKey }`) prior to calling Razorpay/Mock provider. | `b09d2-financial-invariants.test.js` test 1 (`PASS`) |
| Atomic / durably recoverable payment fulfillment | `fulfillCapturedTransaction` claims `fulfillmentStatus: "pending" -> "fulfilling"` atomically and runs inside `runWithOptionalTransaction` (Mongoose replica-set session with standalone fallback); `BillingInvoice` enforces unique `{ transactionId, type: "invoice" }`. | `b09b-r1-hardening.test.js` test 2, `b09d2-financial-invariants.test.js` test 1 (`PASS`) |
| Crash recovery for captured-but-unfulfilled payments | `recoverUnfulfilledPayments()` inside `reconcileAllSubscriptions()` fulfills any `{ status: "captured", fulfillmentStatus: "pending" }` transaction. | `b09d2-financial-invariants.test.js` test 1 (`PASS`) |
| Payment-level webhook idempotency & mandate separation | `subscription.authenticated` sets `mandateAuthorizedAt` only (never activates/extends paid access). Duplicate `providerPaymentId` webhooks never double-extend periods or issue extra invoices. | `b09d2-financial-invariants.test.js` test 2 (`PASS`) |
| Fenced webhook claims & crash recovery | `BillingWebhookEvent` increments `fencingToken` on claim and recovers `failed`/stale events via `retryFailedWebhooks()`. | `b09b-r1-hardening.test.js` test 4 (`PASS`) |
| Complete 36-state Indian GST & mandatory supplier config | `GSTIN_STATE_MAP` covers all 36 Indian States/UTs (`01`..`38` including `09`/`UP` and `06`/`HR`). Missing/invalid `BILLING_SUPPLIER_STATE` fails closed (`503 supplier_state_not_configured`). | `b09d2-financial-invariants.test.js` test 3 (`PASS`) |
| Strict refund binding & cumulative rounding | `refund.processed` requires matching `providerPaymentId` or `providerOrderId` (`404 refund_original_payment_not_found` otherwise). Atomic `$lte` check prevents over-refunds; final refund allocates exact remaining tax and cancels subscription/add-on. | `b09d2-financial-invariants.test.js` test 3 (`PASS`) |
| Published plan immutability & `FOUNDING100` reservation lifecycle | `adminUpsertPlanVersion` returns `409 published_plan_immutable` on published versions. `FOUNDING100` reserves a slot (`reserved` + 15-min `reservedUntil`), finalizes to `redeemed` only on verified payment capture, and releases expired slots automatically. | `b09d2-financial-invariants.test.js` tests 1 & 4 (`PASS`) |
| Verified paid add-on checkout | Free add-on attachment returns `402 payment_required`; add-on activation requires verified `/billing/addons/checkout` payment, integer quantity (`1..50`), and plan eligibility (`extra_workflows_10` blocked on Free). | `b09c-catalog-billing.test.js` test 4, `b09d2-financial-invariants.test.js` test 4 (`PASS`) |
| Workflow publish & workspace abuse caps | `POST /workflows/:id/publish` enforces `maxActiveWorkflows`; `createWorkspace` enforces `MAX_OWNED_WORKSPACES_PER_USER` (`429`) and prevents second free trials for existing trial-consumed owners. | `b09d2-financial-invariants.test.js` test 4 (`PASS`) |

## 2. Migration & Provider Setup

- **Migration Strategy**: Non-destructive `$setOnInsert` seeding keeps existing subscriptions and grandfathered `entitlementSnapshot` records intact. `BILLING_ENFORCEMENT_MODE` remains `shadow`, `FOUNDING100.isActive` remains `false`, and all `AddonCatalog.purchasable` flags remain `false`.
- **Provider Setup (Northflank)**:
  - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
  - `BILLING_SUPPLIER_STATE` (mandatory valid 2-letter Indian state/UT code, e.g. `KA`)
  - `BILLING_GRACE_PERIOD_DAYS=7`, `BILLING_ENFORCEMENT_MODE=shadow`, `ENABLE_BILLING_RECONCILER=true`
  - Webhook URL: `https://api.bizwapp.com/api/billing/webhooks/razorpay`

## 3. Verification Results

- **`bizwapp-BackEnd`**:
  - `npm test`: **97/97** tests passed across **33** suites (`0` failed, `0` skipped, `0` cancelled), including `tests/b09d2-financial-invariants.test.js` (`4/4` on `MongoMemoryReplSet` replica-set transactions).
  - `node -e "require('./server'); console.log('runtime_smoke_ok')"`: `runtime_smoke_ok` (exit `0`).
- **`Bizwapp`**:
  - `npm run typecheck`: **PASS** (0 errors)
  - `npm run lint`: **PASS** (0 warnings/errors)
  - `npm test`: **54/54** tests passed across **3** suites (`0` failed, `0` skipped)
  - `npm run build`: **PASS**

## 4. Explicit Remaining Blockers

1. Live Razorpay credentials (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`) and Razorpay Plan IDs (`providerPlanIds`) must be configured on Northflank before enabling live payments.
2. `BILLING_SUPPLIER_STATE` must be set to the legal entity's 2-letter Indian state/UT code in Northflank production environment variables before any checkout is initiated.
3. Commercial sign-off is required before enabling `FOUNDING100.isActive`, `AddonCatalog.purchasable`, or switching `BILLING_ENFORCEMENT_MODE` from `shadow` to `enforce`.
