# B09-D3-R2 Launch Blocker Closure & Acceptance Report

**Date:** 2026-12-20  
**Backend SHA (`bizwapp-BackEnd` `main`):** `d9c5946e7831d00af3b479e187afc20cf461ebd0`  
**Frontend Code SHA (`Bizwapp` `main`):** `c0cc1b4470067229713ef76a71ecebbe3c7c75ba`  

---

## 1. Launch Guardrails Preserved

- `BILLING_ENFORCEMENT_MODE=shadow`
- `FOUNDING100` promotion `isActive=false`
- `AddonCatalog` entries `purchasable=false`
- Live payment activation disabled
- No new product features introduced; no production financial records or commercial pricing modified.

---

## 2. Root Causes & Implemented Fixes

### 2.1 Payment Reconciliation (`bizwapp-BackEnd`)
- **Root Cause:** `reconcileInterruptedIntents()` previously swallowed provider errors with `.catch(() => null)` and marked any `intent` whose remote status was not `"active"` (including timeouts, HTTP 5xx, `pending`, `authenticated`, and unknown states) as `failed`, without worker locking or retry backoff.
- **Fixes (`models/BillingTransaction.js`, `services/billingService.js`):**
  - Added `reconciliationAttempts`, `reconciliationNextRetryAt`, `reconciliationLockedAt`, `reconciliationLastError`, and `reconciliationLastStatus` fields to `BillingTransaction`.
  - Implemented atomic worker claim (`reconciliationLockedAt` + `reconciliationNextRetryAt <= now`) so concurrent reconciliation workers skip already-locked intents.
  - Added bounded retries (`MAX_RECONCILIATION_ATTEMPTS = 5`) with exponential backoff (`60s * 2^(attempts-1)`, capped at `3600s`).
  - Distinguished confirmed terminal failures (`cancelled`, `expired`, `failed`, `halted`, or pre-provider crashes with no `providerSubscriptionId`/`providerOrderId`/`providerPaymentId`) from `captured`/`active` (idempotent recovery), `pending`/`authenticated`/`created` (preserved for retry), and timeouts/HTTP 5xx/unknown statuses (preserved as `intent` with actionable `reconciliationLastError` and scheduled retry).
  - Released bound `PromotionRedemption` records on confirmed failure.

### 2.2 Strict Promotion Binding (`bizwapp-BackEnd`)
- **Root Cause:** `fulfillCapturedTransaction()` still queried `$or: [{ transactionId: null }, { transactionId: tx._id }]`, allowing an unbound reservation to be consumed by an arbitrary transaction.
- **Fixes (`services/billingService.js`):**
  - Removed the `transactionId: null` fallback completely in `fulfillCapturedTransaction()`.
  - Bound reservations strictly in `createCheckoutSession()` only when `status: "reserved"`, `transactionId: null`, `reservedUntil > now`, and promotion is active and plan-eligible; released bound reservations if provider session creation fails.
  - Verified `reservedUntil > now`, `promo.isActive`, plan eligibility, and atomic `{ _id, status: "reserved", transactionId: tx._id }` transition to `redeemed` inside `fulfillCapturedTransaction()`.
  - Added `reconcileUnboundPromotionReservations()` to expire stale historical unbound reservations non-destructively while decrementing `Promotion.redeemedCount` and preserving historical financial records.

