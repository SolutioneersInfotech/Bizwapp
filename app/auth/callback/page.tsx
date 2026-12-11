"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { AlertCircle } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { AUTH_CONFIG, mapAuthErrorParam } from "@/lib/auth-providers";

function AuthCallbackInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { setSession } = useAuth();
  const [error, setError] = useState("");

  useEffect(() => {
    const errParam = searchParams?.get("error") ?? null;
    if (errParam) {
      setError(mapAuthErrorParam(errParam));
      return;
    }

    const code = searchParams?.get("code");
    const state = searchParams?.get("state");

    // 1. Centralized OIDC Authorization Code + PKCE callback
    if (code && state && AUTH_CONFIG.issuer && AUTH_CONFIG.clientId) {
      const rawPkce = sessionStorage.getItem("bizwapp_oidc_pkce");
      sessionStorage.removeItem("bizwapp_oidc_pkce");
      if (!rawPkce) {
        setError("Authentication state expired. Please sign in again.");
        return;
      }

      let pkce: { state: string; codeVerifier: string; redirectUri: string };
      try {
        pkce = JSON.parse(rawPkce);
      } catch {
        setError("Invalid authentication state. Please sign in again.");
        return;
      }

      if (pkce.state !== state) {
        setError("Authentication state mismatch. Please sign in again.");
        return;
      }

      const body = new URLSearchParams({
        grant_type: "authorization_code",
        client_id: AUTH_CONFIG.clientId,
        redirect_uri: pkce.redirectUri,
        code,
        code_verifier: pkce.codeVerifier,
        resource: AUTH_CONFIG.audience,
      });

      fetch(`${AUTH_CONFIG.issuer}/oauth/token`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
      })
        .then(async (res) => {
          if (!res.ok) throw new Error("Token exchange failed");
          return res.json() as Promise<{ access_token: string }>;
        })
        .then(async (tokens) => {
          const userInfoRes = await fetch(`${AUTH_CONFIG.issuer}/oauth/me`, {
            headers: { Authorization: `Bearer ${tokens.access_token}` },
          });
          if (!userInfoRes.ok) throw new Error("Failed to load user profile");
          const profile = (await userInfoRes.json()) as {
            sub: string;
            email?: string;
            given_name?: string;
            family_name?: string;
            name?: string;
          };

          // Handle Apple private-relay or missing profile fields safely
          const email = profile.email || `${profile.sub}@privaterelay.bizwapp.local`;
          const nameParts = (profile.name || "").trim().split(/\s+/);
          setSession(
            {
              id: profile.sub,
              email,
              firstName: profile.given_name || nameParts[0] || "User",
              lastName: profile.family_name || nameParts.slice(1).join(" ") || "",
            },
            tokens.access_token,
          );
          router.push("/dashboard");
        })
        .catch(() => {
          setError("Authentication failed during token exchange. Please try again.");
        });
      return;
    }

    // 2. Legacy backend token callback
    const token = searchParams?.get("token");
    if (!token) {
      setError("Authentication failed. No authorization code or token received.");
      return;
    }

    apiFetch<{ user: any }>("/api/auth/me", {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((data) => {
        setSession(data.user, token);
        router.push("/dashboard");
      })
      .catch(() => {
        setError("Authentication failed. Please sign in again.");
      });
  }, [searchParams, router, setSession]);

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8FAFC] px-4">
        <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center shadow-sm space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h1 className="font-heading text-xl font-bold text-[#0F172A]">Sign-in Error</h1>
          <p className="text-sm text-[#475569]">{error}</p>
          <Link
            href="/login"
            className="inline-flex items-center justify-center rounded-xl bg-[#00875A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#064E3B]"
          >
            Back to Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8FAFC] gap-5">
      <Image src="/BIZWAPP.png" alt="BizWapp Logo" width={48} height={48} className="rounded-xl" />
      <div className="flex flex-col items-center gap-2.5">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#00875A] border-t-transparent" />
        <p className="text-sm font-medium text-[#475569]">Completing sign in...</p>
      </div>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F8FAFC]" />}>
      <AuthCallbackInner />
    </Suspense>
  );
}
