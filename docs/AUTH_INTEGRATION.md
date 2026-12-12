# BizWapp Authentication & Social Provider Integration Guide

## 1. Centralized BFF Architecture (`auth-service` commit `5a0ccf0`)
BizWapp integrates with Solutioneers Centralized Identity Service (`https://auth.solutioneers.in`) using a **server-side Backend-for-Frontend (BFF)** OIDC Authorization Code + PKCE (`S256`) flow:

- **Provider Discovery (`GET /api/oidc/providers`)**: Queries `GET ${AUTH_ISSUER}/v1/auth/social/providers` and gates providers with server env flags (`AUTH_FACEBOOK_ENABLED`, `AUTH_GOOGLE_ENABLED`, `AUTH_APPLE_ENABLED`).
  - As of `auth-service` commit `5a0ccf0`, `https://auth.solutioneers.in/v1/auth/social/providers` returns `{"providers":["facebook"]}`.
  - **Facebook** uses centralized OIDC (`/api/oidc/login?idp=facebook` -> `idp_hint=facebook`).
  - **Google** preserves the existing `bizwapp-BackEnd` `/api/auth/auth/google` route when `auth-service` does not advertise `google`.
  - **Apple** remains disabled (`AUTH_APPLE_ENABLED=false`) until Apple credentials (`APPLE_CLIENT_ID`, `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY`) are configured in `auth-service`.
- **Login Initiation (`GET /api/oidc/login?idp=...&returnTo=...`)**: Generates PKCE `code_verifier`/`code_challenge` (`S256`), `state`, and `nonce`, stores them in an HMAC-signed `HttpOnly` cookie (`bw_oidc_tx`), and redirects to `${AUTH_ISSUER}/oauth/auth` with `idp_hint`.
- **Callback (`GET /api/oidc/callback`)**: Validates `state`, `nonce`, and PKCE, exchanges the authorization code at `${AUTH_ISSUER}/oauth/token`, verifies both `access_token` (`at+jwt`) and `id_token` via JWKS (`${AUTH_ISSUER}/.well-known/jwks.json`), and sets `HttpOnly`, `Secure`, `SameSite=Lax` cookies (`sol_access_token`, `sol_id_token`, `sol_refresh_token`).
- **Session & Refresh (`GET /api/oidc/session`)**: Verifies `sol_access_token` via JWKS or transparently refreshes using `sol_refresh_token` (`grant_type=refresh_token`).
- **Logout (`POST /api/oidc/logout`)**: Revokes `sol_refresh_token` at `${AUTH_ISSUER}/oauth/token/revocation`, clears all `sol_*` HttpOnly cookies, and returns the OIDC `end_session` URL.

## 2. Backend JWT Validation & User Mapping (`bizwapp-BackEnd`)
- `middleware/authMiddleware.js` accepts either `sol_access_token` (HttpOnly cookie) or `Authorization: Bearer <token>` (RS256 JWT verified via `jose` against `${AUTH_ISSUER}/.well-known/jwks.json`, `issuer`, and `audience`), while preserving legacy `JWT_SECRET` HS256 tokens for email/password and legacy Google sessions.
- `models/User.js` stores `authServiceSub` (unique, sparse) and `authProvider: "oidc"`.
- **Account Linking & Duplicate Prevention**: Users are matched strictly by `authServiceSub`. If an incoming OIDC identity's email matches an existing local/Google/Facebook account that has no `authServiceSub`, `authMiddleware` rejects automatic linking with `403 social_link_required`.

## 3. Required `auth-service` Registration Note
Before testing production OIDC login on `https://www.bizwapp.com`, ensure the `bizwapp-web` OAuthClient in `auth-service` includes the BFF callback URI in `redirectUris` (and post-logout URI in `postLogoutRedirectUris`):
- `https://www.bizwapp.com/api/oidc/callback`
- `http://localhost:3000/api/oidc/callback` (local dev)
- Post-logout redirect URI: `https://www.bizwapp.com/login`

Currently observed on `https://auth.solutioneers.in`: `http://localhost:3005/api/auth/callback` is registered on `bizwapp-web`, whereas `https://www.bizwapp.com/api/oidc/callback` returned `400` and must be added via `PATCH /v1/admin/oauth-clients/:id`.

## 4. Vercel Environment Variables (BizWapp Frontend)
Set the following environment variables in Vercel (Production & Preview as appropriate):

| Variable | Value / Description |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | `https://www.bizwapp.com` |
| `NEXT_PUBLIC_API_URL` | `https://api.bizwapp.com` |
| `NEXT_PUBLIC_SOCKET_URL` | `https://api.bizwapp.com` |
| `AUTH_ISSUER` | `https://auth.solutioneers.in` |
| `AUTH_CLIENT_ID` | `bizwapp-web` |
| `AUTH_AUDIENCE` | `https://api.bizwapp.com` |
| `AUTH_REDIRECT_URI` | `https://www.bizwapp.com/api/oidc/callback` |
| `AUTH_POST_LOGOUT_REDIRECT_URI` | `https://www.bizwapp.com/login` |
| `AUTH_SESSION_SECRET` | Random 32+ byte secret (used to sign `bw_oidc_tx`) |
| `AUTH_COOKIE_DOMAIN` | `.bizwapp.com` (if API & web share `.bizwapp.com`; omit for host-only) |
| `AUTH_FACEBOOK_ENABLED` | `true` |
| `AUTH_GOOGLE_ENABLED` | `true` |
| `AUTH_APPLE_ENABLED` | `false` |

## 5. Backend Environment Variables (`bizwapp-BackEnd` on Render)
- `AUTH_ISSUER=https://auth.solutioneers.in`
- `AUTH_AUDIENCE=https://api.bizwapp.com`

## 6. Demo Inquiry Endpoint (`bizwapp-BackEnd`)
- `POST /api/auth/demo-request` persists inquiries in MongoDB (`DemoInquiry`), rate-limits per IP, blocks duplicate emails for 15 minutes, and optionally notifies `SALES_WEBHOOK_URL`.