### 2.3 Production Dependency Security (`bizwapp-BackEnd` & `Bizwapp`)
- **Backend:** Upgraded `mongoose` from `^8.12.1` to `9.13.6`, updating the transitive `mongodb` driver and eliminating all `mongodb` critical advisories (`GHSA-qmhq-mh7j-xr7c`, `GHSA-77w5-j825-v4qm`, `GHSA-c5cf-gf4q-92vj`). Updated `runWithOptionalTransaction()` for `mongodb@7` standalone test fallback (`does not support retryable writes`) while keeping `NODE_ENV === "production"` / `REQUIRE_DB_TRANSACTIONS === "true"` fail-closed.
- **Frontend:**
  - Uninstalled `xlsx` (SheetJS, no upstream patch for Prototype Pollution `GHSA-4r6h-8v6p-xvw6` and ReDoS `GHSA-5pgg-2g8v-p4x9`) and replaced it with `read-excel-file/browser` (`readSheet`) + an RFC-4180 CSV parser in `lib/spreadsheet.ts` and `components/contacts/ImportContactsDialog.tsx`.
  - Upgraded `zod` to `^4.6.7` (eliminating `GHSA-mrhx-c7xc-m3w5`) and ran `npm audit fix` (eliminating `glob` `GHSA-3g3m-2fjr-6pw4`, `GHSA-c6wh-w8c3-cv3g` and `minimatch` `GHSA-g3hv-75wg-m249`, `GHSA-c859-jr93-m5j4`).

### 2.4 Database & Webhook Safety (`bizwapp-BackEnd`)
- **Root Cause:** `BillingWebhookEvent.init()` relies on Mongoose `autoIndex`, which is disabled in hardened production setups.
- **Fixes (`services/billingService.js`):**
  - Updated `ensureWebhookIndex()` (`verifyOrCreateWebhookUniqueIndex()`) to inspect `BillingWebhookEvent.collection.indexes()` for `{ provider: 1, eventId: 1 }` with `unique: true`, create it via `createIndex` if missing, and fail closed (`billing_webhook_index_missing`) if unavailable.
  - Added `ensureBillingIndexes()` for explicit deployment index verification/creation (`BillingWebhookEvent`, `BillingTransaction`, `PromotionRedemption`).

### 2.5 Cache Invalidation & Contact Projections (`bizwapp-BackEnd`)
- **Fixes (`controllers/getContacts.js`, `contactController.js`, `contactExtrasController.js`, `updateContact.js`, `deleteContacts.js`, `deleteMultipleContacts.js`):**
  - Added `invalidateAvailableTagsCache(workspaceId, userId)` with bounded FIFO eviction (`TAGS_CACHE_MAX_ENTRIES = 500`, 15s TTL) and wired invalidation into contact create, update, bulk tag update, CSV/sheet import, single delete, and multi-delete controllers.
  - Added `workspaceId updatedAt` to `.select(...)` in `getContacts.js`.
  - **Multi-instance consistency:** In-process `Map` caches (`availableTagsCache` and `planDefCache`) invalidate immediately on the mutating instance and bound cross-instance staleness to 15 seconds for non-critical catalog/filter reads, while billing/quota enforcement reads fresh database state.

---

## 3. Changed Files

### `bizwapp-BackEnd` (`d9c5946e7831d00af3b479e187afc20cf461ebd0`)
- `package.json`, `package-lock.json` (`mongoose` `9.13.6`)
- `models/BillingTransaction.js`
- `services/billingService.js`
- `controllers/getContacts.js`, `controllers/contactController.js`, `controllers/contactExtrasController.js`, `controllers/updateContact.js`, `controllers/deleteContacts.js`, `controllers/deleteMultipleContacts.js`
- `tests/b09b-billing.test.js`, `tests/b09b-r1-hardening.test.js`, `tests/b09c-catalog-billing.test.js`
- `tests/b09d3-r2-hardening.test.js` (new)

### `Bizwapp` (`c0cc1b4470067229713ef76a71ecebbe3c7c75ba`)
- `package.json`, `package-lock.json` (`read-excel-file`, `zod@^4.6.7`, removed `xlsx`)
- `lib/spreadsheet.ts` (new)
- `components/contacts/ImportContactsDialog.tsx`
- `tests/b09d3-r2-spreadsheet.test.mjs` (new)
- `docs/B09-D3-R2-ACCEPTANCE.md` (this report)

---

## 4. Financial Safety Verification Matrix

