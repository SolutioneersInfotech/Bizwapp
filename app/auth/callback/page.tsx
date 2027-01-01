"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { AlertCircle } from "lucide-react";
import { submitTrackedLegacyRequest } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { mapAuthErrorParam } from "@/lib/auth-providers";

function AuthCallbackInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { beginLegacyAuth, setSession } = useAuth();
  const [error, setError] = useState("");

  useEffect(() => {
    const errParam = searchParams?.get("error") ?? null;
    if (errParam) {
      setError(mapAuthErrorParam(errParam));
      return;
    }

    // Legacy backend token callback (centralized OIDC uses /api/oidc/callback)
    const token = searchParams?.get("token");
    if (!token) {
      setError("Authentication failed. No authorization code or token received.");
      return;
    }

    const intent=beginLegacyAuth();
    if (!intent) { setError("Clear the previous browser session before signing in again."); return; }
    submitTrackedLegacyRequest<{user:any}>("/api/auth/me",intent,{
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (data) => {
        if (await setSession(data.user, token, intent)) router.replace("/dashboard");
        else setError("Authentication could not be confirmed. Please sign in again.");
      })
      .catch(() => {
        setError("Authentication failed. Please sign in again.");
      });
  }, [searchParams, router, beginLegacyAuth, setSession]);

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
