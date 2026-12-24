"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { AuthSplitLayout } from "@/components/auth/AuthSplitLayout";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { completeWhatsAppEmbeddedSignup } from "@/lib/whatsapp-accounts";

function WhatsAppCallbackInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshWhatsAppAccounts } = useWorkspace();

  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("Completing WhatsApp Business connection...");

  useEffect(() => {
    const errParam = searchParams?.get("error");
    if (errParam) {
      setStatus("error");
      setMessage(
        errParam === "access_denied"
          ? "WhatsApp onboarding was cancelled. You can try connecting again from Workspace Settings."
          : searchParams?.get("error_description") || "Meta onboarding could not be completed.",
      );
      return;
    }

    const code = searchParams?.get("code");
    const state = searchParams?.get("state");
    if (!code || !state) {
      setStatus("error");
      setMessage("Missing authorization code or state from Meta. Please restart Embedded Signup.");
      return;
    }

    const redirectUri = `${window.location.origin}/whatsapp/callback`;
    completeWhatsAppEmbeddedSignup({
      code,
      state,
      wabaId: searchParams?.get("waba_id") || undefined,
      phoneNumberId: searchParams?.get("phone_number_id") || undefined,
      businessId: searchParams?.get("business_id") || undefined,
      redirectUri,
    })
      .then(async () => {
        await refreshWhatsAppAccounts();
        setStatus("success");
        setMessage("WhatsApp Business account connected! Redirecting to Workspace Settings...");
        setTimeout(() => router.push("/settings/workspace"), 900);
      })
      .catch((err: any) => {
        setStatus("error");
        setMessage(
          err?.response?.data?.message ||
            err?.message ||
            "Failed to connect WhatsApp Business account. Please try again.",
        );
      });
  }, [searchParams, refreshWhatsAppAccounts, router]);

  return (
    <AuthSplitLayout
      title="WhatsApp Onboarding"
      subtitle="Connecting your Meta WhatsApp Business Account securely to your BizWapp workspace."
      footer={
        <Link href="/settings/workspace" className="font-semibold text-[#00875A] hover:underline">
          Return to Workspace Settings
        </Link>
      }
    >
      {status === "loading" && (
        <div className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm text-[#475569]">
          <Loader2 className="h-5 w-5 animate-spin text-[#00875A]" />
          <span>{message}</span>
        </div>
      )}

      {status === "success" && (
        <div className="flex items-center gap-3 rounded-xl border border-[#10B981]/30 bg-[#D1FAE5]/60 p-4 text-sm font-medium text-[#064E3B]">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {status === "error" && (
        <div className="space-y-4">
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{message}</span>
          </div>
          <Link
            href="/settings/workspace"
            className="inline-flex w-full items-center justify-center rounded-xl bg-[#00875A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#064E3B]"
          >
            Back to Workspace Settings
          </Link>
        </div>
      )}
    </AuthSplitLayout>
  );
}

export default function WhatsAppCallbackPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F8FAFC]" />}>
      <WhatsAppCallbackInner />
    </Suspense>
  );
}
