import { apiFetch } from "@/lib/api";

export type CampaignStatus =
  | "draft"
  | "scheduled"
  | "queued"
  | "running"
  | "paused"
  | "completed"
  | "cancelled"
  | "failed";

export type CampaignRecipientStatus =
  | "queued"
  | "processing"
  | "submitted"
  | "sent"
  | "delivered"
  | "read"
  | "failed"
  | "skipped"
  | "cancelled";

export type CampaignAudienceMode =
  | "all_contacts"
  | "contacts"
  | "tags"
  | "segment"
  | "manual";

export type VariableMappingSource =
  | "static"
  | "contact_name"
  | "contact_phone"
  | "contact_email"
  | "custom_field";

export interface CampaignVariableMapping {
  index: number;
  source: VariableMappingSource;
  value: string;
  fallback: string;
}

export interface CampaignManualRecipient {
  phone: string;
  name?: string;
  variables?: Record<string, string>;
}

export interface CampaignStats {
  total: number;
  queued: number;
  submitted: number;
  sent: number;
  delivered: number;
  read: number;
  failed: number;
  skipped: number;
}

export interface CampaignRecord {
  _id: string;
  workspaceId: string;
  createdByUserId: string;
  name: string;
  description?: string;
  status: CampaignStatus;
  provider: "meta" | "twilio";
  phoneNumberId: string;
  templateName: string;
  templateLanguage: string;
  variableMappings: CampaignVariableMapping[];
  audience: {
    mode: CampaignAudienceMode;
    contactIds?: string[];
    tags?: string[];
    segmentId?: string | null;
    manualRecipients?: CampaignManualRecipient[];
    snapshotAt?: string | null;
    totalResolved?: number;
  };
  schedule: {
    type: "immediate" | "scheduled";
    scheduledAt?: string | null;
    timezone?: string;
  };
  rateLimitPerMinute: number;
  concurrency: number;
  stats: CampaignStats;
  startedAt?: string | null;
  pausedAt?: string | null;
  completedAt?: string | null;
  cancelledAt?: string | null;
  failureReason?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignRecipientRecord {
  _id: string;
  workspaceId: string;
  campaignId: string;
  contactId?: string | null;
  phoneNumber: string;
  name: string;
  resolvedVariables: string[];
  status: CampaignRecipientStatus;
  skipReason?: string | null;
  externalMessageId?: string | null;
  attempts: number;
  errorCode?: string | null;
  errorMessage?: string | null;
  ambiguousFailure?: boolean;
  queuedAt?: string | null;
  submittedAt?: string | null;
  sentAt?: string | null;
  deliveredAt?: string | null;
  readAt?: string | null;
  failedAt?: string | null;
  createdAt: string;
}

export interface CampaignPreviewResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  counts: {
    totalInput: number;
    eligible: number;
    optedOut: number;
    blocked: number;
    invalidPhone: number;
    duplicates: number;
  };
  sample: Array<{
    phoneNumber: string;
    name: string;
    resolvedVariables: string[];
  }>;
}

export interface CampaignAnalyticsResult {
  campaignId: string;
  status: CampaignStatus;
  stats: CampaignStats;
  rates: {
    deliveryRate: number;
    readRate: number;
  };
  skipBreakdown: Array<{ reason: string; count: number }>;
}

export interface CampaignPayload {
  name: string;
  description?: string;
  provider: "meta" | "twilio";
  phoneNumberId: string;
  templateName: string;
  templateLanguage?: string;
  variableMappings?: CampaignVariableMapping[];
  audience: {
    mode: CampaignAudienceMode;
    contactIds?: string[];
    tags?: string[];
    segmentId?: string | null;
    manualRecipients?: CampaignManualRecipient[];
  };
  schedule?: {
    type: "immediate" | "scheduled";
    scheduledAt?: string | null;
    timezone?: string;
  };
  rateLimitPerMinute?: number;
  concurrency?: number;
}

export async function listCampaigns(params?: {
  page?: number;
  limit?: number;
  status?: string;
  search?: string;
}): Promise<{
  data: CampaignRecord[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.status && params.status !== "all") qs.set("status", params.status);
  if (params?.search) qs.set("search", params.search);
  const query = qs.toString() ? `?${qs.toString()}` : "";
  const res = await apiFetch<{
    data: CampaignRecord[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }>(`/api/auth/campaigns${query}`);
  return {
    data: Array.isArray(res?.data) ? res.data : [],
    pagination: res?.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 },
  };
}

export async function getCampaign(id: string): Promise<CampaignRecord> {
  const res = await apiFetch<{ data: CampaignRecord }>(`/api/auth/campaigns/${id}`);
  return res.data;
}

