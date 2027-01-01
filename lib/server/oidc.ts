import { createHmac, randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";

/**
 * Server-only helpers for the BizWapp BFF that talks to the centralized
 * Solutioneers Auth Service (OIDC Authorization Code + PKCE).
 * Nothing here is ever bundled into client code.
 */

export const ACCESS_COOKIE = "sol_access_token";
export const REFRESH_COOKIE = "sol_refresh_token";
export const ID_COOKIE = "sol_id_token";
export const TX_COOKIE = "bw_oidc_tx";
export const LOGOUT_FENCE_COOKIE = "bw_oidc_logout_fence";
export const SESSION_BINDING_COOKIE = "bw_oidc_session_binding";
export const LOGIN_GENERATION_COOKIE = "bw_oidc_login_generation";
// Random, non-secret browser notification only. Never an authentication input.
export const PUBLIC_GENERATION_COOKIE = "bw_oidc_public_generation";
export const PUBLIC_CREDENTIAL_COOKIE = "bw_oidc_public_credential_generation";
export const UNMARKED_CREDENTIAL_GENERATION = "existing-oidc";
export const LOGOUT_FENCE_MAX_AGE = 31 * 86400;
export const SESSION_BINDING_MAX_AGE = 30 * 86400;

export type IdpHint = "google" | "facebook" | "apple" | "github";

export function oidcConfig() {
  const issuer = (process.env.AUTH_ISSUER || "").replace(/\/+$/, "");
  return {
    issuer,
    clientId: process.env.AUTH_CLIENT_ID || "",
    clientSecret: process.env.AUTH_CLIENT_SECRET || "",
    audience: process.env.AUTH_AUDIENCE || "https://api.bizwapp.com",
    redirectUri: process.env.AUTH_REDIRECT_URI || "",
    postLogoutRedirectUri: process.env.AUTH_POST_LOGOUT_REDIRECT_URI || "",
    cookieDomain: process.env.AUTH_COOKIE_DOMAIN || undefined,
    appleEnabled: process.env.AUTH_APPLE_ENABLED === "true",
    facebookEnabled: process.env.AUTH_FACEBOOK_ENABLED !== "false",
    googleEnabled: process.env.AUTH_GOOGLE_ENABLED !== "false",
    secret: process.env.AUTH_SESSION_SECRET || "",
    isProduction: process.env.NODE_ENV === "production",
  };
}

/** A failed provider discovery is not proof that centralized Google is absent. */
export function allowConfiguredLegacyGoogle(legacyEnabled: boolean, oidcConfigured: boolean, discoverySucceeded: boolean, centralizedGoogle: boolean): boolean {
  return legacyEnabled && (!oidcConfigured || (discoverySucceeded && !centralizedGoogle));
}

export function isOidcConfigured(): boolean {
  const c = oidcConfig();
  return Boolean(c.issuer && c.clientId && c.redirectUri && c.secret.length >= 32);
}

export function b64url(buf: Buffer): string {
  return buf.toString("base64url");
}

export function randomToken(bytes = 32): string {
  return b64url(randomBytes(bytes));
}

export function pkceChallenge(verifier: string): string {
  return b64url(createHash("sha256").update(verifier).digest());
}

/** HMAC-signed, tamper-evident transaction cookie (PKCE verifier, state, nonce). */
export function signPayload(payload: object): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const mac = createHmac("sha256", oidcConfig().secret).update(body).digest("base64url");
  return `${body}.${mac}`;
}

export function verifyPayload<T>(value: string | undefined): T | null {
  if (!value) return null;
  const parts = value.split(".");
  if (parts.length !== 2) return null;
  const [body, mac] = parts;
  if (!body || !mac) return null;
  const expected = createHmac("sha256", oidcConfig().secret).update(body).digest();
  let given: Buffer;
  try {
    given = Buffer.from(mac, "base64url");
  } catch {
    return null;
  }
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    return JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}

