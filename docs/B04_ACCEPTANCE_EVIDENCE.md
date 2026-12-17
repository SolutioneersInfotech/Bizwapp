# B04-C Integrated WhatsApp Business Acceptance Evidence

Date: 2026-12-17  
Baseline Paired SHAs (before B04-C evidence/fix commits):
- `Bizwapp` (`main`): `dcb1ef4d674c2bb22521c375f233495b76ff15a0`
- `bizwapp-BackEnd` (`main`): `49375eac5b796a1b57550d1e32fec0aecd4879c5`

## 1. Scope & Mocked vs. Real Meta Verification

> **Important Distinction:** All B04-C verification runs used **isolated `MongoMemoryServer` databases and mocked `axios` Meta Graph API responses**. No real customer messages were sent and no live Meta App credentials or production databases were touched.

- **Mocked / Isolated Acceptance Verified**:
  - Meta Embedded Signup `start` RBAC (`viewer` blocked with `403`), callback cancellation/missing-parameter UI handling (`/whatsapp/callback`), multi-WABA/multi-phone discovery (`pn-1a`, `pn-1b`, `pn-2a`) across isolated workspaces, zero token leakage in API responses, AES-256-GCM encryption at rest + token rotation, and disconnect.
  - Media/template attachment controllers (`controllers/sendImage.js`, `controllers/uploadImage.js`, `controllers/sendtemplatewithfile.js` in `bizwapp-BackEnd`) updated to use workspace-scoped encrypted `WhatsAppAccount` credentials instead of `process.env.WA_ACCESS_TOKEN` / `WA_PHONE_NUMBER_ID`.
  - Template synchronization, `429` retry handling (`postAttempts === 2`), `24h` messaging-window enforcement, fail-closed webhook HMAC-SHA256 verification (`401` on invalid signature), duplicate webhook idempotency (`WebhookEvent`), and real `socket.io-client` room isolation (`ws1` vs `ws2`).
- **Real Meta Verification (Not Executed)**:
  - Live Meta OAuth Embedded Signup handshake, live WABA phone-number discovery, and live Meta Cloud API webhook delivery require live Meta App credentials and public HTTPS callback/webhook endpoints.

## 2. Test & Build Results

- **`Bizwapp` (`npm test`)**: **11 passed, 0 failed, 0 skipped** (3 suites).
- **`Bizwapp` (`npm run build`)**: **Passed** (`next build` compiled cleanly in 77s; 32/32 static pages generated).
  - Note: Standalone `npx tsc --noEmit` reports pre-existing legacy TypeScript errors in older CRM pages (`app/automation/page.tsx`, `app/connect-account/page.tsx`, `app/contacts/page.tsx`, `components/ChatArea.tsx`, `components/ClientLayout.tsx`, `components/ConversationList.tsx`, etc.); `npm run lint` prompts interactively for ESLint setup.
- **`Bizwapp` Browser UI Check (`http://localhost:3000`, `1440x900`)**:
  - `/whatsapp/callback?error=access_denied` rendered the cancellation alert and `"Back to Workspace Settings"` link cleanly without overlap.
  - `/whatsapp/callback` (no params) rendered `"Missing authorization code or state from Meta. Please restart Embedded Signup."` cleanly without overlap.
- **`bizwapp-BackEnd` (`npm test`)**: **27 passed, 0 failed, 0 skipped** (9 suites).
- **`bizwapp-BackEnd` Integrated Script (`MongoMemoryServer` + mocked `axios` + `socket.io-client`)**: Exited `0` (`B04C_INTEGRATED_ACCEPTANCE_PASSED`).

## 3. Required Meta Configuration

- **Frontend (`Bizwapp`)**: `NEXT_PUBLIC_META_APP_ID`, `NEXT_PUBLIC_META_EMBEDDED_SIGNUP_CONFIG_ID`, `NEXT_PUBLIC_META_EMBEDDED_SIGNUP_REDIRECT_URI` (e.g., `https://www.bizwapp.com/whatsapp/callback`), `NEXT_PUBLIC_META_GRAPH_API_VERSION` (optional, default `v21.0`).
- **Backend (`bizwapp-BackEnd`)**: `META_APP_ID`, `META_APP_SECRET`, `META_EMBEDDED_SIGNUP_REDIRECT_URI`, `WHATSAPP_WEBHOOK_VERIFY_TOKEN`, `WHATSAPP_CREDENTIALS_ENCRYPTION_KEY`, `META_GRAPH_API_VERSION` (optional, default `v21.0`).
- **Meta App Dashboard**: Register `https://www.bizwapp.com/whatsapp/callback` as a Valid OAuth Redirect URI, configure Embedded Signup with `whatsapp_business_management` and `whatsapp_business_messaging`, and subscribe the `messages` webhook to `<backend-origin>/webhook`.

## 4. Remaining Blockers

1. **Live Meta App credentials & webhook/callback cutover** required for real end-to-end Meta verification.
2. **Hosted GitHub Actions CI status** could not be queried from this environment (`gh` CLI is not installed and both repositories are private).
