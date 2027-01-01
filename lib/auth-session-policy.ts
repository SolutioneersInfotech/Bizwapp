// Pure app-session policy; never treat provider display claims as app authorization.
export const LOGOUT_PENDING = "bw_logout_pending";
export const SESSION_CHANGED = "bw_session_changed";
export const AUTH_IDENTITY_KEY = "bw_verified_identity";
export const GRAPH_OWNER_KEY = "bw_whatsapp_auth_owner";
export const LEGACY_INTENT_KEY = "bw_legacy_auth_intent";
export const LEGACY_INTENT_DONE_KEY = "bw_legacy_auth_intent_done";
export const AUTH_MODE = "bw_auth_mode";
export type Mode = "oidc" | "legacy";
export type ExplicitLegacyProof = { expectedUserId: string; bearer?: string; intent?: string };

// Per-tab proof: storage values and mode alone are not authorization. A token
// changed by another tab is never forwarded before this tab re-verifies it.
let confirmedLegacyBearer: string | null = null;
let appRequestScope = 0;
let verifiedAuthority: { revision: string; identity: string; browserGeneration: string | null } | null = null;
let notifiedStaleMarker: string | null = null;
let hadVerifiedAuthority = false;
export function invalidateAppRequestScope() { verifiedAuthority = null; return ++appRequestScope; }
export function currentAppRequestScope() { return appRequestScope; }
export function readPublicGeneration(): string | null {
  if (typeof document === "undefined") return null;
  const values = document.cookie.split(";").map(value => value.trim());
  const marker = (name: string) => values.find(value => value.startsWith(name+"="))?.slice(name.length+1) ?? null;
  // Both current login generation and the generation of the last credential
  // write must match the tab admission. Late responses can only change the second.
  return JSON.stringify([marker("bw_oidc_public_generation"),marker("bw_oidc_public_credential_generation"),marker("bw_legacy_public_generation")]);
}
export function confirmAppRequestAuthority(revision: string, identity: string, browserGeneration = readPublicGeneration()) {
  verifiedAuthority = { revision, identity, browserGeneration };
  notifiedStaleMarker = null;
  hadVerifiedAuthority = true;
}
export function pendingLegacyIntent(storage: Pick<Storage, "getItem"> | null = typeof window === "undefined" ? null : window.localStorage): string | null {
  const started=storage?.getItem(LEGACY_INTENT_KEY) ?? null;
  return started && storage?.getItem(LEGACY_INTENT_DONE_KEY)!==started ? started : null;
}
export function currentAppAuthority(
  storage: Pick<Storage, "getItem"> | null = typeof window === "undefined" ? null : window.localStorage,
  browserGeneration: string | null = readPublicGeneration(),
): boolean {
  return Boolean(storage && storage.getItem(LOGOUT_PENDING) !== "1" && !pendingLegacyIntent(storage) && verifiedAuthority &&
    storage.getItem(SESSION_CHANGED) === verifiedAuthority.revision &&
    storage.getItem(AUTH_IDENTITY_KEY) === verifiedAuthority.identity && browserGeneration === verifiedAuthority.browserGeneration);
}
export function mustBlockStaleAppRequest(storage: Pick<Storage, "getItem"> | null = typeof window === "undefined" ? null : window.localStorage, browserGeneration: string | null = readPublicGeneration()) {
  if (!storage) return false;
  return storage.getItem(LOGOUT_PENDING) === "1" || Boolean(pendingLegacyIntent(storage)) || (hadVerifiedAuthority && !currentAppAuthority(storage, browserGeneration));
}

export function requestAppAuthorityRecheck() {
  if (typeof window === "undefined" || localStorage.getItem(LOGOUT_PENDING) === "1") return;
  const marker = JSON.stringify([localStorage.getItem(AUTH_IDENTITY_KEY), localStorage.getItem(SESSION_CHANGED), pendingLegacyIntent(localStorage), readPublicGeneration()]);
  if (marker === notifiedStaleMarker) return;
  notifiedStaleMarker = marker;
  window.dispatchEvent(new Event("bw:app-authority-changed"));
}

