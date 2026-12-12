import { NextRequest, NextResponse } from "next/server";
import {
  ACCESS_COOKIE,
  ID_COOKIE,
  REFRESH_COOKIE,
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
  for (const name of [ACCESS_COOKIE, REFRESH_COOKIE, ID_COOKIE]) {
    res.cookies.set(name, "", { ...sessionCookieOptions(0), maxAge: 0 });
  }
  return res;
}
