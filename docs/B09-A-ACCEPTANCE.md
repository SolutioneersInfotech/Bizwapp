# B09-A Multi-Tenant SaaS Subscription, Trial, Entitlement & Usage-Metering Foundation

**Acceptance Verdict**: **PASS** (verified against isolated `MongoMemoryServer` and mocked providers; enforcement defaults to `BILLING_ENFORCEMENT_MODE=shadow` so existing production users and CRM workflows are unaffected).

## 1. Paired Repository SHAs (`main`)
- **`bizwapp-BackEnd`**: committed on `main` with `SubscriptionPlan`, `WorkspaceSubscription`, `UsageCounter`, `UsageEvent`, `subscriptionService.js`, `entitlementMiddleware.js`, `subscriptionController.js`, routes, and `tests/b09a-subscription.test.js` (building on `e13499250c3200a135f8bded67daeb52f5a8501b`).
- **`Bizwapp`**: committed on `main` with `lib/subscription-api.ts`, `contexts/WorkspaceContext.tsx`, `components/subscription/EntitlementGuard.tsx`, `tests/b09a-subscription.test.mjs`, and this report (building on `b77ad4618a102d68923c5f05ca6e3e8db83dcd2d`).

## 2. Versioned Plan Catalog & Entitlement Matrix (`models/SubscriptionPlan.js`)
Prices are intentionally omitted; plans are versioned (`code + version`) and configurable via DB or `DEFAULT_PLANS`:

| Plan | `maxContacts` | `maxTeamMembers` | `maxMessagingAccounts` | `maxMonthlyMessages` | Features |
|---|---:|---:|---:|---:|---|
| `starter` (v1) | 1,000 | 3 | 1 | 5,000 | `campaigns` |
| `growth` (v1, default 14d trial) | 10,000 | 10 | 3 | 25,000 | `campaigns`, `automation`, `advancedReports` |
| `professional` (v1) | 50,000 | 25 | 10 | 100,000 | `campaigns`, `automation`, `apiKeys`, `advancedRbac`, `sla`, `advancedReports` |
| `enterprise` (v1) | 500,000 | 250 | 50 | 1,000,000 | All features + custom limits/overrides |

## 3. Lifecycle, Quotas & Data Preservation
- **Workspace-Scoped**: `WorkspaceSubscription` is keyed uniquely by `workspaceId`, independent of individual user identities.
- **States**: `trialing` (configurable `DEFAULT_TRIAL_DAYS=14`), `active`, `past_due`, `suspended`, `cancelled`, `expired`.
- **Non-Destructive Expiration**: Expired/suspended/cancelled workspaces retain all CRM data and retain read + CSV export + billing access (`readOnlyExportAllowed: true`) while blocking new premium/write operations when enforcement is active.
- **Idempotent Usage Metering**: `recordIdempotentUsage()` inserts `UsageEvent` (`unique { workspaceId, idempotencyKey }`) before atomically `$inc`-ing `UsageCounter` (`unique { workspaceId, periodKey, metric }`), preventing double-counting and enforcing concurrency-safe monthly quotas.
- **Provider-Neutral Billing Contract**: `billingProvider` (`none | razorpay | stripe`), `externalCustomerId`, `externalSubscriptionId` ready for future payment integration.

## 4. API Contracts
- `GET /api/auth/subscription/plans` — Lists active versioned plans.
- `GET /api/auth/workspaces/:workspaceId/subscription` — Returns effective subscription, plan, merged limits/features, enforcement flag, and current period usage (`team:read`).
- `GET /api/auth/workspaces/:workspaceId/subscription/usage` — Returns current period resource counts and metered usage (`team:read`).
- `POST /api/auth/workspaces/:workspaceId/subscription/plan` — Upgrades/downgrades workspace plan (`workspace:update`, audited).
- `POST /api/ops/workspaces/:workspaceId/subscription-override` — Platform-admin audited override for `customLimits`, `customFeatures`, `grandfathered`, `enforcementOverride`, and `status` (`requirePlatformAdmin`).

## 5. Safe Migration & Rollout Strategy
1. Deploy with `BILLING_ENFORCEMENT_MODE=shadow` (default): all existing and new workspaces receive a 14-day `growth` trial lazily (or via `backfillWorkspaceSubscriptions()`) without restricting any existing production user.
2. Enable `enforcementOverride: "enforce"` on test/pilot workspaces first, then switch `BILLING_ENFORCEMENT_MODE=enforce` once payment processing (B09-B) is live.
3. **Rollback**: Set `BILLING_ENFORCEMENT_MODE=shadow` to disable quota/feature blocking immediately without code or DB changes.
