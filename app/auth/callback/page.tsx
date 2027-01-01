"use client";

import { useEffect, useRef, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { AlertCircle } from "lucide-react";
import { directGoogleIntentFor, pendingLegacyIntent } from "@/lib/auth-session-policy";
import { mapAuthErrorParam } from "@/lib/auth-providers";

function AuthCallbackInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [error, setError] = useState("");
  const handled=useRef(false);

  useEffect(() => {
    if (handled.current) return;
    handled.current=true;
    // Strip obsolete bearer query parameters without submitting or storing them.
    const currentUrl=new URL(window.location.href);
    if(currentUrl.searchParams.has("token")) {
      currentUrl.searchParams.delete("token");
      window.history.replaceState(window.history.state,"",currentUrl.pathname+currentUrl.search+currentUrl.hash);
    }
    const errParam = searchParams?.get("error") ?? null;
    if (errParam) {
      setError(mapAuthErrorParam(errParam));
      return;
    }

    // The deployed direct Google backend uses a marked HttpOnly credential
    // and redirects to /dashboard. This compatibility surface must never
    // consume a URL bearer or create a new login intent. Only the existing
    // short-lived user-initiated direct attempt may continue, and its cookie
    // authority is independently checked by AuthProvider.
    const intent=directGoogleIntentFor(pendingLegacyIntent());
    if (!intent) {
      setError("No current sign-in attempt was found. Please use Sign In.");
      return;
    }
    router.replace("/dashboard");
  }, [searchParams, router]);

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