| Invariant | Verification Method | Result |
|---|---|---|
| Timeout / HTTP 5xx / unknown status during reconciliation never marks `failed` | `tests/b09d3-r2-hardening.test.js` | **PASS** |
| `pending` / `authenticated` preserved for retry; `active` / `captured` recovered; `cancelled` marked `failed` | `tests/b09d3-r2-hardening.test.js` | **PASS** |
| Concurrent reconciliation workers claim intents atomically | `tests/b09d3-r2-hardening.test.js` | **PASS** |
| Duplicate payment fulfillment under concurrent callers issues 1 invoice | `tests/b09d3-r2-hardening.test.js` | **PASS** |
| Cross-transaction & unbound (`transactionId: null`) promotion consumption rejected | `tests/b09d3-r2-hardening.test.js` | **PASS** |
| Expired promotion rejected & slot released; historical unbound reservations reconciled | `tests/b09d3-r2-hardening.test.js` | **PASS** |
| Concurrent duplicate webhooks deduplicated even after `dropIndexes()` (`autoIndex: false` simulation) | `tests/b09d3-r2-hardening.test.js` | **PASS** |
| Repeated plan migration idempotent & grandfathered `v1` subscriptions preserved | `tests/b09d3-r2-hardening.test.js` | **PASS** |

---

## 5. Dependency Security Audit (`npm audit --omit=dev`)

| Repository | Before B09-D3-R2 | After B09-D3-R2 | Remaining Advisories & Exposure |
|---|---|---|---|
| `bizwapp-BackEnd` | 2 critical (`mongodb` via `mongoose`) | **0 vulnerabilities** (0 critical, 0 high, 0 moderate, 0 low) | None |
| `Bizwapp` | 7 vulnerabilities (3 high: `xlsx`, `zod`, `postcss`; 4 moderate: `glob`, `minimatch`, `next`, `sucrase`) | **2 vulnerabilities** (1 high: `postcss <=8.5.22`, 1 moderate: `next`) | `GHSA-qx2v-qp2m-jg93`, `GHSA-6g55-p6wh-862q`, `GHSA-fxqj-rqcc-2cmp`, `GHSA-r28c-9q8g-f849` in `node_modules/next/node_modules/postcss` (requires breaking upgrade to `next@16.5.3`). **Exposure:** Build/dev-time CSS compilation of trusted repository stylesheets only; zero untrusted user CSS reaches `postcss` at runtime. **Residual Risk:** Low. |

---

## 6. Performance Benchmark Comparison (30,000 Seeded Contacts Across 3 Tenants)

Measured in isolated `tests/b09d3-commercial-acceptance.test.js` on local Windows + in-process `mongodb-memory-server` replica set:

| Metric | Pre-R1 Baseline | R1 (Full Suite) | R2 (Full Suite, `mongoose 9.13.6`) | Target |
|---|---:|---:|---:|---|
| `contactsGet` p95 | 3295.87 ms | 513.02 ms | **259.08 ms** (p50: 257.24 ms, p99: 263.94 ms) | < 500 ms (**PASS**) |
| `subscriptionGet` p95 | 900.28 ms | 463.09 ms | **246.72 ms** (p50: 240.56 ms, p99: 247.79 ms) | < 250 ms (**PASS**) |
| `webhookIngest` p95 | 497.56 ms | 314.57 ms | **156.49 ms** (p50: 154.40 ms, p99: 158.77 ms) | < 200 ms (**PASS**) |
| `concurrentQuota50Ms` | 1248.19 ms | 307.33 ms | **151.09 ms** | — |
| Process RSS | — | 331 MB | **425 MB** | Bounded |

> **Infrastructure Limitation:** Local benchmarks ran against an in-process single-node `mongodb-memory-server` replica set without external Redis cluster load. Production-equivalent MongoDB Atlas + Redis staging re-verification remains a pre-live prerequisite.

---

## 7. Complete Test Counts & GitHub Actions Evidence

### Local Execution
- **`bizwapp-BackEnd`:**
  - `npm ci`: **PASS**
  - `npm test`: **106/106 PASS** (36 suites, 0 failed, 0 skipped, 0 cancelled)
  - `node -e "require('./server'); console.log('runtime_smoke_ok')"`: **PASS** (`runtime_smoke_ok`)
  - `npm audit --omit=dev`: **PASS** (0 vulnerabilities)
