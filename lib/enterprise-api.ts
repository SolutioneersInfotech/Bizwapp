import { apiFetch } from "@/lib/api";

export interface PermissionCatalogResponse {
  permissions: string[];
  builtInRoles: Record<string, string[]>;
  effectiveRole: string;
  effectivePermissions: string[];
}

export interface CustomRoleSummary {
  _id: string;
  id?: string;
  name: string;
  description?: string;
  permissions: string[];
  createdAt?: string;
}

export interface TeamSummary {
  _id: string;
  id?: string;
  name: string;
  description?: string;
  memberUserIds: string[];
  managerUserIds: string[];
  createdAt?: string;
}

export interface AuditLogEntry {
  _id: string;
  actorUserId?: string;
  actorEmail?: string;
  action: string;
  targetType?: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface WorkspaceApiKeySummary {
  _id: string;
  id?: string;
  name: string;
  keyPrefix: string;
  scopes: string[];
  status?: "active" | "revoked" | "rotated";
  expiresAt?: string | null;
  revokedAt?: string | null;
  lastUsedAt?: string | null;
  createdAt: string;
}

export type AgentAvailability = "online" | "away" | "offline";

export interface AgentPresenceSummary {
  userId: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  availability: AgentAvailability;
  maxConcurrentChats: number;
  activeChatCount: number;
  lastSeenAt?: string | null;
}

export interface RoutingRuleSummary {
  _id: string;
  name: string;
  enabled: boolean;
  priority: number;
  strategy: "manual" | "round_robin" | "least_load" | "priority";
  conditions?: {
    phoneNumberIds?: string[];
    tags?: string[];
    keywords?: string[];
  };
  targetTeamId?: string | null;
  targetAgentUserIds?: string[];
  createdAt?: string;
}

export interface SlaPolicySummary {
  _id: string;
  name: string;
  enabled: boolean;
  isDefault?: boolean;
  firstResponseMinutes: number;
  resolutionMinutes: number;
  timezone?: string;
  businessHoursOnly?: boolean;
  businessHours?: Record<string, { enabled: boolean; start: string; end: string }>;
  holidays?: string[];
  escalateToUserIds?: string[];
}

export interface RoutingPerformanceResponse {
  summary: {
    totalAssigned: number;
    totalResolved: number;
    avgFirstResponseMinutes: number | null;
    avgResolutionMinutes: number | null;
    slaBreachedCount: number;
    slaComplianceRate: number | null;
  };
  agents: Array<{
    userId: string;
    name: string;
    email?: string;
    availability: AgentAvailability;
    activeChats: number;
    maxConcurrentChats: number;
    assignedCount: number;
    resolvedCount: number;
    avgFirstResponseMinutes: number | null;
    avgResolutionMinutes: number | null;
    slaBreachedCount: number;
  }>;
}

export interface SavedReplySummary {
  _id: string;
  title: string;
  shortcut: string;
  body: string;
  visibility: "personal" | "team";
  teamId?: string | null;
  createdByUserId: string;
  createdAt?: string;
}

export type CustomFieldType = "text" | "number" | "date" | "boolean" | "select";

export interface CustomFieldDefinitionSummary {
  _id: string;
  key: string;
  label: string;
  fieldType: CustomFieldType;
  options: string[];
  required: boolean;
  createdAt?: string;
}

// Permissions & Roles
export async function fetchWorkspacePermissions(workspaceId: string): Promise<PermissionCatalogResponse> {
  const res = await apiFetch<{ data: PermissionCatalogResponse }>(`/api/auth/workspaces/${workspaceId}/permissions`);
  return res.data;
}

export async function fetchWorkspaceRoles(workspaceId: string): Promise<{ builtIn: Record<string, string[]>; custom: CustomRoleSummary[] }> {
  const res = await apiFetch<{ data: { builtIn: Record<string, string[]>; custom: CustomRoleSummary[] } }>(
    `/api/auth/workspaces/${workspaceId}/roles`,
  );
  return res.data;
}

export async function createCustomRole(
  workspaceId: string,
  payload: { name: string; description?: string; permissions: string[] },
): Promise<CustomRoleSummary> {
  const res = await apiFetch<{ data: CustomRoleSummary }>(`/api/auth/workspaces/${workspaceId}/roles`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateCustomRole(
  workspaceId: string,
  roleId: string,
  payload: { name?: string; description?: string; permissions?: string[] },
): Promise<CustomRoleSummary> {
  const res = await apiFetch<{ data: CustomRoleSummary }>(`/api/auth/workspaces/${workspaceId}/roles/${roleId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function deleteCustomRole(workspaceId: string, roleId: string): Promise<void> {
  await apiFetch(`/api/auth/workspaces/${workspaceId}/roles/${roleId}`, { method: "DELETE" });
}

// Members & Teams
export async function updateMemberStatus(
  workspaceId: string,
  memberId: string,
  status: "active" | "inactive",
): Promise<void> {
  await apiFetch(`/api/auth/workspaces/${workspaceId}/members/${memberId}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export async function resendWorkspaceInvitation(workspaceId: string, invitationId: string): Promise<void> {
  await apiFetch(`/api/auth/workspaces/${workspaceId}/invitations/${invitationId}/resend`, {
    method: "POST",
  });
}

export async function revokeWorkspaceInvitation(workspaceId: string, invitationId: string): Promise<void> {
  await apiFetch(`/api/auth/workspaces/${workspaceId}/invitations/${invitationId}`, {
    method: "DELETE",
  });
}

export async function fetchWorkspaceTeams(workspaceId: string): Promise<TeamSummary[]> {
  const res = await apiFetch<{ data: TeamSummary[] }>(`/api/auth/workspaces/${workspaceId}/teams`);
  return res.data || [];
}

export async function createWorkspaceTeam(
  workspaceId: string,
  payload: { name: string; description?: string; memberUserIds?: string[]; managerUserIds?: string[] },
): Promise<TeamSummary> {
  const res = await apiFetch<{ data: TeamSummary }>(`/api/auth/workspaces/${workspaceId}/teams`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateWorkspaceTeam(
  workspaceId: string,
  teamId: string,
  payload: { name?: string; description?: string; memberUserIds?: string[]; managerUserIds?: string[] },
): Promise<TeamSummary> {
  const res = await apiFetch<{ data: TeamSummary }>(`/api/auth/workspaces/${workspaceId}/teams/${teamId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function deleteWorkspaceTeam(workspaceId: string, teamId: string): Promise<void> {
  await apiFetch(`/api/auth/workspaces/${workspaceId}/teams/${teamId}`, { method: "DELETE" });
}

// Audit Logs & API Keys
export async function fetchAuditLogs(
  workspaceId: string,
  params?: { page?: number; limit?: number; action?: string },
): Promise<{ logs: AuditLogEntry[]; total: number; page: number; pages: number }> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.action) qs.set("action", params.action);
  const query = qs.toString() ? `?${qs.toString()}` : "";
  const res = await apiFetch<{ data: { logs: AuditLogEntry[]; total: number; page: number; pages: number } }>(
    `/api/auth/workspaces/${workspaceId}/audit-logs${query}`,
  );
  return res.data;
}

export async function fetchWorkspaceApiKeys(workspaceId: string): Promise<WorkspaceApiKeySummary[]> {
  const res = await apiFetch<{ data: WorkspaceApiKeySummary[] }>(`/api/auth/workspaces/${workspaceId}/api-keys`);
  return res.data || [];
}

export async function createWorkspaceApiKey(
  workspaceId: string,
  payload: { name: string; scopes: string[]; expiresInDays?: number },
): Promise<{ key: WorkspaceApiKeySummary; plaintextKey: string }> {
  const res = await apiFetch<{ data: WorkspaceApiKeySummary; apiKey: string }>(
    `/api/auth/workspaces/${workspaceId}/api-keys`,
    { method: "POST", body: JSON.stringify(payload) },
  );
  return { key: res.data, plaintextKey: res.apiKey };
}

export async function rotateWorkspaceApiKey(
  workspaceId: string,
  keyId: string,
): Promise<{ key: WorkspaceApiKeySummary; plaintextKey: string }> {
  const res = await apiFetch<{ data: WorkspaceApiKeySummary; apiKey: string }>(
    `/api/auth/workspaces/${workspaceId}/api-keys/${keyId}/rotate`,
    { method: "POST" },
  );
  return { key: res.data, plaintextKey: res.apiKey };
}

export async function revokeWorkspaceApiKey(workspaceId: string, keyId: string): Promise<void> {
  await apiFetch(`/api/auth/workspaces/${workspaceId}/api-keys/${keyId}`, { method: "DELETE" });
}

// Presence, Routing & SLA
export async function fetchWorkspacePresence(workspaceId: string): Promise<AgentPresenceSummary[]> {
  const res = await apiFetch<{ data: AgentPresenceSummary[] }>(`/api/auth/workspaces/${workspaceId}/presence`);
  return res.data || [];
}

export async function updateMyPresence(
  workspaceId: string,
  payload: { availability: AgentAvailability; maxConcurrentChats?: number },
): Promise<AgentPresenceSummary> {
  const res = await apiFetch<{ data: AgentPresenceSummary }>(`/api/auth/workspaces/${workspaceId}/presence/me`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function fetchRoutingRules(workspaceId: string): Promise<RoutingRuleSummary[]> {
  const res = await apiFetch<{ data: RoutingRuleSummary[] }>(`/api/auth/workspaces/${workspaceId}/routing-rules`);
  return res.data || [];
}

export async function createRoutingRule(
  workspaceId: string,
  payload: Partial<RoutingRuleSummary>,
): Promise<RoutingRuleSummary> {
  const res = await apiFetch<{ data: RoutingRuleSummary }>(`/api/auth/workspaces/${workspaceId}/routing-rules`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateRoutingRule(
  workspaceId: string,
  ruleId: string,
  payload: Partial<RoutingRuleSummary>,
): Promise<RoutingRuleSummary> {
  const res = await apiFetch<{ data: RoutingRuleSummary }>(
    `/api/auth/workspaces/${workspaceId}/routing-rules/${ruleId}`,
    { method: "PATCH", body: JSON.stringify(payload) },
  );
  return res.data;
}

export async function deleteRoutingRule(workspaceId: string, ruleId: string): Promise<void> {
  await apiFetch(`/api/auth/workspaces/${workspaceId}/routing-rules/${ruleId}`, { method: "DELETE" });
}

export async function fetchSlaPolicies(workspaceId: string): Promise<SlaPolicySummary[]> {
  const res = await apiFetch<{ data: SlaPolicySummary[] }>(`/api/auth/workspaces/${workspaceId}/sla-policies`);
  return res.data || [];
}

export async function createSlaPolicy(
  workspaceId: string,
  payload: Partial<SlaPolicySummary>,
): Promise<SlaPolicySummary> {
  const res = await apiFetch<{ data: SlaPolicySummary }>(`/api/auth/workspaces/${workspaceId}/sla-policies`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateSlaPolicy(
  workspaceId: string,
  policyId: string,
  payload: Partial<SlaPolicySummary>,
): Promise<SlaPolicySummary> {
  const res = await apiFetch<{ data: SlaPolicySummary }>(
    `/api/auth/workspaces/${workspaceId}/sla-policies/${policyId}`,
    { method: "PATCH", body: JSON.stringify(payload) },
  );
  return res.data;
}

export async function deleteSlaPolicy(workspaceId: string, policyId: string): Promise<void> {
  await apiFetch(`/api/auth/workspaces/${workspaceId}/sla-policies/${policyId}`, { method: "DELETE" });
}

export async function fetchRoutingPerformance(
  workspaceId: string,
  params?: { from?: string; to?: string },
): Promise<RoutingPerformanceResponse> {
  const qs = new URLSearchParams();
  if (params?.from) qs.set("from", params.from);
  if (params?.to) qs.set("to", params.to);
  const query = qs.toString() ? `?${qs.toString()}` : "";
  const res = await apiFetch<{ data: RoutingPerformanceResponse }>(
    `/api/auth/workspaces/${workspaceId}/routing/performance${query}`,
  );
  return res.data;
}

// Saved Replies
export async function fetchSavedReplies(workspaceId: string): Promise<SavedReplySummary[]> {
  const res = await apiFetch<{ data: SavedReplySummary[] }>(`/api/auth/workspaces/${workspaceId}/saved-replies`);
  return res.data || [];
}

export async function createSavedReply(
  workspaceId: string,
  payload: { title: string; shortcut: string; body: string; visibility?: "personal" | "team"; teamId?: string | null },
): Promise<SavedReplySummary> {
  const res = await apiFetch<{ data: SavedReplySummary }>(`/api/auth/workspaces/${workspaceId}/saved-replies`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateSavedReply(
  workspaceId: string,
  replyId: string,
  payload: Partial<{ title: string; shortcut: string; body: string; visibility: "personal" | "team"; teamId: string | null }>,
): Promise<SavedReplySummary> {
  const res = await apiFetch<{ data: SavedReplySummary }>(
    `/api/auth/workspaces/${workspaceId}/saved-replies/${replyId}`,
    { method: "PATCH", body: JSON.stringify(payload) },
  );
  return res.data;
}

export async function deleteSavedReply(workspaceId: string, replyId: string): Promise<void> {
  await apiFetch(`/api/auth/workspaces/${workspaceId}/saved-replies/${replyId}`, { method: "DELETE" });
}

// Custom Contact Fields
export async function fetchCustomFields(workspaceId: string): Promise<CustomFieldDefinitionSummary[]> {
  const res = await apiFetch<{ data: CustomFieldDefinitionSummary[] }>(
    `/api/auth/workspaces/${workspaceId}/custom-fields`,
  );
  return res.data || [];
}

export async function createCustomField(
  workspaceId: string,
  payload: { key: string; label: string; fieldType: CustomFieldType; options?: string[]; required?: boolean },
): Promise<CustomFieldDefinitionSummary> {
  const res = await apiFetch<{ data: CustomFieldDefinitionSummary }>(
    `/api/auth/workspaces/${workspaceId}/custom-fields`,
    { method: "POST", body: JSON.stringify(payload) },
  );
  return res.data;
}

export async function updateCustomField(
  workspaceId: string,
  fieldId: string,
  payload: Partial<{ label: string; fieldType: CustomFieldType; options: string[]; required: boolean }>,
): Promise<CustomFieldDefinitionSummary> {
  const res = await apiFetch<{ data: CustomFieldDefinitionSummary }>(
    `/api/auth/workspaces/${workspaceId}/custom-fields/${fieldId}`,
    { method: "PATCH", body: JSON.stringify(payload) },
  );
  return res.data;
}

export async function deleteCustomField(workspaceId: string, fieldId: string): Promise<void> {
  await apiFetch(`/api/auth/workspaces/${workspaceId}/custom-fields/${fieldId}`, { method: "DELETE" });
}
