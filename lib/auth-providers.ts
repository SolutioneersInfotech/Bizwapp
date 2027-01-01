import { apiUrl } from "@/lib/config";
import { beginDirectGoogleIntent } from "@/lib/auth-session-policy";

export type AuthProviderId = "google" | "apple" | "facebook";

export interface ProviderDiscovery {
  oidc: boolean;
  providers: AuthProviderId[];
  legacyGoogle: boolean;
}

export const PROVIDER_LABELS: Record<AuthProviderId, string> = {
  google: "Continue with Google",
  apple: "Continue with Apple",
  facebook: "Continue with Facebook",
};

/**
 * Provider availability comes from the same-origin BFF, which in turn reads
 * GET {AUTH_ISSUER}/v1/auth/social/providers. No provider secrets or IDs live in the browser.
 */
export async function fetchProviderDiscovery(): Promise<ProviderDiscovery> {
  try {
    const res = await fetch("/api/oidc/providers", { cache: "no-store" });
    if (!res.ok) throw new Error("discovery failed");
    const json = (await res.json()) as Partial<ProviderDiscovery>;
    return {
      oidc: Boolean(json.oidc),
      providers: (json.providers ?? []).filter((p): p is AuthProviderId =>
        p === "google" || p === "facebook" || p === "apple",
      ),
      legacyGoogle: Boolean(json.legacyGoogle),
    };
  } catch {
    return { oidc: false, providers: [], legacyGoogle: false };
  }
}

/** Starts social sign-in. OIDC providers go through the server-side BFF (Code + PKCE + idp_hint). */
export function startSocialAuth(
  provider: AuthProviderId,
  discovery: ProviderDiscovery,
  returnTo?: string | null,
): void {
  if (discovery.oidc && discovery.providers.includes(provider)) {
    const url = new URL("/api/oidc/login", window.location.origin);
    url.searchParams.set("idp", provider);
    if (returnTo) url.searchParams.set("returnTo", returnTo);
    // A same-origin POST is the explicit app action. A forced GET cannot
    // advance the independent login generation or invalidate another tab.
    const form=document.createElement("form");
    form.method="POST";
    form.action=url.toString();
    form.hidden=true;
    document.body.appendChild(form);
    form.submit();
    return;
  }
  if (provider === "google" && discovery.legacyGoogle && beginDirectGoogleIntent()) {
    window.location.assign(apiUrl("/api/auth/auth/google"));
  }
}

export function mapAuthErrorParam(errorCode: string | null): string {
  if (!errorCode) return "";
  switch (errorCode) {
    case "access_denied":
    case "cancelled":
      return "Sign-in was cancelled. You can try again or use your email and password.";
    case "invalid_session_fence":
      return "Your previous browser session must be cleared before signing in again.";
    case "expired_session":
      return "Your session expired. Please sign in again.";
    case "social_link_required":
      return "An account with this email already exists. Sign in with your existing method first, then link your Solutioneers account.";
    case "reauth_required":
      return "For your security, please sign in again with your existing account before linking.";
    case "oidc_reauth_required":
      return "Please re-authenticate with Solutioneers before linking your account.";
    case "email_mismatch":
      return "Your Solutioneers account email does not match your signed-in BizWapp account.";
    case "email_not_verified":
      return "Your email address must be verified before linking or signing in.";
    case "link_token_replayed":
      return "This linking session was already used. Please re-authenticate and try again.";
    case "sub_already_in_use":
    case "already_linked_different_sub":
      return "This Solutioneers identity is already linked to another BizWapp account.";
    case "invalid_state":
      return "The sign-in request expired or was invalid. Please try again.";
    case "provider_unavailable":
      return "This sign-in method is currently unavailable. Please use another option.";
    case "account_link_required":
      return "An existing BizWapp account uses this email. Sign in with your password to continue.";
    default:
      return "Authentication could not be completed. Please try again.";
  }
}
