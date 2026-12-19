"use client";

import type React from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import type { PlanFeatures } from "@/lib/subscription-api";

interface EntitlementGuardProps {
  feature: keyof PlanFeatures;
  title?: string;
  description?: string;
  children: React.ReactNode;
}

export function EntitlementGuard({
  feature,
  title = "Plan upgrade required",
  description,
  children,
}: EntitlementGuardProps) {
  const { subscriptionState, hasEntitlement } = useWorkspace();

  if (hasEntitlement(feature)) {
    return <>{children}</>;
  }

  const planName = subscriptionState?.plan?.name || subscriptionState?.subscription?.planCode || "current";
  const msg =
    description ||
    `Your workspace's ${planName} plan does not include ${feature}. Existing workspace data and exports remain accessible.`;

  return (
    <Card className="border-amber-500/30 bg-amber-500/5">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Sparkles className="h-4 w-4 text-amber-600" />
          {title}
        </CardTitle>
        <CardDescription>{msg}</CardDescription>
      </CardHeader>
      <CardContent>
        <Button asChild size="sm" className="bg-[#00875A] text-white hover:bg-[#064E3B]">
          <Link href="/settings/workspace?section=billing">View workspace plan &amp; limits</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
