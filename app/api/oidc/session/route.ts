import { NextRequest, NextResponse } from "next/server";
import {
  ACCESS_COOKIE,
  ID_COOKIE,
  REFRESH_COOKIE,
  claimsToUser,
  isOidcConfigured,
  refreshTokens,
  sessionCookieOptions,
  verifyAccessToken,
  verifyIdTokenSignature,
} from "@/lib/server/oidc";

export const dynamic = "force-dynamic";

const ANON = { authenticated: false, user: null };

function clearAll(res: NextResponse) {
  for (const name of [ACCESS_COOKIE, REFRESH_COOKIE, ID_COOKIE]) {
    res.cookies.set(name, "", { ...sessionCookieOptions(0), maxAge: 0 });
  }
  return res;
}

/**
 * Returns the verified OIDC session (signature, issuer, audience, expiry checked
 * server-side). Transparently refreshes using the HttpOnly refresh cookie.
 */
export async function GET(req: NextRequest) {
  if (!isOidcConfigured()) return NextResponse.json(ANON, { headers: { "Cache-Control": "no-store" } });

  const access = req.cookies.get(ACCESS_COOKIE)?.value;
  const refresh = req.cookies.get(REFRESH_COOKIE)?.value;
  const idToken = req.cookies.get(ID_COOKIE)?.value;

  const hydrateUser = async (accessClaims: Record<string, unknown>, idTok?: string) => {
    let merged = accessClaims;
    if (idTok) {
      try {
        const idClaims = await verifyIdTokenSignature(idTok);
        if (String(idClaims.sub) === String(accessClaims.sub)) {
          merged = { ...idClaims, ...accessClaims, sub: accessClaims.sub };
        }
      } catch {
        // Ignore expired/invalid id_token; accessClaims still authenticates session
      }
    }
    return claimsToUser(merged);
  };

  if (access) {
    try {
      const claims = await verifyAccessToken(access);
      return NextResponse.json(
        { authenticated: true, user: await hydrateUser(claims, idToken) },
        { headers: { "Cache-Control": "no-store" } },
      );
    } catch {
      // fall through to refresh
    }
  }

  if (!refresh) {
    const res = NextResponse.json(ANON, { headers: { "Cache-Control": "no-store" } });
    return access ? clearAll(res) : res;
  }

  try {
    const tokens = await refreshTokens(refresh);
    const claims = await verifyAccessToken(tokens.access_token);
    const res = NextResponse.json(
      { authenticated: true, user: await hydrateUser(claims, tokens.id_token || idToken) },
      { headers: { "Cache-Control": "no-store" } },
    );
    res.cookies.set(ACCESS_COOKIE, tokens.access_token, sessionCookieOptions(tokens.expires_in));
    if (tokens.refresh_token) {
      res.cookies.set(REFRESH_COOKIE, tokens.refresh_token, sessionCookieOptions(30 * 86400));
    }
    if (tokens.id_token) {
      res.cookies.set(ID_COOKIE, tokens.id_token, sessionCookieOptions(30 * 86400));
    }
    return res;
  } catch {
    return clearAll(NextResponse.json(ANON, { headers: { "Cache-Control": "no-store" } }));
  }
}
