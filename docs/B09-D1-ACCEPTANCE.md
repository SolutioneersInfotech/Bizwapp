# B09-D1 Acceptance Report — Frontend Runtime Stabilization & Chromium Acceptance

## 1. Root Cause Analysis: React `#321` (`Invalid hook call`)

- **Symptom**: All client routes (`/`, `/login`, `/pricing`) threw `Minified React error #321` / `Invalid hook call` in `next@15.5.31`'s `react-dom-client` and rendered Next.js's global error fallback.
- **Root Cause**: In `contexts/WorkspaceContext.tsx` (introduced during B09-A), two `useCallback` hooks (`hasEntitlement` and `refreshSubscription`) were accidentally nested inside a `useEffect(() => { ... }, [refreshWorkspaces, resetClientCaches])` callback, violating the Rules of Hooks on every route wrapped by `WorkspaceProvider` in `app/layout.tsx`.
- **Dependency Audit**: `npm ls react react-dom` confirmed a single deduplicated `react@19.3.1` / `react-dom@19.3.1` tree with no duplicate React packages.
- **Fix & Guardrails**:
  - Removed the duplicate nested `useCallback` declarations inside `useEffect` in `contexts/WorkspaceContext.tsx`.
  - Enabled `"react-hooks/rules-of-hooks": "error"` explicitly in `.eslintrc.json`.
  - Added `tests/b09d1-runtime-browser.test.mjs` to fail CI if hooks are ever nested inside `useEffect` in `WorkspaceContext.tsx` and to verify plan-intent preservation & Razorpay Checkout wiring.

## 2. Additional B09-D1 Improvements

- **Selected Plan Intent Preservation**: `/pricing` plan CTAs pass `/signup?plan=<code>&cycle=<monthly|annual>`; `app/signup/page.tsx` persists `bw_selected_plan` and redirects new signups to `/settings/workspace?section=billing&plan=...` while displaying the selected plan in the signup subtitle.
- **Unapproved Promo Guard**: Strikethrough standard pricing on `/pricing` is gated behind `Boolean(catalog?.activePromotions?.length)`.
- **Razorpay Checkout Integration**: `components/settings/BillingSubscriptionTab.tsx` dynamically loads `https://checkout.razorpay.com/v1/checkout.js` when `provider === "razorpay"` and `keyId` is present, and always verifies payment server-side via `verifyBillingCheckout`.
- **UI Polish**: Refined `/pricing` plan card CTA sizing (`Start 14-day trial`) and Billing plan grid (`sm:grid-cols-2 xl:grid-cols-4`, `text-xs`) to prevent button text clipping.

## 3. Chromium Browser Acceptance Matrix (`localhost:3902` + Mock API `localhost:5001`)

| Journey / Route | Viewport | Console Errors | Result |
|---|---|---|---|
| `/` (Homepage) | `1440x900` | `0` | **PASS** |
| `/pricing` (Monthly & Annual toggle, 5 plans, 7 add-ons, zero-markup banner) | `1440x900` & `390x844` | `0` | **PASS** |
| `/pricing` -> `/signup?plan=growth&cycle=monthly` | `1440x900` | `0` | **PASS** |
| `/login` (`qa@bizwapp.test` sign-in -> `/dashboard`) | `1440x900` | `0` | **PASS** |
| `/dashboard` (`QA Workspace`, `OWNER`, onboarding modal) | `1440x900` | `0` | **PASS** |
| `/settings/workspace?section=billing` (Trial status, 5 usage meters, Select Growth checkout summary `₹1,499 + ₹269.82 GST = ₹1,768.82`, GSTIN `29ABCDE1234F1Z5`, invoice `BZW-202612-0001`) | `1440x900` & `390x844` | Non-blocking React `#418` hydration warning | **PASS** |
| `/contacts`, `/conversations`, `/campaigns`, `/automation` | `1440x900` | `0` | **PASS** |

- **Captured Screenshots**:
  - `step_54_shot_1.png` (Homepage desktop)
  - `step_123_shot_1_pricing_desktop_1440x900_check.png` (`/pricing` desktop)
  - `step_60_shot_1.png` (`/pricing` mobile `390x844`)
  - `step_111_shot_1_billing_desktop_1440x900.png` (Billing & Subscription desktop)
  - `step_113_shot_1_billing_mobile_390x844.png` (Billing & Subscription mobile)

## 4. Build, Lint, Typecheck & Test Results

- **`Bizwapp`**:
  - `npm run typecheck`: **PASS** (0 errors)
  - `npm run lint`: **PASS** (`No ESLint warnings or errors`)
  - `npm test`: **54/54** tests passed across **3** suites (`0` failed, `0` skipped)
  - `npm run build`: **PASS** (34 static/dynamic routes compiled)
- **`bizwapp-BackEnd`**: Unchanged (`6548391fcfbf5591633f01ff1efbe0789dabd5f3`, `93/93` tests passed).

## 5. Acceptance Verdict

- **B09-D1 Frontend Runtime Stabilization & Browser Acceptance**: **PASS**
- **Remaining Launch Blockers (for B09-D)**: Live Razorpay credentials (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`), Razorpay `providerPlanIds`, commercial activation approval, and switching `BILLING_ENFORCEMENT_MODE` from `shadow` to `enforce`.
