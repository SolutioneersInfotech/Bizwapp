"use client";

import type React from "react";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useLegacyAuthPostData } from "@/hooks/api/usePostData";
import { AuthSplitLayout } from "@/components/auth/AuthSplitLayout";
import { SocialAuthButtons } from "@/components/auth/SocialAuthButtons";
import { mapAuthErrorParam } from "@/lib/auth-providers";
import { safeAppReturnTo } from "@/lib/auth-session-policy";

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { beginLegacyAuth, setSession, isLoading: sessionLoading, authErrorCode, logout } = useAuth();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const signOutPending = authErrorCode === "sign_out_unconfirmed" || searchParams?.get("error") === "invalid_session_fence";
  const legacyPending = authErrorCode === "legacy_sign_in_pending" || authErrorCode === "session_authority_mismatch";
  const { mutate } = useLegacyAuthPostData("/api/auth/logIn");

  useEffect(() => {
    const errParam = searchParams?.get("error") ?? null;
    if (errParam) {
      setError(mapAuthErrorParam(errParam));
    }
  }, [searchParams]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || sessionLoading || signOutPending) return;

    const trimmedId = identifier.trim();
    if (!trimmedId || !password) {
      setError("Email or phone number and password are required.");
      return;
    }

    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedId);
    const isPhone = /^[0-9+]{10,15}$/.test(trimmedId);
    if (!isEmail && !isPhone) {
      setError("Please enter a valid email address or phone number.");
      return;
    }

    const intent=beginLegacyAuth();
    if (!intent) { setError("Clear the previous browser session before trying again."); return; }
    setError("");
    setIsLoading(true);

    mutate(
      { payload: { identifier: trimmedId, password, rememberMe }, intent },
      {
        onSuccess: async (data) => {
          try {
            if (await setSession(data.user, data.token, intent)) {
              const returnTo = searchParams?.get("returnTo");
              router.replace(safeAppReturnTo(returnTo));
              return;
            }
            setError("The account session could not be confirmed. Retry or clear the previous attempt.");
          } catch { setError("The account session could not be confirmed."); }
          setIsLoading(false);
        },
        onError: (err) => {
          setIsLoading(false);
          setError(err.message || "Invalid credentials. Please try again.");
        },
      },
    );
  };

  return (
    <AuthSplitLayout
      title="Sign in to BizWapp"
      subtitle="Access your shared WhatsApp inbox, campaigns, and automations."
      footer={
        <>
          Don&apos;t have an account?{" "}
          <Link href="/signup" className="font-semibold text-[#00875A] hover:underline">
            Create a workspace
          </Link>
        </>
      }
    >
      <SocialAuthButtons disabled={isLoading || sessionLoading || signOutPending || legacyPending} />
      {legacyPending && !signOutPending && <div role="status" className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
        <p>A password sign-in is not yet confirmed. Retry it, or clear the previous attempt before choosing another method.</p>
        <button type="button" disabled={sessionLoading || isLoading} onClick={() => void logout()} className="font-semibold underline">Clear previous attempt</button>
      </div>}
      {signOutPending && <div role="alert" className="space-y-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
        <p>Sign-out was not confirmed. Clear the previous browser session before signing in again.</p>
        <button type="button" disabled={sessionLoading} onClick={() => void logout()} className="font-semibold underline">Retry sign-out</button>
      </div>}

      {error && (
        <div
          role="alert"
          className="flex flex-col gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          {(searchParams?.get("error") === "social_link_required" ||
            searchParams?.get("error") === "account_link_required") && (
            <Link
              href="/auth/link-account"
              className="ml-6 text-xs font-semibold text-[#064E3B] underline hover:text-[#00875A]"
            >
              Link your existing BizWapp account &rarr;
            </Link>
          )}
        </div>
      )}

      <form onSubmit={handleLogin} className="space-y-4">
        <label className="block space-y-1.5 text-sm font-medium text-[#0F172A]">
          <span>Email or Phone</span>
          <input
            type="text"
            autoComplete="username"
            required
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="name@company.com"
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00875A]"
          />
        </label>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-sm">
            <label htmlFor="login-password" className="font-medium text-[#0F172A]">
              Password
            </label>
            <Link
              href="/forgot-password"
              className="text-xs font-semibold text-[#00875A] hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 pr-10 text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00875A]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#475569] hover:text-[#0F172A]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-[#475569] cursor-pointer">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="h-4 w-4 rounded border-[#E2E8F0] text-[#00875A] focus:ring-[#00875A]"
          />
          <span>Keep me signed in for 30 days</span>
        </label>

        <button
          type="submit"
          disabled={isLoading || sessionLoading || signOutPending}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#00875A] px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#064E3B] disabled:opacity-60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00875A]"
        >
          {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{isLoading ? "Signing in..." : "Sign in"}</span>
        </button>
      </form>
    </AuthSplitLayout>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F8FAFC]" />}>
      <LoginFormInner />
    </Suspense>
  );
}