type LogoutFence = { kind: "absent" } | { kind: "invalid" } | { kind: "valid"; fingerprint: string };
type LoginGeneration = { kind: "absent" } | { kind: "invalid" } | { kind: "valid"; fingerprint: string };
export type OidcSessionBinding = { kind: "oidc-session-binding"; fence: string | null; generation: string | null; subject: string; exp: number };

export function issueLogoutFence(): string {
  return signPayload({ kind: "oidc-logout-fence", nonce: randomToken(32), exp: Date.now() + LOGOUT_FENCE_MAX_AGE * 1000 });
}

/** A response started before logout can write credentials, but it cannot rewrite
 * this independent logout generation. Only the logout endpoint issues fences. */
export function readLogoutFence(raw: string | undefined): LogoutFence {
  if (raw === undefined) return { kind: "absent" };
  const fence = verifyPayload<{ kind?: unknown; nonce?: unknown; exp?: unknown }>(raw);
  if (!fence || fence.kind !== "oidc-logout-fence" || typeof fence.nonce !== "string" ||
      !/^[A-Za-z0-9_-]{43}$/.test(fence.nonce) || typeof fence.exp !== "number" ||
      !Number.isSafeInteger(fence.exp) || fence.exp <= Date.now()) return { kind: "invalid" };
  return { kind: "valid", fingerprint: createHash("sha256").update(raw).digest("base64url") };
}

/** Written only by the explicit login-start endpoint, not a callback or
 * refresh response. A same-fence older response cannot replace this authority. */
export function issueLoginGeneration(fence: string | null): string {
  return signPayload({ kind: "oidc-login-generation", nonce: randomToken(32), fence, exp: Date.now() + LOGOUT_FENCE_MAX_AGE * 1000 });
}
export function readLoginGeneration(raw: string | undefined, fence: LogoutFence): LoginGeneration {
  if (fence.kind === "invalid") return {kind:"invalid"};
  if (raw === undefined) return {kind:"absent"};
  const gen = verifyPayload<{kind?:unknown;nonce?:unknown;fence?:unknown;exp?:unknown}>(raw);
  if (!gen || gen.kind !== "oidc-login-generation" || typeof gen.nonce !== "string" ||
      !/^[A-Za-z0-9_-]{43}$/.test(gen.nonce) ||
      (gen.fence !== null && (typeof gen.fence !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(gen.fence))) ||
      typeof gen.exp !== "number" || !Number.isSafeInteger(gen.exp) || gen.exp <= Date.now() ||
      (fence.kind === "valid" && gen.fence !== fence.fingerprint)) return {kind:"invalid"};
  return {kind:"valid",fingerprint:createHash("sha256").update(raw).digest("base64url")};
}
export function transactionMatchesGeneration(transactionGeneration: unknown, generation: LoginGeneration): boolean {
  if (generation.kind === "invalid") return false;
  if (generation.kind === "valid") return transactionGeneration === generation.fingerprint;
  return transactionGeneration === null || transactionGeneration === undefined;
}

export function transactionMatchesFence(transactionFence: unknown, fence: LogoutFence): boolean {
  if (fence.kind === "invalid") return false;
  if (fence.kind === "valid") return transactionFence === fence.fingerprint;
  // A signed transaction started just before this rollout is compatible only
  // when there has been no logout fence in the browser.
  return transactionFence === null || transactionFence === undefined;
}

export function issueSessionBinding(subject: string, fence: string | null, generation: string | null = null): string {
  return signPayload({ kind: "oidc-session-binding", subject, fence, generation, exp: Date.now() + SESSION_BINDING_MAX_AGE * 1000 });
}

