import { apiFetch } from "@/lib/api";
export {
  CUSTOMER_SERVICE_WINDOW_MS,
  getMessageDeliveryInfo,
  isMessagingWindowOpenFromMessages,
  extractTemplateVariables,
  renderTemplatePreviewText,
  validateTemplateDraft,
} from "./whatsapp-helpers";

export interface WhatsAppProviderCapabilities {
  provider: "meta" | "twilio";
  label: string;
  textMessaging: boolean;
  templateMessaging: boolean;
  templateCreate: boolean;
  templateEdit: boolean;
  templateDelete: boolean;
  templateSync: boolean;
  mediaMessaging: boolean;
  embeddedSignup: boolean;
  sandboxOnly: boolean;
}

export interface WhatsAppAccountSummary {
  id: string;
  workspaceId: string;
  provider?: "meta" | "twilio";
  isSandbox?: boolean;
  wabaId: string;
  phoneNumberId: string;
  senderAddress?: string;
  businessId?: string;
  displayPhoneNumber?: string;
  verifiedName?: string;
  qualityRating?: string;
  messagingLimitTier?: string | null;
  nameStatus?: string | null;
  codeVerificationStatus?: string | null;
  accountReviewStatus?: string | null;
  disconnectedAt?: string | null;
  isDefault: boolean;
  status: "active" | "disconnected" | "error";
  healthStatus: "unknown" | "healthy" | "degraded" | "invalid_token";
  lastHealthCheckAt?: string | null;
  lastError?: string | null;
  capabilities?: WhatsAppProviderCapabilities;
}

export interface WhatsAppTemplateButton {
  type: "QUICK_REPLY" | "URL" | "PHONE_NUMBER" | string;
  text: string;
  url?: string;
  phone_number?: string;
  example?: string[];
}

export interface WhatsAppTemplateComponent {
  type: "HEADER" | "BODY" | "FOOTER" | "BUTTONS" | string;
  format?: "TEXT" | "IMAGE" | "VIDEO" | "DOCUMENT" | string;
  text?: string;
  example?: {
    header_text?: string[];
    header_handle?: string[];
    body_text?: string[][];
    [key: string]: unknown;
  };
  buttons?: WhatsAppTemplateButton[];
}

export interface WhatsAppTemplateRecord {
  _id: string;
  workspaceId?: string;
  wabaId: string;
  externalId?: string;
  name: string;
  language: string;
  category: string;
  subCategory?: string;
  status: string;
  rejectedReason?: string;
  qualityScore?: string;
  parameterFormat?: string;
  components: WhatsAppTemplateComponent[];
  lastSubmittedAt?: string;
  lastSyncedAt?: string;
  updatedAt?: string;
}

export async function fetchWhatsAppAccounts(
  includeDisconnected = false,
): Promise<WhatsAppAccountSummary[]> {
  const qs = includeDisconnected ? "?includeDisconnected=true" : "";
  const res = await apiFetch<{ accounts?: WhatsAppAccountSummary[] }>(
    `/api/auth/whatsapp/accounts${qs}`,
  );
  return Array.isArray(res?.accounts) ? res.accounts : [];
}

export async function syncAllWhatsAppAccounts(): Promise<WhatsAppAccountSummary[]> {
  const res = await apiFetch<{ accounts?: WhatsAppAccountSummary[] }>(
    "/api/auth/whatsapp/accounts/sync",
    { method: "POST" },
  );
  return Array.isArray(res?.accounts) ? res.accounts : [];
}

export async function startWhatsAppEmbeddedSignup(redirectUri: string) {
  const qs = new URLSearchParams({ redirectUri });
  return apiFetch<{ authUrl: string; state: string }>(
    `/api/auth/whatsapp/embedded-signup/start?${qs.toString()}`,
  );
}

export async function completeWhatsAppEmbeddedSignup(payload: {
  code: string;
  state: string;
  wabaId?: string;
  phoneNumberId?: string;
  businessId?: string;
  redirectUri?: string;
}) {
  return apiFetch<{ accounts: WhatsAppAccountSummary[] }>(
    "/api/auth/whatsapp/embedded-signup/complete",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
}

export async function connectTwilioByocAccount(payload: {
  accountSid: string;
  authToken: string;
  senderNumber?: string;
  friendlyName?: string;
  isSandbox?: boolean;
}) {
  return apiFetch<{ accounts: WhatsAppAccountSummary[] }>(
    "/api/auth/whatsapp/twilio/connect",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
}

export async function checkWhatsAppAccountHealth(accountId: string) {
  return apiFetch<{ account: WhatsAppAccountSummary }>(
    `/api/auth/whatsapp/accounts/${accountId}/health`,
    { method: "POST" },
  );
}

export async function setDefaultWhatsAppAccount(accountId: string) {
  return apiFetch<{ account: WhatsAppAccountSummary }>(
    `/api/auth/whatsapp/accounts/${accountId}/default`,
    { method: "PATCH" },
  );
}

export async function disconnectWhatsAppAccount(accountId: string) {
  return apiFetch<{ success: boolean }>(`/api/auth/whatsapp/accounts/${accountId}`, {
    method: "DELETE",
  });
}

export async function fetchWorkspaceTemplates(params?: {
  search?: string;
  category?: string;
  status?: string;
  language?: string;
  wabaId?: string;
  sync?: boolean;
}) {
  const qs = new URLSearchParams();
  if (params?.search) qs.set("search", params.search);
  if (params?.category && params.category !== "all") qs.set("category", params.category);
  if (params?.status && params.status !== "all") qs.set("status", params.status);
  if (params?.language && params.language !== "all") qs.set("language", params.language);
  if (params?.wabaId && params.wabaId !== "all") qs.set("wabaId", params.wabaId);
  if (params?.sync) qs.set("sync", "true");
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return apiFetch<{ data: WhatsAppTemplateRecord[]; accounts: WhatsAppAccountSummary[] }>(
    `/api/auth/whatsapp/templates${suffix}`,
  );
}

export async function createWorkspaceTemplate(payload: {
  wabaId?: string;
  name: string;
  category: string;
  language: string;
  components: WhatsAppTemplateComponent[];
}) {
  return apiFetch<{ data: WhatsAppTemplateRecord }>("/api/auth/whatsapp/templates", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateWorkspaceTemplate(
  templateId: string,
  payload: {
    category?: string;
    components: WhatsAppTemplateComponent[];
  },
) {
  return apiFetch<{ data: WhatsAppTemplateRecord }>(
    `/api/auth/whatsapp/templates/${templateId}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
  );
}

export async function deleteWorkspaceTemplate(templateId: string) {
  return apiFetch<{ success: boolean; id: string }>(
    `/api/auth/whatsapp/templates/${templateId}`,
    { method: "DELETE" },
  );
}

export async function syncWorkspaceTemplates(wabaId?: string) {
  return apiFetch<{ count: number; data: WhatsAppTemplateRecord[] }>(
    "/api/auth/whatsapp/templates/sync",
    {
      method: "POST",
      body: JSON.stringify(wabaId ? { wabaId } : {}),
    },
  );
}