- **`Bizwapp`:**
  - `npm install` (after clean `node_modules` clear): **PASS** (Note: `npm ci` was verified remotely in GitHub Actions Linux CI below)
  - `npm run typecheck`: **PASS** (0 errors)
  - `npm run lint`: **PASS** (0 warnings/errors)
  - `npm test`: **56/56 PASS** (4 suites, 0 failed, 0 skipped)
  - `NEXT_PUBLIC_API_URL=http://localhost:5001 npm run build`: **PASS** (34 routes compiled; `/contacts` JS reduced from 125 kB to 34.1 kB)
  - `node tests/e2e/playwright-smoke.mjs`: **PASS** (`CI_PLAYWRIGHT_SMOKE_PASS`)
  - `npm audit --omit=dev`: **2 vulnerabilities** (`next`/`postcss` only; 0 `xlsx`/`zod`/`glob`/`minimatch`)

### GitHub Actions Evidence
- **`Bizwapp` (`Next.js CI`):**
  - Run `50622481200` on SHA `c0cc1b4470067229713ef76a71ecebbe3c7c75ba`: **completed / success** — https://github.com/SolutioneersInfotech/Bizwapp/actions/runs/50622481200
- **`bizwapp-BackEnd`:**
  - Private repository; unauthenticated GitHub REST API returned `404 Not Found` and `gh` CLI is not installed in this environment, so remote backend workflow run URLs/conclusions could not be queried from here.

---

## 8. Migration & Rollback Instructions

### Production Index Verification (`autoIndex: false`)
Before deploying or enabling webhooks in production, run once against the production MongoDB URI:
```bash
node -e "require('dotenv').config(); const mongoose = require('mongoose'); const { ensureBillingIndexes } = require('./services/billingService'); (async () => { await mongoose.connect(process.env.MONGO_URI); await ensureBillingIndexes(); console.log('indexes_ok'); await mongoose.disconnect(); })()"
```
### Unbound Promotion Reservation Cleanup (Safe, Non-Destructive)
```bash
node -e "require('dotenv').config(); const mongoose = require('mongoose'); const { reconcileUnboundPromotionReservations } = require('./services/billingService'); (async () => { await mongoose.connect(process.env.MONGO_URI); console.log(await reconcileUnboundPromotionReservations()); await mongoose.disconnect(); })()"
```
### Rollback
- Revert `bizwapp-BackEnd` to `ae77a92` and `Bizwapp` to `402920a` if needed; no destructive schema or data migrations were introduced.

---

## 9. Verdicts & Launch Recommendation

- **Technical Verdict:** **PASS** — 106/106 backend tests, 56/56 frontend tests, typecheck, lint, production build, Playwright Chromium smoke, and `Bizwapp` GitHub Actions run `50622481200` all pass.
- **Security Verdict:** **PASS (With Documented Build-Time Residual Risk)** — `bizwapp-BackEnd` has 0 production dependency vulnerabilities; `Bizwapp` has 0 runtime-exploitable vulnerabilities (`next`-bundled `postcss` is build-time only and documented).
- **Financial Verdict:** **SHADOW-READY** — Payment reconciliation, strict promotion binding, webhook unique index enforcement, and repeatable plan migration are verified; live billing remains disabled (`shadow` mode).
- **Commercial Launch Recommendation:** **HOLD (Live Payment Activation) / GO (Shadow Production Release)** — Safe to deploy both repositories in `shadow` mode immediately. Hold enabling live Razorpay charges (`BILLING_ENFORCEMENT_MODE=enforce`) until: (1) `bizwapp-BackEnd` GitHub Actions status is confirmed on `d9c5946`, (2) live Razorpay keys/webhook secrets and `ensureBillingIndexes()` are verified in staging/production, and (3) a production-equivalent MongoDB Atlas + Redis staging run confirms SLA latencies under live network topology.
