# BizWapp Authentication & Social Provider Integration Guide

## 1. Current Architecture
BizWapp supports two configuration-driven authentication modes:
1. **Centralized Solutioneers Identity Service (`https://auth.solutioneers.in`)** via OIDC Authorization Code + PKCE (`S256`) when `NEXT_PUBLIC_AUTH_ISSUER` and `NEXT_PUBLIC_AUTH_CLIENT_ID` are set.
2. **BizWapp Backend (`bizwapp-BackEnd`)** email/password (`/api/auth/logIn`, `/api/auth/signup`) and `/api/auth/auth/google` (plus `/api/auth/auth/facebook` if enabled).

Provider buttons are strictly configuration-driven via:
- `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED` (default `true`)
- `NEXT_PUBLIC_APPLE_AUTH_ENABLED` (default `false`)
- `NEXT_PUBLIC_FACEBOOK_AUTH_ENABLED` (default `false`)

## 2. Missing Apple & Facebook Configuration in `auth-service`
Inspection of `auth-service/src/modules/social/social.routes.ts` shows `type SocialProvider = 'google' | 'github'` only. Before enabling `NEXT_PUBLIC_APPLE_AUTH_ENABLED=true` or `NEXT_PUBLIC_FACEBOOK_AUTH_ENABLED=true` against `https://auth.solutioneers.in`, the following changes are required in `auth-service`:

### Apple Sign In (`apple`)
- **Env Vars in `auth-service`:** `APPLE_CLIENT_ID` (Services ID), `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` (ES256 `.p8` key).
- **Callback URI:** `https://auth.solutioneers.in/v1/auth/social/apple/callback` (Apple requires `response_mode=form_post` and `POST` callback handling, plus `id_token` verification against `https://appleid.apple.com/auth/keys`).
- **Private-Relay & Missing Profile:** Handle `@privaterelay.appleid.com` emails and optional `user` JSON (only sent on first authorization). Match strictly by `(provider: 'apple', providerUserId: sub)` and never auto-link by email alone.

### Facebook Login (`facebook`)
- **Env Vars in `auth-service`:** `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`.
- **Callback URI:** `https://auth.solutioneers.in/v1/auth/social/facebook/callback`.
- **Profile Endpoint:** Exchange `code` at `https://graph.facebook.com/v19.0/oauth/access_token` and fetch `id,name,email` from `https://graph.facebook.com/me`. Require verified email or fallback safely; match strictly by `(provider: 'facebook', providerUserId: id)`.

### BizWapp OAuth Client Registration in `auth-service`
- Register `https://www.bizwapp.com/auth/callback` (and `http://localhost:3000/auth/callback` for dev) in `redirectUris` on the `bizwapp-web` OAuthClient via `PATCH /v1/admin/oauth-clients/:id`.

## 3. Backend Demo Inquiry Endpoint (`bizwapp-BackEnd`)
- `POST /api/auth/demo-request` persists inquiries in MongoDB (`DemoInquiry`), rate-limits per IP, blocks duplicate emails for 15 minutes, and optionally notifies `SALES_WEBHOOK_URL`.
