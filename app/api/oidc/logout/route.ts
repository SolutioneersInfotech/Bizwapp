import { NextRequest, NextResponse } from "next/server";
import {
  ACCESS_COOKIE,
  ID_COOKIE,
  REFRESH_COOKIE,
  TX_COOKIE,
  LOGOUT_FENCE_COOKIE,
  LOGOUT_FENCE_MAX_AGE,
  SESSION_BINDING_COOKIE,
  issueLogoutFence,
  PUBLIC_GENERATION_COOKIE,
  PUBLIC_CREDENTIAL_COOKIE,
  LOGIN_GENERATION_COOKIE,
  randomToken,
  oidcConfig,
  revokeRefreshToken,
  sessionCookieOptions,
} from "@/lib/server/oidc";

export const dynamic = "force-dynamic";

/**
 * Secure logout: revokes the refresh token at the Auth Service, clears HttpOnly cookies and
 * returns the RP-initiated logout URL so the central SSO session is ended too.
 * CSRF: POST only, and the Origin header must match this site.
 */
export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (origin && origin !== req.nextUrl.origin) {
    return NextResponse.json({ error: "invalid_origin" }, { status: 403 });
  }

  const c = oidcConfig();
  const refresh = req.cookies.get(REFRESH_COOKIE)?.value;
  const idToken = req.cookies.get(ID_COOKIE)?.value;

  if (refresh) await revokeRefreshToken(refresh);

  let logoutUrl: string | null = null;
  if (c.issuer && (idToken || refresh)) {
    const u = new URL(`${c.issuer}/oauth/session/end`);
    if (idToken) u.searchParams.set("id_token_hint", idToken);
    if (c.postLogoutRedirectUri) u.searchParams.set("post_logout_redirect_uri", c.postLogoutRedirectUri);
    logoutUrl = u.toString();
  }

  const res = NextResponse.json({ ok: true, logoutUrl }, { headers: { "Cache-Control": "no-store" } });
  // This fence outlives the refresh cookie and is independent of credentials.
  // A late refresh/callback response may set old credential cookies, but cannot
  // write this generation; subsequent session reads reject their binding.
  res.cookies.set(LOGOUT_FENCE_COOKIE, issueLogoutFence(), sessionCookieOptions(LOGOUT_FENCE_MAX_AGE));
  res.cookies.set(PUBLIC_GENERATION_COOKIE, randomToken(16), { ...sessionCookieOptions(LOGOUT_FENCE_MAX_AGE), httpOnly: false });
  res.cookies.set(PUBLIC_CREDENTIAL_COOKIE, "", { ...sessionCookieOptions(0), httpOnly: false });
  res.cookies.set(TX_COOKIE, "", { ...sessionCookieOptions(0), path: "/api/oidc" });
  for (const name of [ACCESS_COOKIE, REFRESH_COOKIE, ID_COOKIE, SESSION_BINDING_COOKIE, LOGIN_GENERATION_COOKIE]) {
    res.cookies.set(name, "", { ...sessionCookieOptions(0), maxAge: 0 });
  }
  return res;
}
