"use client";

import type React from "react";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Link2, Loader2, ShieldCheck } from "lucide-react";
import { AuthSplitLayout } from "@/components/auth/AuthSplitLayout";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { apiFetch } from "@/lib/api";
import { mapAuthErrorParam } from "@/lib/auth-providers";

function LinkAccountInner() {
  const router = useRouter();
  const { refreshSession, authErrorCode, isLoading: sessionLoading } = useAuth();
  const { toast } = useToast();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [legacyReady, setLegacyReady] = useState(false);
  const [legacyProof, setLegacyProof] = useState<string | null>(null);
  const [oidcReady, setOidcReady] = useState(false);
  const [oidcEmail, setOidcEmail] = useState<string>("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isLinking, setIsLinking] = useState(false);
  const [error, setError] = useState("");

  const checkOidcSession = useCallback(async () => {
    try {
      const res = await fetch("/api/oidc/session", {
        credentials: "include",
        cache: "no-store",
      });
      if (!res.ok) {
        setOidcReady(false);
        return;
      }
      const data = (await res.json()) as {
        authenticated?: boolean;
        user?: { email?: string };
      };
      setOidcReady(Boolean(data?.authenticated));
      if (data?.user?.email) {
        setOidcEmail(data.user.email);
        setIdentifier((prev) => prev || data.user?.email || "");
      }
    } catch {
      setOidcReady(false);
    }
  }, []);

  useEffect(() => {
    void checkOidcSession();
  }, [checkOidcSession]);

  const handleLegacySignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoggingIn || sessionLoading || authErrorCode === "sign_out_unconfirmed") return;
    setError("");
    setIsLoggingIn(true);
    try {
      const res = await apiFetch<{ user: any; token?: string }>("/api/auth/logIn", {
        method: "POST",
        body: JSON.stringify({ identifier: identifier.trim(), password, rememberMe: false }),
      });
      // Only this explicit linking flow may use both identities. Never install the
      // legacy proof as a global app session while a verified issuer session exists.
      if (!res.token) throw new Error("Existing account verification was incomplete.");
      setLegacyProof(res.token);
      setLegacyReady(true);
      toast({
        title: "Existing account verified",
        description: "You can now complete account linking.",
      });
    } catch (err: any) {
      setError(err?.message || "Invalid credentials. Please try again.");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLinkAccounts = async () => {
    if (isLinking || !legacyProof || sessionLoading || authErrorCode === "sign_out_unconfirmed") return;
    setError("");
    setIsLinking(true);
    try {
      const csrfData = await apiFetch<{ csrfToken: string }>("/api/auth/csrf-token", {
        method: "GET",
        headers: { Authorization: `Bearer ${legacyProof}` },
      });
      await apiFetch("/api/auth/link-oidc", {
        method: "POST",
        headers: {
          "x-csrf-token": csrfData.csrfToken,
          Authorization: `Bearer ${legacyProof}`,
        },
      });
      setLegacyProof(null);
      await refreshSession();
      toast({
        title: "Accounts linked",
        description: "Your Solutioneers login is now linked to your BizWapp account.",
      });
      router.replace("/dashboard");
    } catch (err: any) {
      const code = err?.code as string | undefined;
      if (code === "reauth_required") {
        setLegacyReady(false);
        setLegacyProof(null);
      } else if (code === "oidc_reauth_required" || code === "link_token_replayed") {
        setOidcReady(false);
      }
      setError((code ? mapAuthErrorParam(code) : "") || err?.message || "Failed to link accounts.");
    } finally {
      setIsLinking(false);
    }
  };

  return (
    <AuthSplitLayout
      title="Link your BizWapp account"
      subtitle="An existing BizWapp account uses this email. For your security, verify both identities before linking."
      footer={
        <>
          Need a different account?{" "}
          <Link href="/login" className="font-semibold text-[#00875A] hover:underline">
            Back to sign in
          </Link>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2 text-xs text-[#475569]">
          <div className="flex items-center gap-2 font-semibold text-[#0F172A]">
            <ShieldCheck className="h-4 w-4 text-[#00875A]" />
            <span>Step 1: Solutioneers Identity</span>
            {oidcReady && <CheckCircle2 className="ml-auto h-4 w-4 text-[#00875A]" />}
          </div>
          {oidcReady ? (
            <p>
              Active Solutioneers session detected{oidcEmail ? ` for ${oidcEmail}` : ""}.
            </p>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <span>Sign in with Solutioneers (within the last 15 minutes).</span>
              <form method="post" action="/api/oidc/login?idp=facebook&returnTo=/auth/link-account">
                <button type="submit" className="shrink-0 rounded-lg bg-[#00875A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#064E3B]">
                  Verify OIDC
                </button>
              </form>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
            <span>Step 2: Verify Existing BizWapp Account</span>
            {legacyReady && <CheckCircle2 className="ml-auto h-4 w-4 text-[#00875A]" />}
          </div>

          {!legacyReady ? (
            <form onSubmit={handleLegacySignIn} className="space-y-3">
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Work email or phone"
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00875A]"
              />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Current BizWapp password"
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00875A]"
              />
              <button
                type="submit"
                disabled={isLoggingIn || sessionLoading || authErrorCode === "sign_out_unconfirmed"}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 text-sm font-semibold text-[#0F172A] hover:bg-[#E2E8F0]/50 disabled:opacity-60"
              >
                {isLoggingIn && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Verify Existing Password</span>
              </button>
            </form>
          ) : (
            <p className="text-xs text-[#064E3B]">
              Existing account recently authenticated and ready to link.
            </p>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="button"
          onClick={handleLinkAccounts}
          disabled={!legacyReady || !legacyProof || !oidcReady || isLinking || sessionLoading || authErrorCode === "sign_out_unconfirmed"}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#00875A] px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#064E3B] disabled:opacity-50 transition-colors"
        >
          {isLinking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
          <span>{isLinking ? "Linking accounts..." : "Link Solutioneers Account"}</span>
        </button>
      </div>
    </AuthSplitLayout>
  );
}

export default function LinkAccountPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F8FAFC]" />}>
      <LinkAccountInner />
    </Suspense>
  );
}
