import { apiFetch } from "@/lib/api";

export type PlanCode = "starter" | "growth" | "professional" | "enterprise";
export type SubscriptionStatus =
  | "trialing"
  | "active"
  | "past_due"
  | "suspended"
  | "cancelled"
  | "expired";
export type BillingProvider = "none" | "razorpay" | "stripe";

export interface PlanLimits {
  maxContacts: number;
  maxTeamMembers: number;
  maxMessagingAccounts: number;
  maxMonthlyMessages: number;
}

export interface PlanFeatures {
  campaigns: boolean;
  automation: boolean;
  apiKeys: boolean;
  advancedRbac: boolean;
  sla: boolean;
  advancedReports: boolean;
}

export interface SubscriptionPlanSummary {
  _id: string;
  code: PlanCode;
  version: number;
  name: string;
  description: string;
  limits: PlanLimits;
  features: PlanFeatures;
  isActive: boolean;
  isLegacy: boolean;
}

export interface WorkspaceSubscriptionRecord {
  _id: string;
  workspaceId: string;
  planCode: PlanCode;
  planVersion: number;
  status: SubscriptionStatus;
  trialStartedAt?: string | null;
  trialEndsAt?: string | null;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
  grandfathered: boolean;
  enforcementOverride: "inherit" | "enforce" | "shadow";
  billingProvider: BillingProvider;
  externalCustomerId?: string | null;
  externalSubscriptionId?: string | null;
}

export interface WorkspaceUsageSummary {
  periodKey: string;
  resources: {
    contacts: number;
    teamMembers: number;
    messagingAccounts: number;
  };
  metrics: {
    messages_sent: number;
    campaign_dispatches: number;
    workflow_runs: number;
    api_calls: number;
  };
}

export interface EffectiveSubscriptionState {
  subscription: WorkspaceSubscriptionRecord;
  plan: SubscriptionPlanSummary;
  limits: PlanLimits;
  features: PlanFeatures;
  inactiveStatus: boolean;
  enforced: boolean;
  readOnlyExportAllowed: boolean;
  usage: WorkspaceUsageSummary;
}

export async function fetchSubscriptionPlans(): Promise<SubscriptionPlanSummary[]> {
  const res = await apiFetch<{ data: SubscriptionPlanSummary[] }>("/api/auth/subscription/plans");
  return res.data || [];
}

export async function fetchWorkspaceSubscription(
  workspaceId: string,
): Promise<EffectiveSubscriptionState> {
  const res = await apiFetch<{ data: EffectiveSubscriptionState }>(
    `/api/auth/workspaces/${workspaceId}/subscription`,
  );
  return res.data;
}

export async function fetchWorkspaceUsage(workspaceId: string): Promise<WorkspaceUsageSummary> {
  const res = await apiFetch<{ data: WorkspaceUsageSummary }>(
    `/api/auth/workspaces/${workspaceId}/subscription/usage`,
  );
  return res.data;
}

export async function changeWorkspaceSubscriptionPlan(
  workspaceId: string,
  planCode: PlanCode,
  planVersion = 1,
): Promise<EffectiveSubscriptionState> {
  const res = await apiFetch<{ data: EffectiveSubscriptionState }>(
    `/api/auth/workspaces/${workspaceId}/subscription/plan`,
    {
      method: "POST",
      body: JSON.stringify({ planCode, planVersion }),
    },
  );
  return res.data;
}
