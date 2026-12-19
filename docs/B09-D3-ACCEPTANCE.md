# B09-D3 Acceptance Report — Integrated Commercial Acceptance & Launch Hardening

## 1. Financial Correctness & Crash-Recovery Hardening

- **Production Replica-Set Enforcement**: `runWithOptionalTransaction` in `services/billingService.js` fails closed (`503 database_transactions_required`) in `NODE_ENV=production` or `REQUIRE_DB_TRANSACTIONS=true` when MongoDB does not support multi-document transactions.
- **Stale Lock & Intent Recovery**:
  - `recoverUnfulfilledPayments()` recovers both `fulfillmentStatus: "pending"` and stale `fulfillmentStatus: "fulfilling"` (`fulfillmentLockedAt` > 5 min old) transactions without duplicate invoices.
  - `reconcileInterruptedIntents()` transitions stale `status: "intent"` transactions (> 15 min old) to `failed`.
  - `PromotionRedemption` finalization is bound to eligible `checkout` plans (`promo.eligiblePlans.includes(tx.planCode)`).
- **Non-Destructive Plan Migration**: `migrateZeroPricedPlans()` updates legacy unpriced plans to approved launch pricing while preserving `grandfathered` `entitlementSnapshot` records.

## 2. Browser Acceptance & Playwright CI

- **React `#418` Hydration Fix**: Deferred `getActiveWorkspaceId()` `localStorage` read into `useEffect` in `contexts/WorkspaceContext.tsx`.
- **CI Browser Smoke**: Added `tests/e2e/playwright-smoke.mjs` and wired headless Chromium execution into `.github/workflows/ci.yml` asserting `0` uncaught `pageerror`, `0` React `#321`/`#418` errors, and `0` HTTP `5xx` responses across `/`, `/pricing`, `/login`, `/dashboard`, and `/settings/workspace?section=billing`.
- **Browser Journey Results (`localhost:3902`)**:
  - `/`, `/pricing` (desktop & mobile), `/signup` plan intent, `/login`, `/dashboard`, `/contacts`, `/conversations`, `/campaigns`, `/automation`, `/templates`, and `/settings/workspace?section=billing`: **PASS** (`0` console errors; React `#321` & `#418` resolved; `step_129_shot_1_billing_post_fix_1440x900.png`).
  - `/reports`: **FAIL under sparse mock response** (`TypeError: Cannot read properties of undefined (reading 'sentChangePct')` when `GET /api/auth/analytics` omits `comparison`).

## 3. Multi-Tenant Scale & Performance Benchmark (`b09d3-load-benchmark.test.js`)

Measured on isolated `MongoMemoryServer` with **30,000 contacts** across 3 Professional tenants (30 concurrent requests per endpoint, 50 concurrent atomic `recordIdempotentUsage` reservations):
- **Process RSS Memory**: `333 MB`
- **`GET /getContacts`**: `p50 = 2662.98 ms`, `p95 = 3295.87 ms`, `p99 = 3304.54 ms`
- **`GET /subscription`**: `p50 = 883.58 ms`, `p95 = 900.28 ms`, `p99 = 904.62 ms`
- **`POST /billing/webhooks/mock`**: `p50 = 496.19 ms`, `p95 = 497.56 ms`, `p99 = 498.53 ms`
- **50 Concurrent Atomic Quota Reservations**: `1248.19 ms` (`50/50` counted, `0` errors)
- **Capacity Recommendation**: Starter/Growth launch tiers are sustainable on Northflank API + MongoDB Atlas M10+ replica set + Redis. Supporting Professional limits (200,000 contacts / 500,000 monthly outbound messages per tenant) requires separating `PROCESS_ROLE=worker` from `PROCESS_ROLE=api`, MongoDB M10/M20 replica set, and load testing against production-like Atlas & Redis instances.

## 4. Commercial Unit Economics (Estimates, INR/month)

| Tier | Price (excl. GST) | Est. Payment Fee (~2%) | Est. Infra/DB/Redis Share (Typical → Max) | Gross Margin (Typical) |
|---|---:|---:|---:|---:|
| Free (`free`) | ₹0 | ₹0 | ₹15 – ₹45 (capped at 500 contacts / 500 msgs) | Loss-leader (capped by `MAX_OWNED_WORKSPACES_PER_USER=5`, 1 trial/owner) |
| Starter (`starter`) | ₹699 | ~₹14 | ₹60 – ₹140 | ~₹625 (~89%) |
| Growth (`growth`) | ₹1,499 | ~₹30 | ₹150 – ₹350 | ~₹1,319 (~88%) |
| Professional (`professional`) | ₹2,999 | ~₹60 | ₹350 – ₹900 | ~₹2,589 (~86%) |

*Note: Meta Cloud API and Twilio WhatsApp conversation charges are billed directly by Meta/Twilio to the customer (0% BizWapp markup).*

## 5. Security, Audit & External Provider Readiness

- **`npm audit --omit=dev`**:
  - `bizwapp-BackEnd`: `3` vulnerabilities (`1` high, `2` critical, `0` moderate/low)
  - `Bizwapp`: `7` vulnerabilities (`4` moderate, `3` high, `0` critical)
- **Meta App Review Checklist**:
  - Permissions: `whatsapp_business_management`, `whatsapp_business_messaging`, `business_management`.
  - Video Sequence: (1) Login via centralized OIDC, (2) Workspace Settings → Messaging Accounts → Connect Meta Embedded Signup, (3) Template sync & approval status, (4) Team Inbox outbound message & 24h window enforcement.
- **Razorpay Test-Mode**: Mock/HMAC flows verified; live Razorpay test-mode checkout & webhook delivery remain unverified pending `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, and `providerPlanIds`.

## 6. Final Verification Counts & Verdicts

- **`bizwapp-BackEnd`**: `npm test` -> **100/100** passed across **35** suites (`0` failed, `0` skipped, `0` cancelled); `runtime_smoke_ok` (`exit 0`).
- **`Bizwapp`**: `npm run typecheck` **PASS**, `npm run lint` **PASS**, `npm test` **54/54** passed, `npm run build` **PASS**.

### GO / NO-GO Verdicts
- **Technical Readiness**: **CONDITIONAL GO** (resolve `/reports` optional-chaining guard for missing `comparison` object and review `npm audit` criticals).
- **Financial Readiness**: **NO-GO for Live Payments** (awaiting Razorpay live/test credentials, `BILLING_SUPPLIER_STATE`, and `providerPlanIds` on Northflank).
- **Infrastructure Capacity**: **CONDITIONAL GO** (Starter/Growth ready on replica-set MongoDB + Redis; Professional full-scale quotas require dedicated worker deployment + Atlas load validation).
- **Commercial Launch**: **NO-GO** (`BILLING_ENFORCEMENT_MODE=shadow`, `FOUNDING100.isActive=false`, `AddonCatalog.purchasable=false` remain disabled pending commercial sign-off).