export function readSessionBinding(raw: string | undefined, fence: LogoutFence, generation: LoginGeneration = {kind:"absent"}): { allowed: boolean; binding: OidcSessionBinding | null } {
  if (fence.kind === "invalid" || generation.kind === "invalid" || (fence.kind === "valid" && generation.kind !== "valid")) return { allowed: false, binding: null };
  if (raw === undefined) return { allowed: fence.kind === "absent" && generation.kind === "absent", binding: null };
  const binding = verifyPayload<OidcSessionBinding>(raw);
  if (!binding || binding.kind !== "oidc-session-binding" || typeof binding.subject !== "string" ||
      !binding.subject || (binding.fence !== null && (typeof binding.fence !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(binding.fence))) ||
      (binding.generation !== null && (typeof binding.generation !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(binding.generation))) ||
      !Number.isSafeInteger(binding.exp) || binding.exp <= Date.now()) {
    return { allowed: false, binding: null };
  }
  if (fence.kind === "valid" && binding.fence !== fence.fingerprint) return { allowed: false, binding: null };
  if (generation.kind === "valid" ? binding.generation !== generation.fingerprint : binding.generation !== null) return { allowed:false,binding:null };
  // A naturally expired fence has outlived all pre-logout refresh cookies;
  // an otherwise valid, newer session binding remains usable.
  return { allowed: true, binding };
}

export function sessionCookieOptions(maxAgeSeconds: number) {
  const c = oidcConfig();
  return {
    httpOnly: true,
    secure: c.isProduction,
    sameSite: "lax" as const,
    path: "/",
    maxAge: maxAgeSeconds,
    ...(c.cookieDomain ? { domain: c.cookieDomain } : {}),
  };
}

let cachedDiscovery: { issuer: string; jwksUri: string; expiresAt: number } | null = null;
let cachedJwks: { uri: string; set: ReturnType<typeof createRemoteJWKSet> } | null = null;

async function resolveJwksUri(issuer: string): Promise<string> {
  const now = Date.now();
  if (cachedDiscovery && cachedDiscovery.issuer === issuer && cachedDiscovery.expiresAt > now) {
    return cachedDiscovery.jwksUri;
  }

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 5000);
  try {
    const res = await fetch(`${issuer}/.well-known/openid-configuration`, {
      signal: ctrl.signal,
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`OIDC discovery HTTP ${res.status}`);
    }
    const doc = (await res.json()) as { issuer?: string; jwks_uri?: string };
    if (!doc.issuer || doc.issuer.replace(/\/+$/, "") !== issuer) {
      throw new Error("OIDC discovery issuer mismatch");
    }
    if (!doc.jwks_uri) {
      throw new Error("OIDC discovery missing jwks_uri");
    }
    const parsed = new URL(doc.jwks_uri);
    const isLocalHttp =
      parsed.protocol === "http:" &&
      (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost");
    if (parsed.protocol !== "https:" && !isLocalHttp) {
      throw new Error("OIDC jwks_uri must use HTTPS");
    }
    cachedDiscovery = {
      issuer,
      jwksUri: parsed.toString(),
      expiresAt: now + 10 * 60 * 1000,
    };
    return parsed.toString();
  } finally {
    clearTimeout(timer);
  }
}

async function getJwks() {
  const { issuer } = oidcConfig();
  const jwksUri = await resolveJwksUri(issuer);
  if (!cachedJwks || cachedJwks.uri !== jwksUri) {
    cachedJwks = {
      uri: jwksUri,
      set: createRemoteJWKSet(new URL(jwksUri), {
        cacheMaxAge: 10 * 60 * 1000,
        cooldownDuration: 30 * 1000,
      }),
    };
  }
  return cachedJwks.set;
}

class OidcCredentialRejected extends Error {}
class OidcTokenEndpointError extends Error {
  readonly status: number;
  readonly oauthError: string | null;
  constructor(status: number, oauthError: string | null) { super(`token endpoint ${status}`); this.status = status; this.oauthError = oauthError; }
}

/** Only explicit credential rejection may become anonymous. Operational issuer
 * or JWKS/token failures keep the app closed and retryable, not legacy fallback. */
