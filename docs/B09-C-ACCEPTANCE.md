# B09-C Acceptance Report — Commercial Pricing, Catalog, Promotions, Add-ons & Customer Billing

## 1. Commercial Plan Configuration (Minor INR Units)

| Plan | Monthly (paise) | Annual (paise) | Future Standard Monthly | Users | Contacts | Messaging Accounts | Monthly Outbound Msgs | Active Workflows |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Free (`free`) | `0` (₹0) | `0` (₹0) | `0` | 1 | 500 | 1 | 500 | 0 |
| Starter (`starter`) | `69900` (₹699) | `699000` (₹6,990) | `99900` (₹999) | 3 | 10,000 | 1 | 25,000 | 3 |
| Growth (`growth`, recommended) | `149900` (₹1,499) | `1499000` (₹14,990) | `249900` (₹2,499) | 10 | 50,000 | 3 | 100,000 | 25 |
| Professional (`professional`) | `299900` (₹2,999) | `2999000` (₹29,990) | `499900` (₹4,999) | 25 | 200,000 | 10 | 500,000 | 100 |
| Enterprise (`enterprise`, custom) | Custom | Custom | Custom | Configurable | Configurable | Configurable | Configurable | Configurable |

- **Feature Tiers**:
  - **Free**: Inbox, contacts, templates, provider connections (no campaigns, no automation).
  - **Starter**: Campaigns, Google Sheets, basic automation (`maxActiveWorkflows: 3`).
  - **Growth**: Advanced automation, reporting, API access, team routing.
  - **Professional**: Advanced RBAC, SLA, audit logs, custom fields, advanced reporting.
  - **Enterprise**: Configurable entitlements & negotiated pricing.

## 2. Trials, Promotions & Add-ons

- **14-day Growth Trial**: New workspaces receive a 14-day `growth` trial with `trialConsumedAt` recorded on creation (no card/mandate required). Expired trials automatically downgrade to `free` (`status: "active"`), preserving existing data and read/export access while preventing repeat trial activation.
- **Monthly Quota Reset**: `getCurrentPeriodKey` resets monthly usage counters on UTC `YYYY-MM` boundaries independently of annual billing cycles.
- **Founding Customer Offer (`FOUNDING100`)**: Seeded with `isActive: false` (disabled until commercial approval), `maxSlots: 100`, `protectionMonths: 12`. Atomic `PromotionRedemption` + `$lt: ["$redeemedCount", "$maxSlots"]` prevents duplicate or multi-slot race redemption and locks `lockedMonthlyMinor`/`lockedAnnualMinor` while continuously subscribed.
- **Add-ons (`AddonCatalog`)**: Seeded with 7 add-ons (`extra_user` ₹149/mo, `extra_messaging_account` ₹299/mo, `extra_contacts_10k` ₹99/mo, `extra_workflows_10` ₹199/mo, `assisted_setup` ₹999 one-time, `custom_workflow_impl` from ₹1,999, `data_migration` from ₹1,499). Self-serve purchases are gated behind `purchasable: false` until financial acceptance; negotiated services route through sales enquiries (`/#demo`).

## 3. Public Pricing & Customer Billing UI

- **`/pricing` (`app/pricing/page.tsx`)**: Public route (`middleware.ts` & `AppShellProviders.tsx`), consumes `GET /api/auth/public/pricing-catalog` with zero hardcoded commercial prices, Monthly/Annual toggle (2 months free), Growth recommended badge, feature matrix, add-ons, FAQs, and transparent zero-markup Meta/Twilio + 18% GST disclosure.
- **Settings → Workspace → Billing & Subscription (`components/settings/BillingSubscriptionTab.tsx`)**: Displays plan & trial countdown, 5 usage meters, plan selector & Razorpay recurring/prepaid checkout summary with server-calculated GST, promotion redemption, add-on management, GSTIN + 36 Indian States/UTs selector, invoice/credit-note history with HTML tax document download, `workspace:manage` RBAC, and workspace-switch request cancellation (`epochRef`).
- **Platform Admin APIs**: `/api/ops/catalog/plans`, `/api/ops/catalog/promotions`, `/api/ops/catalog/addons` protected by `requirePlatformAdmin`.

## 4. Migration, Environment & Capacity Notes

- **Migration Strategy**: Non-destructive `$setOnInsert` catalog seeding preserves existing workspace subscriptions and admin overrides. `BILLING_ENFORCEMENT_MODE` remains `shadow` so existing production workspaces are never restricted.
- **Capacity Limitations**: Increased tier limits (up to 500,000 monthly messages / 200,000 contacts on Professional) are provisional and must be load-tested against production MongoDB/Redis capacity before enabling `BILLING_ENFORCEMENT_MODE=enforce`.

## 5. Verification Evidence

- **`Bizwapp`**:
  - `npm run typecheck`: **PASS** (0 errors)
  - `npm run lint`: **PASS** (0 warnings/errors)
  - `npm test`: **53/53** tests passed across **3** suites (`0` failed, `0` skipped)
  - `npm run build`: **PASS** (34 static/dynamic routes compiled; `/pricing` SSR HTTP `200 OK`)
- **`bizwapp-BackEnd`**:
  - `node -e "require('./server'); console.log('runtime_smoke_ok')"`: **PASS**
  - `npm test`: **93/93** tests passed across **32** suites (`0` failed, `0` skipped, `0` cancelled)
- **Chromium Browser Check**:
  - Verified `/pricing` SSR returns `200 OK`, but client hydration in local `next@15.5.31` + `react@19.3.1` threw `Minified React error #321` (`Invalid hook call` in `next/dist/compiled/react-dom`) across `/`, `/login`, and `/pricing` (`step_42.png` / `step_26.png` captured showing the global fallback error).

## 6. Explicit Remaining Launch Blockers

1. **Client Hydration Error (`React #321`)**: Resolve the `next@15.5.31` (`19.2.0-canary` compiled `react-dom`) vs `react@19.3.1` client hydration mismatch before enabling public `/pricing` or billing checkout in production.
2. **Carried-Forward B09-B-R1 Financial Blockers (for B09-D)**: Atomic multi-document transaction activation, duplicate renewal prevention under live Razorpay webhooks, exact captured-payment reconciliation, complete GST state-code validation, original-payment refund binding, and quota concurrency under load.
3. **Live Razorpay & Commercial Approval**: Provision `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, Razorpay `providerPlanIds`, activate `FOUNDING100` / add-on `purchasable` flags only after commercial sign-off, and keep `BILLING_ENFORCEMENT_MODE=shadow` until B09-D sign-off.
