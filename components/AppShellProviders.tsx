"use client";

import type React from "react";
import { usePathname } from "next/navigation";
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
  const { activeWorkspaceId, workspaceEpoch } = useWorkspace();

  const isNonCrmRoute =
    NON_CRM_EXACT.has(pathname) || pathname.startsWith("/tools/");

  if (isNonCrmRoute) {
    return <>{children}</>;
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
