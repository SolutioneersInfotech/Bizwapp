import { NextResponse } from "next/server";
import { allowConfiguredLegacyGoogle, isOidcConfigured, oidcConfig } from "@/lib/server/oidc";

export const dynamic = "force-dynamic";

/**
 * Provider discovery for the login/signup UI.
 * Source of truth: GET {AUTH_ISSUER}/v1/auth/social/providers on the centralized Auth Service.
 * Apple stays hidden unless AUTH_APPLE_ENABLED=true AND the service lists it as configured.
 * Facebook is shown only when the service lists it. BizWapp holds no provider credentials.
 */
export async function GET() {
  const c = oidcConfig();
  const legacyGoogle = process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED !== "false";

  if (!isOidcConfigured()) {
    const showLegacyGoogle = allowConfiguredLegacyGoogle(legacyGoogle, false, false, false);
    return NextResponse.json({ oidc: false, providers: showLegacyGoogle ? ["google"] : [], legacyGoogle: showLegacyGoogle });
  }

  let configured: string[] = [];
  let discoverySucceeded = false;
  try {
    const res = await fetch(`${c.issuer}/v1/auth/social/providers`, {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(4000),
    });
    if (res.ok) {
      const json = (await res.json()) as { providers?: unknown };
      if (Array.isArray(json.providers) && json.providers.every((item) => typeof item === "string")) {
        discoverySucceeded = true;
        configured = json.providers.filter((p): p is string => typeof p === "string");
      }
    }
  } catch {
    configured = [];
  }

  const providers: string[] = [];
  if (c.googleEnabled && configured.includes("google")) providers.push("google");
  if (c.facebookEnabled && configured.includes("facebook")) providers.push("facebook");
  if (c.appleEnabled && configured.includes("apple")) providers.push("apple");

  // Preserve existing Google login through the legacy BizWapp backend when the
  // centralized service has not (yet) configured Google.
  const showLegacyGoogle = allowConfiguredLegacyGoogle(legacyGoogle, true, discoverySucceeded, providers.includes("google"));

  return NextResponse.json({ oidc: true, providers, legacyGoogle: showLegacyGoogle });
}
