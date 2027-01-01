import { NextRequest, NextResponse } from "next/server";
import {
  ACCESS_COOKIE,
  ID_COOKIE,
  REFRESH_COOKIE,
  LOGOUT_FENCE_COOKIE,
  LOGIN_GENERATION_COOKIE,
  PUBLIC_CREDENTIAL_COOKIE,
  UNMARKED_CREDENTIAL_GENERATION,
  readLoginGeneration,
  SESSION_BINDING_COOKIE,
  SESSION_BINDING_MAX_AGE,
  issueSessionBinding,
  readLogoutFence,
  readSessionBinding,
  definitiveCredentialFailure,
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
  for (const name of [ACCESS_COOKIE, REFRESH_COOKIE, ID_COOKIE, SESSION_BINDING_COOKIE]) {
    res.cookies.set(name, "", { ...sessionCookieOptions(0), maxAge: 0 });
  }
  res.cookies.set(PUBLIC_CREDENTIAL_COOKIE, "", {...sessionCookieOptions(0),httpOnly:false});
  return res;
}

/**
 * Returns the verified OIDC session (signature, issuer, audience, expiry checked
 * server-side). Transparently refreshes using the HttpOnly refresh cookie.
 */
export async function GET(req: NextRequest) {
  if (!isOidcConfigured()) {
    if (req.cookies.get(ACCESS_COOKIE)?.value || req.cookies.get(REFRESH_COOKIE)?.value) {
      return NextResponse.json({error:"session_unavailable"},{status:503,headers:{"Cache-Control":"no-store"}});
    }
    return NextResponse.json(ANON, { headers: { "Cache-Control": "no-store" } });
  }

  const fence = readLogoutFence(req.cookies.get(LOGOUT_FENCE_COOKIE)?.value);
  const generation = readLoginGeneration(req.cookies.get(LOGIN_GENERATION_COOKIE)?.value, fence);
  const admitted = readSessionBinding(req.cookies.get(SESSION_BINDING_COOKIE)?.value, fence, generation);
  const anonymous = () => clearAll(NextResponse.json(ANON, { headers: { "Cache-Control": "no-store" } }));
  const unavailable = () => NextResponse.json({error:"session_unavailable"}, {status:503,headers:{"Cache-Control":"no-store"}});
  if (fence.kind === "invalid") return clearAll(NextResponse.json({error:"invalid_session_fence"},{status:409,headers:{"Cache-Control":"no-store"}}));
  if (!admitted.allowed) return anonymous();
  const subjectMatches = (subject: unknown): subject is string => typeof subject === "string" && Boolean(subject) && (!admitted.binding || admitted.binding.subject === subject);
  const bind = (res: NextResponse, subject: string) => {
    // Preserve the admitted generation; never issue, clear, or update the logout fence.
    const fingerprint = admitted.binding?.fence ?? (fence.kind === "valid" ? fence.fingerprint : null);
    const loginGeneration = admitted.binding?.generation ?? (generation.kind === "valid" ? generation.fingerprint : null);
    res.cookies.set(SESSION_BINDING_COOKIE, issueSessionBinding(subject, fingerprint, loginGeneration), sessionCookieOptions(SESSION_BINDING_MAX_AGE));
    res.cookies.set(PUBLIC_CREDENTIAL_COOKIE, loginGeneration ?? UNMARKED_CREDENTIAL_GENERATION, {...sessionCookieOptions(SESSION_BINDING_MAX_AGE),httpOnly:false});
    return res;
  };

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

  let accessFailure: unknown = null;
  if (access) {
    try {
      const claims = await verifyAccessToken(access);
      if (!subjectMatches(claims.sub)) return anonymous();
      const response = NextResponse.json(
        { authenticated: true, user: await hydrateUser(claims, idToken) },
        { headers: { "Cache-Control": "no-store" } },
      );
      // Adopt an existing pre-rollout verified cookie only before any logout.
      return admitted.binding ? response : bind(response, claims.sub);
    } catch (error) {
      // A refresh may recover an expired access cookie; if the issuer is
      // operationally unavailable, do not silently switch account authority.
      accessFailure = error;
    }
  }

  if (!refresh) {
    if (accessFailure && !definitiveCredentialFailure(accessFailure)) return unavailable();
    const res = NextResponse.json(ANON, { headers: { "Cache-Control": "no-store" } });
    return access ? clearAll(res) : res;
  }

  try {
    const tokens = await refreshTokens(refresh);
    const claims = await verifyAccessToken(tokens.access_token);
    if (!subjectMatches(claims.sub)) return anonymous();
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
    return bind(res, claims.sub);
  } catch (error) {
    return definitiveCredentialFailure(error) ? anonymous() : unavailable();
  }
}
