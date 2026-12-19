import { apiFetch } from "@/lib/api";

export type WorkflowStatus = "draft" | "published" | "paused" | "archived";
export type WorkflowTriggerType =
  | "contact_created"
  | "contact_updated"
  | "tag_added"
  | "tag_removed"
  | "inbound_message"
  | "google_sheet_row"
  | "schedule"
  | "webhook";

export type WorkflowNodeType = "trigger" | "condition" | "delay" | "action";

export interface WorkflowNodeRecord {
  id: string;
  type: WorkflowNodeType;
  label: string;
  position: { x: number; y: number };
  data: Record<string, any>;
}

export interface WorkflowEdgeRecord {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string | null;
  label?: string;
}

export interface WorkflowRecord {
  _id: string;
  workspaceId: string;
  createdByUserId: string;
  name: string;
  description?: string;
  status: WorkflowStatus;
  version: number;
  triggerType: WorkflowTriggerType;
  triggerConfig?: Record<string, any>;
  provider: "meta" | "twilio";
  phoneNumberId?: string;
  nodes: WorkflowNodeRecord[];
  edges: WorkflowEdgeRecord[];
  publishedSnapshot?: {
    version: number;
    publishedAt: string;
  } | null;
  stats?: {
    totalRuns: number;
    completedRuns: number;
    failedRuns: number;
    lastRunAt?: string | null;
  };
  createdAt: string;
  updatedAt: string;
}

export interface WorkflowBlueprint {
  key: string;
  name: string;
  description: string;
  triggerType: WorkflowTriggerType;
  triggerConfig: Record<string, any>;
  nodes: WorkflowNodeRecord[];
  edges: WorkflowEdgeRecord[];
}

export interface WorkflowExecutionRecord {
  _id: string;
  workspaceId: string;
  workflowId: string;
  workflowVersion: number;
  triggerType: string;
  triggerEventKey: string;
  phoneNumber?: string | null;
  status: "running" | "waiting" | "completed" | "failed" | "cancelled";
  stepsExecuted: number;
  history: Array<{
    nodeId: string;
    nodeType: string;
    label: string;
    status: "completed" | "failed" | "skipped" | "waiting";
    branch?: string | null;
    detail?: string;
    error?: string | null;
    executedAt: string;
  }>;
  nextRunAt?: string | null;
  errorMessage?: string | null;
  startedAt: string;
  completedAt?: string | null;
}

export async function listWorkflows(params?: {
  page?: number;
  limit?: number;
  status?: string;
  search?: string;
}): Promise<{
  data: WorkflowRecord[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.status && params.status !== "all") qs.set("status", params.status);
  if (params?.search) qs.set("search", params.search);
  const query = qs.toString() ? `?${qs.toString()}` : "";
  const res = await apiFetch<{
    data: WorkflowRecord[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }>(`/api/auth/workflows${query}`);
  return {
    data: Array.isArray(res?.data) ? res.data : [],
    pagination: res?.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 },
  };
}

export async function listWorkflowBlueprints(): Promise<WorkflowBlueprint[]> {
  const res = await apiFetch<{ data: WorkflowBlueprint[] }>("/api/auth/workflows/templates");
  return Array.isArray(res?.data) ? res.data : [];
}

export async function getWorkflow(id: string): Promise<WorkflowRecord> {
  const res = await apiFetch<{ data: WorkflowRecord }>(`/api/auth/workflows/${id}`);
  return res.data;
}

export async function createWorkflow(
  payload: Partial<WorkflowRecord> & { name: string },
): Promise<WorkflowRecord> {
  const res = await apiFetch<{ data: WorkflowRecord }>("/api/auth/workflows", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateWorkflow(
  id: string,
  payload: Partial<WorkflowRecord>,
): Promise<WorkflowRecord> {
  const res = await apiFetch<{ data: WorkflowRecord }>(`/api/auth/workflows/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function deleteWorkflow(id: string): Promise<void> {
  await apiFetch(`/api/auth/workflows/${id}`, { method: "DELETE" });
}

export async function validateWorkflow(
  id: string,
): Promise<{ valid: boolean; errors: string[]; warnings: string[] }> {
  const res = await apiFetch<{ data: { valid: boolean; errors: string[]; warnings: string[] } }>(
    `/api/auth/workflows/${id}/validate`,
    { method: "POST" },
  );
  return res.data;
}

export async function publishWorkflow(
  id: string,
): Promise<{ data: WorkflowRecord; webhookSecret?: string }> {
  return apiFetch<{ data: WorkflowRecord; webhookSecret?: string }>(
    `/api/auth/workflows/${id}/publish`,
    { method: "POST" },
  );
}

export async function pauseWorkflow(id: string): Promise<WorkflowRecord> {
  const res = await apiFetch<{ data: WorkflowRecord }>(`/api/auth/workflows/${id}/pause`, {
    method: "POST",
  });
  return res.data;
}

export async function archiveWorkflow(id: string): Promise<WorkflowRecord> {
  const res = await apiFetch<{ data: WorkflowRecord }>(`/api/auth/workflows/${id}/archive`, {
    method: "POST",
  });
  return res.data;
}

export async function dryRunWorkflow(
  id: string,
  sampleContext: Record<string, any>,
): Promise<{ valid: boolean; trace: Array<Record<string, any>>; error?: string }> {
  const res = await apiFetch<{
    data: { valid: boolean; trace: Array<Record<string, any>>; error?: string };
  }>(`/api/auth/workflows/${id}/dry-run`, {
    method: "POST",
    body: JSON.stringify({ sampleContext }),
  });
  return res.data;
}

export async function listWorkflowExecutions(
  workflowId: string,
  params?: { page?: number; limit?: number; status?: string },
): Promise<{
  data: WorkflowExecutionRecord[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.status && params.status !== "all") qs.set("status", params.status);
  const query = qs.toString() ? `?${qs.toString()}` : "";
  const res = await apiFetch<{
    data: WorkflowExecutionRecord[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }>(`/api/auth/workflows/${workflowId}/executions${query}`);
  return {
    data: Array.isArray(res?.data) ? res.data : [],
    pagination: res?.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 },
  };
}

export async function cancelWorkflowExecution(
  executionId: string,
): Promise<WorkflowExecutionRecord> {
  const res = await apiFetch<{ data: WorkflowExecutionRecord }>(
    `/api/auth/workflows/executions/${executionId}/cancel`,
    { method: "POST" },
  );
  return res.data;
}
