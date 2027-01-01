"use client";

import type React from "react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { safeAppReturnTo } from "@/lib/auth-session-policy";
import { MessageProvider } from "@/contexts/MessageContext";
import { TemplateProvider } from "@/contexts/TemplateContext";
import { AnalyticsProvider } from "@/contexts/AnalyticsContext";
import { SidebarProvider } from "@/app/SidebarContext";
import { TooltipProvider } from "@/components/ui/tooltip";
import ClientLayout from "@/components/ClientLayout";
import { useWorkspace } from "@/contexts/WorkspaceContext";

const NON_CRM_EXACT = new Set([
  "/",
  "/pricing",
  "/login",
  "/signup",
  "/forgot-password",
  "/forgot-password/reset-password",
  "/privacy-policy",
  "/terms-of-service",
  "/data-deletion",
  "/help-support",
  "/auth/callback",
  "/auth/link-account",
  "/workspaces/invite",
  "/whatsapp/callback",
  "/meta/callback",
]);

export function AppShellProviders({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const { user, isAuthenticated, isLoading, authErrorCode, refreshSession, logout } = useAuth();
  const { activeWorkspaceId, workspaceEpoch } = useWorkspace();

  const isNonCrmRoute =
    NON_CRM_EXACT.has(pathname) || pathname === "/tools" || pathname.startsWith("/tools/");

  useEffect(() => {
    if (!isNonCrmRoute && !isLoading && !isAuthenticated && !authErrorCode) {
      const returnTo = safeAppReturnTo(window.location.pathname + window.location.search);
      router.replace(`/login?returnTo=${encodeURIComponent(returnTo)}`);
    }
  }, [isNonCrmRoute, isLoading, isAuthenticated, authErrorCode, router]);

  if (isNonCrmRoute) {
    return <>{children}</>;
  }

  // Do not mount private providers or render cached CRM content on an unverified session.
  if (isLoading || !isAuthenticated || !user) {
    return <main className="min-h-screen flex items-center justify-center p-6">
      <section className="max-w-md space-y-4 text-center" role={authErrorCode ? "alert" : "status"}>
        <h1 className="text-xl font-semibold">{isLoading ? "Verifying your session" : authErrorCode === "sign_out_unconfirmed" ? "Sign-out not confirmed" : authErrorCode ? "Account access could not be verified" : "Sign in required"}</h1>
        {!isLoading && authErrorCode === "sign_out_unconfirmed" && <>
          <p>Your local workspace is closed. Retry sign-out to clear the browser session.</p>
          <button type="button" onClick={() => void logout()} className="rounded-lg bg-primary px-4 py-2 text-primary-foreground">Retry sign-out</button>
        </>}
        {!isLoading && authErrorCode === "legacy_sign_in_pending" && <>
          <p>A sign-in attempt is in progress or could not be confirmed. No workspace information is displayed.</p>
          <Link href="/login" className="underline">Sign in again</Link>
          <button type="button" onClick={() => void logout()} className="ml-3 underline">Clear previous attempt</button>
        </>}
        {!isLoading && authErrorCode === "social_link_required" && <Link href="/auth/link-account" className="underline">Link your existing BizWapp account</Link>}
        {!isLoading && authErrorCode && authErrorCode !== "sign_out_unconfirmed" && authErrorCode !== "social_link_required" && authErrorCode !== "legacy_sign_in_pending" && <>
          <p>{authErrorCode === "email_not_verified" ? "Verify your email before continuing." : "Your workspace authorization could not be confirmed. No workspace information is displayed."}</p>
          <button type="button" onClick={() => void refreshSession()} className="rounded-lg bg-primary px-4 py-2 text-primary-foreground">Retry session</button>
          <button type="button" onClick={() => void logout()} className="ml-3 underline">Sign out</button>
        </>}
      </section>
    </main>;
  }

  const workspaceKey = `${activeWorkspaceId || "default"}:${workspaceEpoch}`;

  return (
    <MessageProvider key={workspaceKey}>
      <TemplateProvider>
        <AnalyticsProvider>
          <TooltipProvider>
            <SidebarProvider>
              <ClientLayout>{children}</ClientLayout>
            </SidebarProvider>
          </TooltipProvider>
        </AnalyticsProvider>
      </TemplateProvider>
    </MessageProvider>
  );
}
