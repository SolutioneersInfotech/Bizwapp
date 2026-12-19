import { apiFetch } from "@/lib/api";

export type PlanCode = "free" | "starter" | "growth" | "professional" | "enterprise";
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
  maxActiveWorkflows: number;
}

export interface PlanFeatures {
  campaigns: boolean;
  automation: boolean;
  advancedAutomation?: boolean;
  googleSheets?: boolean;
  apiKeys: boolean;
  advancedRbac: boolean;
  sla: boolean;
  advancedReports: boolean;
  customFields?: boolean;
  auditLogs?: boolean;
  teamRouting?: boolean;
}

export interface PlanPricing {
  currency: string;
  monthlyAmountMinor: number;
  annualAmountMinor: number;
  standardMonthlyAmountMinor?: number;
  standardAnnualAmountMinor?: number;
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
  promotion?: {
    code: string | null;
    name: string | null;
    redeemedAt: string | null;
    protectedUntil: string | null;
    lockedMonthlyMinor: number | null;
    lockedAnnualMinor: number | null;
  };
  addons?: Array<{
    addonCode: string;
    quantity: number;
    billingType: "recurring_monthly" | "one_time";
    unitAmountMinor: number;
    status: "active" | "cancelled";
    activatedAt: string;
    cancelledAt?: string | null;
  }>;
}

export interface WorkspaceUsageSummary {
  periodKey: string;
  resources: {
    contacts: number;
    teamMembers: number;
    messagingAccounts: number;
    activeWorkflows?: number;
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

export async function createAddonCheckout(
  workspaceId: string,
  payload: {
    addonCode: string;
    quantity?: number;
    provider?: BillingProvider;
    idempotencyKey?: string;
  },
): Promise<CheckoutSessionPayload> {
  const res = await apiFetch<{ checkout: CheckoutSessionPayload }>(
    `/api/auth/workspaces/${workspaceId}/billing/addons/checkout`,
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

export interface PublicPlan {
  code: PlanCode;
  version: number;
  name: string;
  description: string;
  limits: PlanLimits;
  features: PlanFeatures;
  pricing: PlanPricing;
  recommended: boolean;
  isCustom: boolean;
}

export interface AddonCatalogItem {
  code: string;
  name: string;
  description: string;
  billingType: "recurring_monthly" | "one_time" | "sales_inquiry";
  currency: string;
  unitAmountMinor: number;
  fromPrice: boolean;
  purchasable: boolean;
  entitlementDelta: Partial<PlanLimits>;
}

export interface ActivePromotion {
  code: string;
  name: string;
  description: string;
  protectionMonths: number;
  eligiblePlans: PlanCode[];
  remainingSlots: number;
}

export interface PublicCatalog {
  plans: PublicPlan[];
  addons: AddonCatalogItem[];
  activePromotions: ActivePromotion[];
  messagingPolicy: {
    noMarkup: boolean;
    directProviderBilling: boolean;
    compulsoryWallet: boolean;
    gstRateBps: number;
  };
}

export const INDIAN_STATES_AND_UTS: Array<{ code: string; name: string }> = [
  { code: "AN", name: "Andaman and Nicobar Islands" },
  { code: "AP", name: "Andhra Pradesh" },
  { code: "AR", name: "Arunachal Pradesh" },
  { code: "AS", name: "Assam" },
  { code: "BR", name: "Bihar" },
  { code: "CH", name: "Chandigarh" },
  { code: "CT", name: "Chhattisgarh" },
  { code: "DN", name: "Dadra and Nagar Haveli and Daman and Diu" },
  { code: "DL", name: "Delhi" },
  { code: "GA", name: "Goa" },
  { code: "GJ", name: "Gujarat" },
  { code: "HR", name: "Haryana" },
  { code: "HP", name: "Himachal Pradesh" },
  { code: "JK", name: "Jammu and Kashmir" },
  { code: "JH", name: "Jharkhand" },
  { code: "KA", name: "Karnataka" },
  { code: "KL", name: "Kerala" },
  { code: "LA", name: "Ladakh" },
  { code: "LD", name: "Lakshadweep" },
  { code: "MP", name: "Madhya Pradesh" },
  { code: "MH", name: "Maharashtra" },
  { code: "MN", name: "Manipur" },
  { code: "ML", name: "Meghalaya" },
  { code: "MZ", name: "Mizoram" },
  { code: "NL", name: "Nagaland" },
  { code: "OR", name: "Odisha" },
  { code: "PY", name: "Puducherry" },
  { code: "PB", name: "Punjab" },
  { code: "RJ", name: "Rajasthan" },
  { code: "SK", name: "Sikkim" },
  { code: "TN", name: "Tamil Nadu" },
  { code: "TG", name: "Telangana" },
  { code: "TR", name: "Tripura" },
  { code: "UP", name: "Uttar Pradesh" },
  { code: "UT", name: "Uttarakhand" },
  { code: "WB", name: "West Bengal" },
];

export async function fetchPublicPricingCatalog(): Promise<PublicCatalog> {
  const res = await apiFetch<{ data: PublicCatalog }>("/api/auth/public/pricing-catalog");
  return res.data;
}

export async function redeemWorkspacePromotion(
  workspaceId: string,
  promotionCode: string,
  planCode?: PlanCode,
): Promise<{ promotion: WorkspaceSubscriptionRecord["promotion"]; remainingSlots: number }> {
  const res = await apiFetch<{
    data: { promotion: WorkspaceSubscriptionRecord["promotion"]; remainingSlots: number };
  }>(`/api/auth/workspaces/${workspaceId}/subscription/promotions/redeem`, {
    method: "POST",
    body: JSON.stringify({ promotionCode, planCode }),
  });
  return res.data;
}

export async function manageWorkspaceAddon(
  workspaceId: string,
  payload: { addonCode: string; quantity?: number; action?: "attach" | "cancel" },
): Promise<EffectiveSubscriptionState> {
  const res = await apiFetch<{ data: EffectiveSubscriptionState }>(
    `/api/auth/workspaces/${workspaceId}/subscription/addons`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
  return res.data;
}

export async function fetchInvoiceDocument(
  workspaceId: string,
  invoiceId: string,
): Promise<BillingInvoice> {
  const res = await apiFetch<{ invoice: BillingInvoice }>(
    `/api/auth/workspaces/${workspaceId}/billing/invoices/${invoiceId}`,
  );
  return res.invoice;
}