/** Browser-global marker contains only a one-way fingerprint, not token or subject. */
export async function identityFingerprint(mode: Mode, canonicalId: string, subject?: string): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify([mode, canonicalId, subject ?? null]));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

export function canAdoptVerifiedIdentity(mode: Mode, fingerprint: string, priorFingerprint: string | null, explicitLegacy: boolean): boolean {
  // Legacy cookie-only restore is not a new account selection. Another tab has
  // to publish an independently verified identity, or the user must explicitly
  // sign in again. OIDC already proves the exact signed subject/generation.
  return mode === "oidc" || explicitLegacy || !priorFingerprint || priorFingerprint === fingerprint;
}

export function graphConfigBelongsToIdentity(owner: string | null, verifiedIdentity: string | null): boolean {
  return Boolean(owner && verifiedIdentity && owner === verifiedIdentity);
}

export function isExplicitSessionBootstrap(path: string, hasAuthorization = false): boolean {
  let pathname: string;
  try { pathname = new URL(path, "https://bizwapp.invalid").pathname; } catch { return false; }
  if (pathname.startsWith("/api/auth/public/")) return true;
  return /^\/api\/auth\/(login|signup|logout|forgot-password|reset-password|csrf-token|link-oidc|demo-request)$/i.test(pathname) ||
    (hasAuthorization && pathname === "/api/auth/me");
}
export function confirmLegacyBearer(bearer: string | null) {
  confirmedLegacyBearer = bearer || null;
}
export function getConfirmedLegacyBearer(
  storage: Pick<Storage, "getItem"> | null = typeof window === "undefined" ? null : window.localStorage,
): string | null {
  if (!storage || storage.getItem(LOGOUT_PENDING) === "1" || storage.getItem(AUTH_MODE) !== "legacy") return null;
  const stored = storage.getItem("token");
  return stored && stored === confirmedLegacyBearer ? stored : null;
}
export interface AppIdentity {
  id: string; email: string; firstName?: string; lastName?: string;
  phone?: string; avatar?: string; authProvider?: string; authServiceSubLinked?: boolean;
  profileBio?: string; language?: string; timeFormat?: "12h" | "24h"; timezone?: string;
}
type Reply = { status: number; body?: unknown };
type Outcome =
  | { kind: "ready"; user: AppIdentity; mode: Mode; bearer: boolean; subject?: string }
  | { kind: "anonymous" }
  | { kind: "blocked"; code: string }
  | { kind: "unavailable" };

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : {};
}
export function canonicalUser(value: unknown): AppIdentity | null {
  const v = record(value);
  if (typeof v.id !== "string" || !v.id || typeof v.email !== "string" || !v.email) return null;
  const user: AppIdentity = { id: v.id, email: v.email };
  for (const key of ["firstName", "lastName", "phone", "avatar", "authProvider", "profileBio", "language", "timezone"] as const) {
    if (typeof v[key] === "string") user[key] = v[key] as string;
  }
  if (v.timeFormat === "12h" || v.timeFormat === "24h") user.timeFormat = v.timeFormat;
  if (typeof v.authServiceSubLinked === "boolean") user.authServiceSubLinked = v.authServiceSubLinked;
  return user;
}
// An authenticated profile PATCH may change display fields, not identity or
// authority. Keep the verified current account and its linked-provider proof.
export function mergeVerifiedProfile(current: AppIdentity, returned: unknown): AppIdentity | null {
  const profile = canonicalUser(returned);
  if (!profile || profile.id !== current.id || profile.email !== current.email) return null;
  const next = { ...current };
  for (const key of ["firstName", "lastName", "phone", "avatar", "profileBio", "language", "timezone"] as const) {
    if (profile[key] !== undefined) next[key] = profile[key];
  }
  if (profile.timeFormat !== undefined) next.timeFormat = profile.timeFormat;
  return next;
}

