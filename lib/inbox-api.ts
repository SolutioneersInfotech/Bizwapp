import { apiFetch } from "@/lib/api";
import { deduplicateMessages } from "./inbox-helpers";

export { deduplicateMessages };

export interface InboxThreadSummary {
  _id: string;
  phoneNumber: string;
  name: string;
  lastMessage: string;
  lastTimestamp: string;
  unreadCount: number;
  unread: boolean;
  status: "open" | "resolved";
  assignedTo: string | null;
  assignedTeamId?: string | null;
  slaBreached?: boolean;
  sla?: {
    firstResponseDueAt?: string | null;
    resolutionDueAt?: string | null;
    firstResponseBreached?: boolean;
    resolutionBreached?: boolean;
  } | null;
  notesCount: number;
  contact: {
    _id: string;
    name: string;
    email?: string;
    tags: string[];
    status: string;
    whatsappOptIn?: { status: "opted_in" | "opted_out" | "unknown" };
  } | null;
}

export interface InboxNote {
  _id: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: string;
}

export interface InboxMessage {
  _id?: string;
  messageId?: string | null;
  clientMessageId?: string;
  phoneNumber: string;
  name?: string;
  message?: string;
  messageType?: "text" | "template" | "image" | "media";
  direction: "inbound" | "outbound";
  deliveryStatus?: string;
  errorMessage?: string;
  replyToMessageId?: string;
  timestamp: string;
  unread?: boolean;
}

export interface WorkspaceMemberItem {
  userId: string;
  firstName?: string;
  lastName?: string;
  email: string;
  role: string;
}

export async function fetchInboxThreads(filters: {
  status?: string;
  assignment?: string;
  teamId?: string;
  unreadOnly?: boolean;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<{
  success: boolean;
  threads: InboxThreadSummary[];
  pagination?: { page: number; limit: number; total: number; hasMore: boolean };
}> {
  const params = new URLSearchParams();
  if (filters.status && filters.status !== "all") params.set("status", filters.status);
  if (filters.assignment && filters.assignment !== "all") {
    params.set("assignment", filters.assignment);
  }
  if (filters.teamId && filters.teamId !== "all") {
    params.set("teamId", filters.teamId);
  }
  if (filters.unreadOnly) params.set("unreadOnly", "true");
  if (filters.search?.trim()) params.set("search", filters.search.trim());
  if (filters.page) params.set("page", String(filters.page));
  if (filters.limit) params.set("limit", String(filters.limit));
  return apiFetch(`/api/auth/inbox/threads?${params.toString()}`);
}

export async function fetchInboxThreadDetail(
  phoneNumber: string,
  page = 1,
  limit = 50
): Promise<{
  success: boolean;
  thread: {
    phoneNumber: string;
    status: "open" | "resolved";
    assignedTo: string | null;
    assignedTeamId?: string | null;
    sla?: InboxThreadSummary["sla"];
    internalNotes: InboxNote[];
  };
  contact: InboxThreadSummary["contact"] & { notes?: string; phone?: string } | null;
  messages: InboxMessage[];
  pagination: { page: number; limit: number; total: number; hasMore: boolean };
}> {
  return apiFetch(
    `/api/auth/inbox/threads/${encodeURIComponent(phoneNumber)}?page=${page}&limit=${limit}`
  );
}

export async function updateInboxThread(
  phoneNumber: string,
  payload: { status?: "open" | "resolved"; assignedTo?: string | null }
) {
  return apiFetch(`/api/auth/inbox/threads/${encodeURIComponent(phoneNumber)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function addThreadNote(phoneNumber: string, body: string) {
  return apiFetch(`/api/auth/inbox/threads/${encodeURIComponent(phoneNumber)}/notes`, {
    method: "POST",
    body: JSON.stringify({ body }),
  });
}

export async function retryInboxMessage(messageId: string) {
  return apiFetch<{ success: boolean; message: InboxMessage }>(
    `/api/auth/inbox/messages/${encodeURIComponent(messageId)}/retry`,
    { method: "POST" }
  );
}

export async function markThreadRead(phoneNumber: string) {
  return apiFetch("/api/auth/changeUnreadStatus", {
    method: "PUT",
    body: JSON.stringify({ phoneNumber }),
  });
}

export async function fetchWorkspaceMembersList(
  workspaceId: string
): Promise<WorkspaceMemberItem[]> {
  try {
    const res = await apiFetch<{ members?: WorkspaceMemberItem[] }>(
      `/api/auth/workspaces/${encodeURIComponent(workspaceId)}/members`
    );
    return Array.isArray(res?.members) ? res.members : [];
  } catch {
    return [];
  }
}
