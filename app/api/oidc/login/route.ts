import { NextRequest, NextResponse } from "next/server";
import {
  TX_COOKIE,
  LOGOUT_FENCE_COOKIE,
  LOGIN_GENERATION_COOKIE,
  PUBLIC_GENERATION_COOKIE,
  LOGOUT_FENCE_MAX_AGE,
  issueLoginGeneration,
  readLoginGeneration,
  sessionCookieOptions,
  readLogoutFence,
  isOidcConfigured,
  oidcConfig,
  pkceChallenge,
  randomToken,
  safeReturnTo,
  signPayload,
} from "@/lib/server/oidc";

export const dynamic = "force-dynamic";

const ALLOWED_HINTS = new Set(["google", "facebook", "apple"]);

async function configuredProviders(issuer: string): Promise<string[]> {
  try {
    const res = await fetch(`${issuer}/v1/auth/social/providers`, {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return [];
    const json = (await res.json()) as { providers?: unknown };
    return Array.isArray(json.providers)
      ? json.providers.filter((p): p is string => typeof p === "string")
      : [];
  } catch {
    return [];
  }
}

// GET is inert even on top-level cross-site navigation with Lax cookies.
export function GET(req: NextRequest) {
  return NextResponse.redirect(new URL("/login",req.nextUrl.origin), {status:303,headers:{"Cache-Control":"no-store"}});
}

export async function POST(req: NextRequest) {
  // Origin is required; Fetch Metadata additionally rejects alternate origins
  // when present. Browser forms cannot set these headers cross-origin.
  const origin=req.headers.get("origin");
  const site=req.headers.get("sec-fetch-site");
  if(origin!==req.nextUrl.origin || (site!==null && site!=="same-origin")) {
    return NextResponse.json({error:"invalid_origin"},{status:403,headers:{"Cache-Control":"no-store"}});
  }
  const c = oidcConfig();
  const fail = (code: string) =>
    NextResponse.redirect(new URL(`/login?error=${code}`, req.nextUrl.origin), {status:303,headers:{"Cache-Control":"no-store"}});

  if (!isOidcConfigured()) return fail("provider_unavailable");
  const fence = readLogoutFence(req.cookies.get(LOGOUT_FENCE_COOKIE)?.value);
  if (fence.kind === "invalid") return fail("invalid_session_fence");

  const idp = req.nextUrl.searchParams.get("idp") || "";
  if (idp) {
    if (!ALLOWED_HINTS.has(idp)) return fail("provider_unavailable");
    if (idp === "apple" && !c.appleEnabled) return fail("provider_unavailable");
    if (idp === "facebook" && !c.facebookEnabled) return fail("provider_unavailable");
    if (idp === "google" && !c.googleEnabled) return fail("provider_unavailable");
    const configured = await configuredProviders(c.issuer);
    if (!configured.includes(idp)) return fail("provider_unavailable");
  }

  const generationCookie = issueLoginGeneration(fence.kind === "valid" ? fence.fingerprint : null);
  const generation = readLoginGeneration(generationCookie, fence);
  if (generation.kind !== "valid") return fail("provider_unavailable");
  const state = randomToken(24);
  const nonce = randomToken(24);
  const codeVerifier = randomToken(48);
  const returnTo = safeReturnTo(req.nextUrl.searchParams.get("returnTo"));

  const url = new URL(`${c.issuer}/oauth/auth`);
  url.searchParams.set("client_id", c.clientId);
  url.searchParams.set("redirect_uri", c.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid profile email offline_access");
  url.searchParams.set("state", state);
  url.searchParams.set("nonce", nonce);
  url.searchParams.set("code_challenge", pkceChallenge(codeVerifier));
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("resource", c.audience);
  if (idp) url.searchParams.set("idp_hint", idp);

  const res = NextResponse.redirect(url.toString(), {status:303,headers:{"Cache-Control":"no-store"}});
  res.cookies.set(LOGIN_GENERATION_COOKIE, generationCookie, sessionCookieOptions(LOGOUT_FENCE_MAX_AGE));
  // Non-secret notice only: a previous browser tab can stop before its next
  // request, even while this new callback is still pending.
  res.cookies.set(PUBLIC_GENERATION_COOKIE, generation.fingerprint, {...sessionCookieOptions(LOGOUT_FENCE_MAX_AGE),httpOnly:false});
  res.cookies.set(TX_COOKIE, signPayload({ state, nonce, codeVerifier, returnTo, fence: fence.kind === "valid" ? fence.fingerprint : null, generation:generation.fingerprint, exp: Date.now() + 10 * 60_000 }), {
    httpOnly: true,
    secure: c.isProduction,
    sameSite: "lax",
    path: "/api/oidc",
    maxAge: 600,
    ...(c.cookieDomain ? { domain: c.cookieDomain } : {}),
  });
  return res;
}