export function definitiveCredentialFailure(error: unknown): boolean {
  if (error instanceof OidcCredentialRejected) return true;
  if (error instanceof OidcTokenEndpointError) return (error.status === 400 || error.status === 401) && ["invalid_grant", "invalid_token"].includes(error.oauthError || "");
  const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
  return ["ERR_JWT_EXPIRED", "ERR_JWT_INVALID", "ERR_JWS_INVALID", "ERR_JWS_SIGNATURE_VERIFICATION_FAILED", "ERR_JWT_CLAIM_VALIDATION_FAILED", "ERR_JOSE_ALG_NOT_ALLOWED"].includes(code);
}

export async function verifyAccessToken(token: string): Promise<JWTPayload> {
  const c = oidcConfig();
  const jwks = await getJwks();
  const { payload, protectedHeader } = await jwtVerify(token, jwks, {
    issuer: c.issuer,
    audience: c.audience,
    algorithms: ["RS256"],
    clockTolerance: 5,
  });
  if (protectedHeader.typ && protectedHeader.typ.toLowerCase() !== "at+jwt") {
    throw new OidcCredentialRejected("not an access token");
  }
  if (payload.token_use && payload.token_use !== "access") {
    throw new OidcCredentialRejected("unexpected token_use");
  }
  return payload;
}

export async function verifyIdToken(token: string, nonce: string): Promise<JWTPayload> {
  const payload = await verifyIdTokenSignature(token);
  if (typeof payload.nonce !== "string" || payload.nonce !== nonce) {
    throw new Error("nonce mismatch");
  }
  return payload;
}

export async function verifyIdTokenSignature(token: string): Promise<JWTPayload> {
  const c = oidcConfig();
  const jwks = await getJwks();
  const { payload } = await jwtVerify(token, jwks, {
    issuer: c.issuer,
    audience: c.clientId,
    algorithms: ["RS256"],
    clockTolerance: 5,
  });
  return payload;
}

export interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  id_token?: string;
  expires_in: number;
}

async function tokenRequest(body: URLSearchParams): Promise<TokenResponse> {
  const c = oidcConfig();
  body.set("client_id", c.clientId);
  if (c.clientSecret) body.set("client_secret", c.clientSecret);
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(`${c.issuer}/oauth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: ctrl.signal,
      cache: "no-store",
    });
    if (!res.ok) {
      let oauthError: string | null = null;
      try { const body = await res.json() as { error?: unknown }; if (typeof body.error === "string") oauthError = body.error; } catch { /* malformed response is unavailable */ }
      throw new OidcTokenEndpointError(res.status, oauthError);
    }
    return (await res.json()) as TokenResponse;
  } finally {
    clearTimeout(t);
  }
}

export function exchangeCode(code: string, codeVerifier: string) {
  const c = oidcConfig();
  return tokenRequest(
    new URLSearchParams({
      grant_type: "authorization_code",
      code,
      code_verifier: codeVerifier,
      redirect_uri: c.redirectUri,
      resource: c.audience,
    }),
  );
}

export function refreshTokens(refreshToken: string) {
  const c = oidcConfig();
  return tokenRequest(
    new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
      resource: c.audience,
    }),
  );
}

export async function revokeRefreshToken(refreshToken: string): Promise<void> {
  const c = oidcConfig();
  const body = new URLSearchParams({
    token: refreshToken,
    token_type_hint: "refresh_token",
    client_id: c.clientId,
  });
  if (c.clientSecret) body.set("client_secret", c.clientSecret);
  try {
    await fetch(`${c.issuer}/oauth/token/revocation`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    // best effort
  }
}

/** Only same-site relative paths are allowed as post-login targets (open-redirect protection). */
export function safeReturnTo(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return "/dashboard";
  }
  return value;
}

export function claimsToUser(payload: JWTPayload) {
  const email = typeof payload.email === "string" ? payload.email : "";
  const name = typeof payload.name === "string" ? payload.name : "";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return {
    id: String(payload.sub),
    email,
    firstName: (payload.given_name as string) || parts[0] || "",
    lastName: (payload.family_name as string) || parts.slice(1).join(" "),
    emailVerified: Boolean(payload.email_verified),
    orgId: (payload.org_id as string | undefined) ?? null,
    roles: (payload.roles as string[] | undefined) ?? [],
  };
}
