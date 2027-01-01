// Pure app-session policy; never treat provider display claims as app authorization.
export const LOGOUT_PENDING = "bw_logout_pending";
export const SESSION_CHANGED = "bw_session_changed";
export const AUTH_MODE = "bw_auth_mode";
export type Mode = "oidc" | "legacy";
export interface AppIdentity {
  id: string; email: string; firstName?: string; lastName?: string;
  phone?: string; avatar?: string; authProvider?: string; authServiceSubLinked?: boolean;
}
type Reply = { status: number; body?: unknown };
type Outcome =
  | { kind: "ready"; user: AppIdentity; mode: Mode; bearer: boolean }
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
  for (const key of ["firstName", "lastName", "phone", "avatar", "authProvider"] as const) {
    if (typeof v[key] === "string") user[key] = v[key] as string;
  }
  if (typeof v.authServiceSubLinked === "boolean") user.authServiceSubLinked = v.authServiceSubLinked;
  return user;
}
function profileOutcome(reply: Reply, mode: Mode, bearer: boolean): Outcome {
  if (reply.status === 200) {
    const user = canonicalUser(record(reply.body).user);
    return user ? { kind: "ready", user, mode, bearer } : { kind: "unavailable" };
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
      const profile = await deps.readProfile();
      return deps.current() ? profileOutcome(profile, "oidc", false) : { kind: "unavailable" };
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