function profileOutcome(reply: Reply, mode: Mode, bearer: boolean, expectedSubject?: string): Outcome {
  if (reply.status === 200) {
    const body = record(reply.body);
    const authority = record(body.sessionAuthority);
    // A canonical user alone is insufficient: a different cookie might have
    // authenticated the API request. Require exact producer authority evidence.
    if (authority.type !== mode || (mode === "oidc" && (!expectedSubject || authority.subject !== expectedSubject))) {
      return { kind: "blocked", code: "session_authority_mismatch" };
    }
    const user = canonicalUser(body.user);
    return user ? { kind: "ready", user, mode, bearer, ...(mode === "oidc" ? { subject: expectedSubject } : {}) } : { kind: "unavailable" };
  }
  const code = record(reply.body).code;
  if (code === "social_link_required" || code === "email_not_verified") return { kind: "blocked", code };
  if (reply.status === 401 && mode === "legacy") return { kind: "anonymous" };
  if (reply.status === 401 || reply.status === 403 || reply.status === 404) return { kind: "blocked", code: "workspace_access_denied" };
  return { kind: "unavailable" };
}
export async function resolveAppIdentity(deps: {
  readOidc: () => Promise<Reply>;
  readProfile: (legacyBearer?: string) => Promise<Reply>;
  lastMode: Mode | null;
  legacyBearer: string | null;
  explicitLegacy?: ExplicitLegacyProof;
  current: () => boolean;
  onOidc: () => void;
}): Promise<Outcome> {
  try {
    const oidc = await deps.readOidc();
    if (!deps.current()) return { kind: "unavailable" };
    if (oidc.status !== 200 || typeof record(oidc.body).authenticated !== "boolean") return { kind: "unavailable" };
    if (record(oidc.body).authenticated === true) {
      // Explicit cookie authority: never send a persisted legacy bearer with /me.
      deps.onOidc();
      const subject = record(record(oidc.body).user).id;
      if (typeof subject !== "string" || !subject) return { kind: "blocked", code: "session_authority_mismatch" };
      const profile = await deps.readProfile();
      return deps.current() ? profileOutcome(profile, "oidc", false, subject) : { kind: "unavailable" };
    }
    // Fresh password or legacy OAuth login is an explicit action. Validate
    // its proof in memory, matching the exact account returned by sign-in,
    // only after the cookie issuer was checked. Do not fall back to an old account.
    if (deps.explicitLegacy) {
      const { expectedUserId, bearer } = deps.explicitLegacy;
      const reply = await deps.readProfile(bearer);
      if (!deps.current()) return { kind: "unavailable" };
      const result = profileOutcome(reply, "legacy", Boolean(bearer));
      if (result.kind === "ready" && result.user.id !== expectedUserId) return { kind: "blocked", code: "workspace_access_denied" };
      return result;
    }
    // An expired OIDC session cannot silently resurrect an older legacy identity.
    if (deps.lastMode === "oidc") return { kind: "anonymous" };
    const cookie = await deps.readProfile();
    if (!deps.current()) return { kind: "unavailable" };
    if (cookie.status !== 401 || !deps.legacyBearer) return profileOutcome(cookie, "legacy", false);
    const profile = await deps.readProfile(deps.legacyBearer);
    return deps.current() ? profileOutcome(profile, "legacy", true) : { kind: "unavailable" };
  } catch {
    return { kind: "unavailable" };
  }
}

export function safeAppReturnTo(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(value)) return "/dashboard";
  try {
    const base = "https://bizwapp.invalid";
    const target = new URL(value, base);
    if (target.origin !== base || target.pathname.startsWith("//") || /^\/%(?:2f|5c)/i.test(target.pathname) || target.pathname === "/api" || target.pathname.startsWith("/api/")) return "/dashboard";
    return target.pathname + target.search + target.hash;
  } catch { return "/dashboard"; }
}

export function safeIssuerLogout(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.origin === "https://auth.solutioneers.in" && url.pathname === "/oauth/session/end" &&
      !url.username && !url.password && !url.hash ? url.href : null;
  } catch { return null; }
}

// In-flight reads can never reinstall state after logout/new sign-in.
export class AuthEpoch {
  private value = 0;
  begin() { return ++this.value; }
  current(value: number) { return this.value === value; }
}

export function confirmedBrowserSignOut(oidc: Reply, profile: Reply): boolean {
  return oidc.status === 200 && record(oidc.body).authenticated === false && profile.status === 401;
}
