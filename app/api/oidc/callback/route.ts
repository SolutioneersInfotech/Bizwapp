import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import {
  ACCESS_COOKIE,
  ID_COOKIE,
  REFRESH_COOKIE,
  TX_COOKIE,
  LOGOUT_FENCE_COOKIE,
  SESSION_BINDING_COOKIE,
  SESSION_BINDING_MAX_AGE,
  LOGIN_GENERATION_COOKIE,
  PUBLIC_CREDENTIAL_COOKIE,
  UNMARKED_CREDENTIAL_GENERATION,
  readLoginGeneration,
  transactionMatchesGeneration,
  readLogoutFence,
  transactionMatchesFence,
  issueSessionBinding,
  exchangeCode,
  isOidcConfigured,
  oidcConfig,
  safeReturnTo,
  sessionCookieOptions,
  verifyAccessToken,
  verifyIdToken,
  verifyPayload,
} from "@/lib/server/oidc";

export const dynamic = "force-dynamic";

interface Tx {
  state: string;
  nonce: string;
  codeVerifier: string;
  returnTo: string;
  exp: number;
  fence?: string | null;
  generation?: string | null;
}

function safeEq(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function GET(req: NextRequest) {
  const c = oidcConfig();
  const origin = req.nextUrl.origin;
  const fail = (code: string) => {
    const res = NextResponse.redirect(new URL(`/login?error=${code}`, origin));
    res.cookies.set(TX_COOKIE, "", {
      path: "/api/oidc",
      maxAge: 0,
      ...(c.cookieDomain ? { domain: c.cookieDomain } : {}),
    });
    return res;
  };

  if (!isOidcConfigured()) return fail("provider_unavailable");

  const params = req.nextUrl.searchParams;
  const providerError = params.get("error");
  if (providerError) {
    return fail(providerError === "access_denied" ? "access_denied" : providerError === "social_link_required" ? "social_link_required" : "provider_error");
  }

  const code = params.get("code");
  const state = params.get("state");
  const tx = verifyPayload<Tx>(req.cookies.get(TX_COOKIE)?.value);
  if (!code || !state || !tx || tx.exp < Date.now() || !safeEq(tx.state, state)) {
    return fail("invalid_state");
  }

  const fence = readLogoutFence(req.cookies.get(LOGOUT_FENCE_COOKIE)?.value);
  const generation = readLoginGeneration(req.cookies.get(LOGIN_GENERATION_COOKIE)?.value, fence);
  if (!transactionMatchesFence(tx.fence, fence) || !transactionMatchesGeneration(tx.generation, generation) || (fence.kind === "valid" && generation.kind !== "valid")) return fail("invalid_state");

  // RFC 9207: reject responses from a different issuer when the parameter is present.
  const iss = params.get("iss");
  if (iss && iss.replace(/\/+$/, "") !== c.issuer) return fail("invalid_state");

  try {
    const tokens = await exchangeCode(code, tx.codeVerifier);
    const accessClaims = await verifyAccessToken(tokens.access_token);
    if (!tokens.id_token) return fail("provider_error");
    const idClaims = await verifyIdToken(tokens.id_token, tx.nonce);
    if (typeof accessClaims.sub !== "string" || !accessClaims.sub || accessClaims.sub !== idClaims.sub) return fail("provider_error");

    const res = NextResponse.redirect(new URL(safeReturnTo(tx.returnTo), origin), 302);
    res.cookies.set(ACCESS_COOKIE, tokens.access_token, sessionCookieOptions(tokens.expires_in));
    res.cookies.set(ID_COOKIE, tokens.id_token, sessionCookieOptions(30 * 86400));
    if (tokens.refresh_token) {
      res.cookies.set(REFRESH_COOKIE, tokens.refresh_token, sessionCookieOptions(30 * 86400));
    } else {
      res.cookies.set(REFRESH_COOKIE, "", sessionCookieOptions(0));
    }
    // Bind the exact verified subject and login transaction to the fence that
    // existed when this login began. Never clear the independent fence here.
    res.cookies.set(SESSION_BINDING_COOKIE, issueSessionBinding(accessClaims.sub, tx.fence ?? null, tx.generation ?? null), sessionCookieOptions(SESSION_BINDING_MAX_AGE));
    // A late callback may write credentials but never the independent login
    // generation/current marker. Its old credential marker is detectable in JS.
    res.cookies.set(PUBLIC_CREDENTIAL_COOKIE, tx.generation ?? UNMARKED_CREDENTIAL_GENERATION, { ...sessionCookieOptions(SESSION_BINDING_MAX_AGE), httpOnly: false });
    res.cookies.set(TX_COOKIE, "", {
      path: "/api/oidc",
      maxAge: 0,
      ...(c.cookieDomain ? { domain: c.cookieDomain } : {}),
    });
    return res;
  } catch {
    return fail("provider_error");
  }
}