export async function createCampaign(payload: CampaignPayload): Promise<CampaignRecord> {
  const res = await apiFetch<{ data: CampaignRecord }>("/api/auth/campaigns", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateCampaign(
  id: string,
  payload: Partial<CampaignPayload>,
): Promise<CampaignRecord> {
  const res = await apiFetch<{ data: CampaignRecord }>(`/api/auth/campaigns/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function deleteCampaign(id: string): Promise<void> {
  await apiFetch(`/api/auth/campaigns/${id}`, { method: "DELETE" });
}

export async function previewCampaign(id: string): Promise<CampaignPreviewResult> {
  const res = await apiFetch<{ data: CampaignPreviewResult }>(
    `/api/auth/campaigns/${id}/preview`,
    { method: "POST" },
  );
  return res.data;
}

export async function scheduleCampaign(
  id: string,
  options: { immediate?: boolean; scheduledAt?: string; timezone?: string },
): Promise<CampaignRecord> {
  const res = await apiFetch<{ data: CampaignRecord }>(
    `/api/auth/campaigns/${id}/schedule`,
    {
      method: "POST",
      body: JSON.stringify(options),
    },
  );
  return res.data;
}

export async function launchCampaign(id: string): Promise<CampaignRecord> {
  const res = await apiFetch<{ data: CampaignRecord }>(
    `/api/auth/campaigns/${id}/launch`,
    { method: "POST" },
  );
  return res.data;
}

export async function pauseCampaign(id: string): Promise<CampaignRecord> {
  const res = await apiFetch<{ data: CampaignRecord }>(
    `/api/auth/campaigns/${id}/pause`,
    { method: "POST" },
  );
  return res.data;
}

export async function resumeCampaign(id: string): Promise<CampaignRecord> {
  const res = await apiFetch<{ data: CampaignRecord }>(
    `/api/auth/campaigns/${id}/resume`,
    { method: "POST" },
  );
  return res.data;
}

export async function cancelCampaign(id: string): Promise<CampaignRecord> {
  const res = await apiFetch<{ data: CampaignRecord }>(
    `/api/auth/campaigns/${id}/cancel`,
    { method: "POST" },
  );
  return res.data;
}

export async function duplicateCampaignToDraft(source: CampaignRecord): Promise<CampaignRecord> {
  return createCampaign({
    name: `${source.name} (Copy)`,
    description: source.description || "",
    provider: source.provider,
    phoneNumberId: source.phoneNumberId,
    templateName: source.templateName,
    templateLanguage: source.templateLanguage || "en_US",
    variableMappings: source.variableMappings || [],
    audience: {
      mode: source.audience?.mode || "all_contacts",
      contactIds: source.audience?.contactIds || [],
      tags: source.audience?.tags || [],
      segmentId: source.audience?.segmentId || null,
      manualRecipients: source.audience?.manualRecipients || [],
    },
    rateLimitPerMinute: source.rateLimitPerMinute || 60,
    concurrency: source.concurrency || 3,
  });
}

export async function getCampaignRecipients(
  id: string,
  params?: { page?: number; limit?: number; status?: string; search?: string },
): Promise<{
  data: CampaignRecipientRecord[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.status && params.status !== "all") qs.set("status", params.status);
  if (params?.search) qs.set("search", params.search);
  const query = qs.toString() ? `?${qs.toString()}` : "";
  const res = await apiFetch<{
    data: CampaignRecipientRecord[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }>(`/api/auth/campaigns/${id}/recipients${query}`);
  return {
    data: Array.isArray(res?.data) ? res.data : [],
    pagination: res?.pagination || { page: 1, limit: 25, total: 0, totalPages: 1 },
  };
}

export async function getCampaignAnalytics(id: string): Promise<CampaignAnalyticsResult> {
  const res = await apiFetch<{ data: CampaignAnalyticsResult }>(
    `/api/auth/campaigns/${id}/analytics`,
  );
  return res.data;
}

export function exportRecipientsCsv(
  campaignName: string,
  recipients: CampaignRecipientRecord[],
): void {
  const escapeCsv = (val: unknown) => {
    const str = String(val ?? "");
    return `"${str.replace(/"/g, '""')}"`;
  };
  const headers = [
    "Name",
    "Phone Number",
    "Status",
    "Skip Reason",
    "External Message ID",
    "Attempts",
    "Error Code",
    "Error Message",
    "Sent At",
    "Delivered At",
    "Read At",
    "Failed At",
  ];
  const rows = recipients.map((r) =>
    [
      r.name,
      r.phoneNumber,
      r.status,
      r.skipReason || "",
      r.externalMessageId || "",
      r.attempts,
      r.errorCode || "",
      r.errorMessage || "",
      r.sentAt || "",
      r.deliveredAt || "",
      r.readAt || "",
      r.failedAt || "",
    ]
      .map(escapeCsv)
      .join(","),
  );
  const csv = [headers.join(","), ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${campaignName.replace(/[^a-z0-9-_]+/gi, "_").toLowerCase()}_recipients.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
