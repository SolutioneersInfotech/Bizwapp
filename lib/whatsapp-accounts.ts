import { apiFetch } from "@/lib/api";
export {
  CUSTOMER_SERVICE_WINDOW_MS,
  getMessageDeliveryInfo,
  isMessagingWindowOpenFromMessages,
} from "./whatsapp-helpers";

export interface WhatsAppAccountSummary {
  id: string;
  workspaceId: string;
  wabaId: string;
  phoneNumberId: string;
  businessId?: string;
  displayPhoneNumber?: string;
  verifiedName?: string;
  qualityRating?: string;
  isDefault: boolean;
  status: "active" | "disconnected" | "error";
  healthStatus: "unknown" | "healthy" | "degraded" | "invalid_token";
  lastHealthCheckAt?: string | null;
  lastError?: string | null;
}

export async function fetchWhatsAppAccounts(): Promise<WhatsAppAccountSummary[]> {
  const res = await apiFetch<{ accounts?: WhatsAppAccountSummary[] }>("/api/auth/whatsapp/accounts");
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

export async function syncWorkspaceTemplates(wabaId?: string) {
  return apiFetch<{ count: number; data: any[] }>("/api/auth/whatsapp/templates/sync", {
    method: "POST",
    body: JSON.stringify(wabaId ? { wabaId } : {}),
  });
}
