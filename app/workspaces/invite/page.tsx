"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AlertCircle, Building2, CheckCircle2, Loader2 } from "lucide-react";
import { AuthSplitLayout } from "@/components/auth/AuthSplitLayout";
import { useAuth } from "@/contexts/AuthContext";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { apiFetch } from "@/lib/api";
import { setActiveWorkspaceId } from "@/lib/workspace";

function AcceptInviteInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams?.get("token") || "";
  const { isAuthenticated, isLoading: authLoading, user } = useAuth();
  const { refreshWorkspaces } = useWorkspace();

  const [accepting, setAccepting] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState("");

  const handleAccept = async () => {
    if (!token || accepting) return;
    setError("");
    setAccepting(true);
    try {
      const res = await apiFetch<{ workspaceId: string }>("/api/auth/workspaces/invitations/accept", {
        method: "POST",
        body: JSON.stringify({ token }),
      });
      setActiveWorkspaceId(res.workspaceId);
      await refreshWorkspaces();
      setAccepted(true);
      setTimeout(() => router.push("/dashboard"), 800);
    } catch (err: any) {
      if (err?.code === "invalid_invitation") {
        setError("This invitation link is invalid or has expired. Ask your workspace admin for a new invite.");
      } else if (err?.code === "invitation_email_mismatch") {
        setError(
          `This invitation was issued for a different email than ${user?.email || "your current account"}.`,
        );
      } else {
        setError(err?.message || "Failed to accept workspace invitation.");
      }
    } finally {
      setAccepting(false);
    }
  };

  const loginUrl = `/login?returnTo=${encodeURIComponent(`/workspaces/invite?token=${token}`)}`;

  return (
    <AuthSplitLayout
      title="Workspace Invitation"
      subtitle="Join a shared BizWapp workspace to collaborate on customer conversations and campaigns."
      footer={
        <Link href="/dashboard" className="font-semibold text-[#00875A] hover:underline">
          Go to Dashboard
        </Link>
      }
    >
      {!token ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Missing invitation token. Please use the full invite link shared by your admin.</span>
        </div>
      ) : authLoading ? (
        <div className="flex items-center gap-2 text-sm text-[#475569]">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Checking your session...</span>
        </div>
      ) : !isAuthenticated ? (
        <div className="space-y-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-5">
          <p className="text-sm text-[#0F172A]">
            Sign in with the invited email address to accept this workspace invitation.
          </p>
          <Link
            href={loginUrl}
            className="inline-flex w-full items-center justify-center rounded-xl bg-[#00875A] px-5 py-3 text-sm font-semibold text-white hover:bg-[#064E3B]"
          >
            Sign in to Accept Invitation
          </Link>
        </div>
      ) : accepted ? (
        <div className="flex items-center gap-2.5 rounded-xl border border-[#10B981]/30 bg-[#D1FAE5]/60 p-4 text-sm font-medium text-[#064E3B]">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>Invitation accepted! Redirecting to workspace...</span>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm text-[#0F172A]">
            <Building2 className="h-5 w-5 shrink-0 text-[#00875A]" />
            <span>
              Signed in as <span className="font-semibold">{user?.email}</span>
            </span>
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
            onClick={handleAccept}
            disabled={accepting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#00875A] px-5 py-3 text-sm font-semibold text-white hover:bg-[#064E3B] disabled:opacity-60"
          >
            {accepting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{accepting ? "Accepting..." : "Accept Workspace Invitation"}</span>
          </button>
        </div>
      )}
    </AuthSplitLayout>
  );
}

export default function WorkspaceInvitePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F8FAFC]" />}>
      <AcceptInviteInner />
    </Suspense>
  );
}
