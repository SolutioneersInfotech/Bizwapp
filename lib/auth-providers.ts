import { apiUrl } from "@/lib/config";

export type AuthProviderId = "google" | "apple" | "facebook";

export interface AuthProviderConfig {
  id: AuthProviderId;
  label: string;
  enabled: boolean;
}

export const AUTH_CONFIG = {
  issuer: (process.env.NEXT_PUBLIC_AUTH_ISSUER || "").replace(/\/+$/, ""),
  clientId: process.env.NEXT_PUBLIC_AUTH_CLIENT_ID || "",
  audience:
    process.env.NEXT_PUBLIC_AUTH_AUDIENCE ||
    "https://api.bizwapp.solutioneers.internal",
  redirectUri: process.env.NEXT_PUBLIC_AUTH_REDIRECT_URI || "",
};

export function isCentralizedOidcEnabled(): boolean {
  return Boolean(AUTH_CONFIG.issuer && AUTH_CONFIG.clientId);
}

export function getEnabledSocialProviders(): AuthProviderConfig[] {
  const providers: AuthProviderConfig[] = [
    {
      id: "google",
      label: "Continue with Google",
      enabled: process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED !== "false",
    },
    {
      id: "apple",
      label: "Continue with Apple",
      enabled: process.env.NEXT_PUBLIC_APPLE_AUTH_ENABLED === "true",
    },
    {
      id: "facebook",
      label: "Continue with Facebook",
      enabled: process.env.NEXT_PUBLIC_FACEBOOK_AUTH_ENABLED === "true",
    },
  ];
  return providers.filter((p) => p.enabled);
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function randomBase64Url(byteLength = 32): string {
  const arr = new Uint8Array(byteLength);
  crypto.getRandomValues(arr);
  return base64UrlEncode(arr);
}

export async function startSocialAuth(provider: AuthProviderId): Promise<void> {
  if (isCentralizedOidcEnabled()) {
    const codeVerifier = randomBase64Url(32);
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(codeVerifier),
    );
    const codeChallenge = base64UrlEncode(new Uint8Array(digest));
    const state = randomBase64Url(24);
    const nonce = randomBase64Url(24);

    const redirectUri =
      AUTH_CONFIG.redirectUri || `${window.location.origin}/auth/callback`;

    sessionStorage.setItem(
      "bizwapp_oidc_pkce",
      JSON.stringify({ state, nonce, codeVerifier, redirectUri, provider }),
    );

    const url = new URL(`${AUTH_CONFIG.issuer}/oauth/auth`);
    url.searchParams.set("client_id", AUTH_CONFIG.clientId);
    url.searchParams.set("redirect_uri", redirectUri);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("scope", "openid profile email offline_access");
    url.searchParams.set("state", state);
    url.searchParams.set("nonce", nonce);
    url.searchParams.set("code_challenge", codeChallenge);
    url.searchParams.set("code_challenge_method", "S256");
    url.searchParams.set("resource", AUTH_CONFIG.audience);
    url.searchParams.set("login_hint_provider", provider);
    window.location.assign(url.toString());
    return;
  }

  // Fallback to existing bizwapp-BackEnd OAuth routes when OIDC env is not set
  if (provider === "google") {
    window.location.assign(apiUrl("/api/auth/auth/google"));
    return;
  }
  if (provider === "facebook") {
    window.location.assign(apiUrl("/api/auth/auth/facebook"));
  }
}

export function mapAuthErrorParam(errorCode: string | null): string {
  if (!errorCode) return "";
  switch (errorCode) {
    case "access_denied":
    case "cancelled":
      return "Sign-in was cancelled. You can try again or use your email and password.";
    case "expired_session":
      return "Your session expired. Please sign in again.";
    case "social_link_required":
      return "An account with this email already exists. Sign in with your password first to link this provider.";
    case "invalid_state":
      return "Authentication state expired or was invalid. Please try again.";
    default:
      return "Authentication could not be completed. Please try again.";
  }
}
