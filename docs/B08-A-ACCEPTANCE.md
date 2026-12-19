# B08-A-R1 Authentication Consolidation & Security Acceptance Report

**Acceptance Verdict**: **PASS** for repository code, OIDC discovery/PKCE flow, and security hardening (with isolated `MongoMemoryServer` and mocked OIDC/Google IdP). **Production cutover for centralized Google OAuth** remains blocked only on manual Northflank `auth-service` environment variables and Google Cloud Console redirect URI registration.

## 1. Paired Repository SHAs (`main`)
- **`bizwapp-BackEnd`**: `9cfb029e318954641f8ae19214f6d43a210ad3fc`
- **`Bizwapp`**: updated on `main` with `lib/server/oidc.ts` OIDC discovery fix, `docs/screenshots/b08a/`, and this report (building on `da332b1861d88f01e716a6c250e81d51e151bd72`).
- **`auth-service`**: No code changes required (`GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`, `/v1/auth/social/google/callback`, `idp_hint=google`, and `email_verified` enforcement are already implemented in `src/modules/social/social.routes.ts`).

## 2. Critical Defect Fixed in B08-A-R1
- **OIDC BFF JWKS Endpoint Hardcoding (`Bizwapp/lib/server/oidc.ts`)**:
  - `Bizwapp` previously hardcoded `${issuer}/.well-known/jwks.json` in `getJwks()`, whereas `https://auth.solutioneers.in/.well-known/openid-configuration` advertises `jwks_uri: https://auth.solutioneers.in/oauth/jwks`.
  - Replaced with cached OIDC discovery (`resolveJwksUri`), validating issuer match and HTTPS `jwks_uri` (allowing loopback HTTP only for local testing) before calling `createRemoteJWKSet`.

## 3. Exact Google Cloud, Northflank & Vercel Configuration (Deployment Order)

1. **Step 1 — Google Cloud Console (OAuth 2.0 Client)**:
   - Add Authorized Redirect URI:
     - `https://auth.solutioneers.in/v1/auth/social/google/callback`
   - Keep `https://api.bizwapp.com/api/auth/auth/google/callback` temporarily during staged cutover, then remove after Step 4 verification.
   - Google Sheets workspace integrations (`/add-google-sheet-contacts-send-temp`, `/get-google-sheet-info/:userId`, etc.) remain completely independent.
2. **Step 2 — Northflank (`auth-service`)**:
   - Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
   - Restart `auth-service` and verify `GET https://auth.solutioneers.in/v1/auth/social/providers` returns `["google","facebook"]`.
3. **Step 3 — Northflank (`bizwapp-BackEnd`)**:
   - Verify `AUTH_ISSUER=https://auth.solutioneers.in`, `AUTH_AUDIENCE=https://api.bizwapp.com`, `JWT_SECRET`, and `WA_CREDENTIALS_ENCRYPTION_KEY`.
   - Once centralized Google login is verified, unset `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` on `bizwapp-BackEnd` so legacy `/api/auth/auth/google` fails closed with `410 use_centralized_oidc`.
4. **Step 4 — Vercel (`Bizwapp`)**:
   - Verify `AUTH_ISSUER=https://auth.solutioneers.in`, `AUTH_CLIENT_ID=bizwapp-web`, `AUTH_AUDIENCE=https://api.bizwapp.com`, `AUTH_REDIRECT_URI=https://www.bizwapp.com/api/oidc/callback`, `AUTH_POST_LOGOUT_REDIRECT_URI=https://www.bizwapp.com/login`, `AUTH_SESSION_SECRET` (>= 32 chars), `AUTH_GOOGLE_ENABLED=true`, `AUTH_FACEBOOK_ENABLED=true`, `AUTH_APPLE_ENABLED=false`.
   - Optionally set `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=false` to disable legacy Google fallback unconditionally.

## 4. Staged Legacy Auth Retirement & Rollback Plan
- **Email/Password & Password Recovery**: `bizwapp-BackEnd` `/signup`, `/logIn`, `/forgot-password`, and `/reset-password` remain active alongside OIDC so existing bcrypt password users and `/auth/link-account` (explicit proof-based linking via `POST /api/auth/link-oidc` + CSRF) continue to operate without forced password resets or unsafe email-only merging.
- **Rollback**: Removing `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` from `auth-service` or setting `AUTH_GOOGLE_ENABLED=false` on Vercel reverts Google button discovery immediately without database or code changes.

## 5. Security Acceptance Matrix

| Domain | Audit Result & Controls Verified | Severity / Status |
|---|---|---|
| OIDC JWT / JWKS / PKCE / State / Nonce | `Bizwapp/lib/server/oidc.ts` & `bizwapp-BackEnd/services/tokenVerifier.js` enforce OIDC discovery `jwks_uri`, RS256, `iss`, `aud`, `exp`, `at+jwt`, `nonce`, and PKCE `S256` | Fixed & PASS |
| Sessions, Cookies & Logout | `HttpOnly`, `SameSite=Lax`, `Secure` (prod) cookies; `POST /api/oidc/logout` validates `Origin`, revokes refresh token, clears cookies, and calls `end_session_endpoint` | PASS |
| Account Linking | `POST /api/auth/link-oidc` requires independent proof of both identities, recent auth, verified email, `Origin` check, `bw_csrf` double-submit token, and replay protection (`ConsumedLinkToken`) | PASS |
| Tenant Isolation & RBAC | `resolveWorkspaceContext` + `requireWorkspacePermission` enforce active membership and granular roles (`Owner`, `Admin`, `Manager`, `Agent`, `Viewer`, custom roles) | PASS |
| API Keys | `x-api-key` / `Authorization: ApiKey` verified via SHA-256 hash (`apiKeyService.js`), strict workspace match, scope enforcement, expiry, rotation, revocation, and per-key rate limiting | PASS |
| CORS & Security Headers / CSP | Strict `ALLOWED_ORIGINS` on backend; `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `HSTS`, and `CSP` in `next.config.mjs` | PASS |
| Webhooks, Uploads, Rate Limiting & Sanitization | Fail-closed HMAC-SHA256 webhook verification in prod; `multer.memoryStorage()` 10MB + MIME whitelist; `authRateLimiter`/`otpRateLimiter`/`apiRateLimiter`; `sanitizeInput` strips `$`, `.`, `__proto__`, `constructor`, `prototype` | PASS |
| Dependencies | `npm audit fix` resolved 13/16 backend prod advisories and `glob`/`minimatch` on frontend; remaining 3 backend (`mongoose@9`/`nodemailer@10`) and 7 frontend (`next@16`/`zod@4`/`xlsx`) require breaking upgrades | Documented |

## 6. Test Evidence & Screenshots
- `bizwapp-BackEnd` (`npm test`): **69 passed, 0 failed, 0 skipped** across **25 suites**.
- `Bizwapp` (`npm run typecheck && npm run lint && npm test && npm run build`): **0 TS errors, 0 ESLint errors/warnings, 50/50 tests passing, 33 static pages built**.
- **Mocked Google OIDC + PKCE Chromium Acceptance (`b08a-oidc-acceptance.js`)**: **Passed** (**0 console errors, 0 HTTP 5xx**), verifying `/login` provider discovery, `idp_hint=google` PKCE flow, `HttpOnly` cookie isolation, `/dashboard` profile hydration, and `/api/oidc/logout` refresh revocation.
- Screenshots:
  - `docs/screenshots/b08a/login-oidc-providers.png`
  - `docs/screenshots/b08a/dashboard-google-oidc.png`
