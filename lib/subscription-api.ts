import { apiFetch } from "@/lib/api";

export type PlanCode = "starter" | "growth" | "professional" | "enterprise";
export type SubscriptionStatus =
  | "trialing"
  | "active"
  | "past_due"
  | "suspended"
  | "cancelled"
  | "expired";
export type BillingProvider = "none" | "razorpay" | "stripe" | "mock";
export type BillingCycle = "monthly" | "annual";
export type CheckoutMode = "subscription" | "prepaid";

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

export interface PlanPricing {
  currency: string;
  monthlyAmountMinor: number;
  annualAmountMinor: number;
  taxRateBps: number;
}

export interface SubscriptionPlanSummary {
  _id: string;
  code: PlanCode;
  version: number;
  name: string;
  description: string;
  limits: PlanLimits;
  features: PlanFeatures;
  pricing?: PlanPricing;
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

export interface BillingAddress {
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}

export interface BillingProfile {
  _id?: string;
  workspaceId: string;
  legalName: string;
  billingEmail: string;
  gstin: string;
  taxExempt: boolean;
  address: BillingAddress;
}

export interface BillingInvoice {
  _id: string;
  workspaceId: string;
  invoiceNumber: string;
  type: "invoice" | "credit_note";
  planCode: PlanCode;
  planVersion: number;
  billingCycle: BillingCycle;
  periodStart: string;
  periodEnd: string;
  subtotalMinor: number;
  taxMinor: number;
  cgstMinor?: number;
  sgstMinor?: number;
  igstMinor?: number;
  totalMinor: number;
  currency: string;
  gstin: string;
  legalName: string;
  placeOfSupply?: string;
  originalInvoiceId?: string | null;
  status: "issued" | "paid" | "void" | "refunded";
  issuedAt: string;
  paidAt?: string | null;
}

export interface CheckoutSessionPayload {
  transactionId: string;
  provider: BillingProvider;
  checkoutMode: CheckoutMode;
  providerOrderId: string | null;
  providerSubscriptionId?: string | null;
  shortUrl?: string | null;
  keyId: string | null;
  currency: string;
  subtotalMinor: number;
  taxMinor: number;
  cgstMinor?: number;
  sgstMinor?: number;
  igstMinor?: number;
  totalMinor: number;
  planCode: PlanCode;
  planVersion: number;
  billingCycle: BillingCycle;
  status: string;
  idempotentReplay?: boolean;
}

export interface VerifyCheckoutPayload {
  transactionId?: string;
  providerOrderId?: string;
  providerSubscriptionId?: string;
  providerPaymentId: string;
  signature: string;
}

export interface VerifyCheckoutResult {
  subscription: WorkspaceSubscriptionRecord;
  invoice: BillingInvoice | null;
  idempotentReplay?: boolean;
}

export async function fetchBillingProfile(workspaceId: string): Promise<BillingProfile | null> {
  const res = await apiFetch<{ profile: BillingProfile | null }>(
    `/api/auth/workspaces/${workspaceId}/billing/profile`,
  );
  return res.profile || null;
}

export async function updateBillingProfile(
  workspaceId: string,
  payload: Partial<BillingProfile>,
): Promise<BillingProfile> {
  const res = await apiFetch<{ profile: BillingProfile }>(
    `/api/auth/workspaces/${workspaceId}/billing/profile`,
    {
      method: "PUT",
      body: JSON.stringify(payload),
    },
  );
  return res.profile;
}

export async function fetchBillingInvoices(
  workspaceId: string,
  limit = 50,
): Promise<BillingInvoice[]> {
  const res = await apiFetch<{ invoices: BillingInvoice[] }>(
    `/api/auth/workspaces/${workspaceId}/billing/invoices?limit=${limit}`,
  );
  return res.invoices || [];
}

export async function createBillingCheckout(
  workspaceId: string,
  payload: {
    planCode: PlanCode;
    planVersion?: number;
    billingCycle?: BillingCycle;
    provider?: BillingProvider;
    checkoutMode?: CheckoutMode;
    idempotencyKey?: string;
  },
): Promise<CheckoutSessionPayload> {
  const res = await apiFetch<{ checkout: CheckoutSessionPayload }>(
    `/api/auth/workspaces/${workspaceId}/billing/checkout`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
  return res.checkout;
}

export async function verifyBillingCheckout(
  workspaceId: string,
  payload: VerifyCheckoutPayload,
): Promise<VerifyCheckoutResult> {
  return apiFetch<VerifyCheckoutResult>(
    `/api/auth/workspaces/${workspaceId}/billing/checkout/verify`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
}

export async function cancelBillingSubscription(
  workspaceId: string,
  immediate = false,
): Promise<WorkspaceSubscriptionRecord> {
  const res = await apiFetch<{ subscription: WorkspaceSubscriptionRecord }>(
    `/api/auth/workspaces/${workspaceId}/billing/cancel`,
    {
      method: "POST",
      body: JSON.stringify({ immediate }),
    },
  );
  return res.subscription;
}

export async function reconcileBillingSubscription(
  workspaceId: string,
): Promise<WorkspaceSubscriptionRecord> {
  const res = await apiFetch<{ subscription: WorkspaceSubscriptionRecord }>(
    `/api/auth/workspaces/${workspaceId}/billing/reconcile`,
    {
      method: "POST",
      body: JSON.stringify({}),
    },
  );
  return res.subscription;
}
