"use client";

import type React from "react";
import { usePathname } from "next/navigation";
import { MessageProvider } from "@/contexts/MessageContext";
import { TemplateProvider } from "@/contexts/TemplateContext";
import { AnalyticsProvider } from "@/contexts/AnalyticsContext";
import { SidebarProvider } from "@/app/SidebarContext";
import { TooltipProvider } from "@/components/ui/tooltip";
import ClientLayout from "@/components/ClientLayout";

const NON_CRM_EXACT = new Set([
  "/",
  "/login",
  "/signup",
  "/forgot-password",
  "/forgot-password/reset-password",
  "/privacy-policy",
  "/terms-of-service",
  "/data-deletion",
  "/help-support",
  "/auth/callback",
  "/meta/callback",
]);

export function AppShellProviders({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const isNonCrmRoute =
    NON_CRM_EXACT.has(pathname) || pathname.startsWith("/tools/");

  if (isNonCrmRoute) {
    return <>{children}</>;
  }

  return (
    <MessageProvider>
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
