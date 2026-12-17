import { apiFetch, backendApi } from "@/lib/api";

export type ContactStatus = "Active" | "Inactive" | "Blocked";
export type ConsentStatus = "opted_in" | "opted_out" | "unknown";

export interface ContactRecord {
  _id: string;
  name: string;
  initials?: string;
  email?: string;
  phone: string;
  normalizedPhone?: string;
  avatar?: string;
  tags: string[];
  customFields?: Record<string, string | number | boolean>;
  notes?: string;
  whatsappOptIn?: {
    status: ConsentStatus;
    updatedAt?: string;
    source?: string;
    reason?: string;
  };
  lastContact?: string;
  status: ContactStatus;
  createdAt?: string;
}

export interface ContactMessageRecord {
  _id: string;
  message?: string;
  direction: "inbound" | "outbound";
  deliveryStatus?: string;
  timestamp: string;
  messageType?: string;
}

export interface SegmentRecord {
  _id: string;
  name: string;
  description?: string;
  filters: {
    search?: string;
    status?: string;
    tags?: string[];
    consent?: string;
  };
}

export interface ContactsListResponse {
  success: boolean;
  contacts: ContactRecord[];
  availableTags: string[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ContactsQuery {
  userId: string;
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  tag?: string;
  consent?: string;
  sortBy?: "createdAt" | "name" | "status" | "lastContact";
  sortOrder?: "asc" | "desc";
}

export async function fetchContacts(query: ContactsQuery): Promise<ContactsListResponse> {
  const params = new URLSearchParams();
  if (query.page) params.set("page", String(query.page));
  if (query.limit) params.set("limit", String(query.limit));
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.status && query.status !== "all") params.set("status", query.status);
  if (query.tag && query.tag !== "all") params.set("tag", query.tag);
  if (query.consent && query.consent !== "all") params.set("consent", query.consent);
  if (query.sortBy) params.set("sortBy", query.sortBy);
  if (query.sortOrder) params.set("sortOrder", query.sortOrder);

  return apiFetch<ContactsListResponse>(
    `/api/auth/getContacts/${encodeURIComponent(query.userId)}?${params.toString()}`
  );
}

export async function fetchContactDetail(contactId: string): Promise<{
  success: boolean;
  contact: ContactRecord;
  recentMessages: ContactMessageRecord[];
}> {
  return apiFetch(`/api/auth/contacts/${encodeURIComponent(contactId)}`);
}

export async function createContact(
  userId: string,
  payload: {
    name: string;
    phone: string;
    email?: string;
    tags?: string[];
    status?: ContactStatus;
    optInStatus?: ConsentStatus;
    notes?: string;
    customFields?: Record<string, string>;
  }
) {
  return apiFetch(`/api/auth/addContact/${encodeURIComponent(userId)}`, {
    method: "POST",
    body: JSON.stringify([payload]),
  });
}

export async function updateContactById(
  contactId: string,
  payload: Partial<{
    name: string;
    phone: string;
    email: string;
    tags: string[];
    status: ContactStatus;
    notes: string;
    customFields: Record<string, string>;
  }>
) {
  return apiFetch(`/api/auth/updateContact/${encodeURIComponent(contactId)}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function deleteContactById(contactId: string) {
  return apiFetch(`/api/auth/deleteContact/${encodeURIComponent(contactId)}`, {
    method: "DELETE",
  });
}

export async function bulkDeleteContacts(contactIds: string[]) {
  const res = await backendApi.delete("/api/auth/delete-multiple-contacts", {
    data: { contactIds },
  });
  return res.data;
}

export async function bulkUpdateContactTags(payload: {
  contactIds: string[];
  addTags?: string[];
  removeTags?: string[];
}) {
  return apiFetch("/api/auth/contacts/bulk-tags", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function bulkUpdateContactStatus(payload: {
  contactIds: string[];
  status?: ContactStatus;
  optInStatus?: ConsentStatus;
  reason?: string;
}) {
  return apiFetch("/api/auth/contacts/bulk-status", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateContactConsent(
  contactId: string,
  payload: { status: ConsentStatus; source?: string; reason?: string }
) {
  return apiFetch(`/api/auth/contacts/${encodeURIComponent(contactId)}/consent`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export interface ImportRowPayload {
  rowNumber: number;
  name: string;
  phone: string;
  email?: string;
  tags?: string[];
  status?: ContactStatus;
  optInStatus?: ConsentStatus;
  notes?: string;
  customFields?: Record<string, string>;
}

export async function importContactsBatch(payload: {
  contacts: ImportRowPayload[];
  duplicateMode: "skip" | "update";
  defaultCountryCode?: string;
}): Promise<{
  success: boolean;
  summary: {
    total: number;
    imported: number;
    updated: number;
    skippedDuplicates: number;
    invalidCount: number;
  };
  invalidRows: Array<{ rowNumber: number; reason: string }>;
}> {
  return apiFetch("/api/auth/contacts/import", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function exportContactsCsvFile(query: Omit<ContactsQuery, "userId" | "page" | "limit">) {
  const params = new URLSearchParams();
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.status && query.status !== "all") params.set("status", query.status);
  if (query.tag && query.tag !== "all") params.set("tag", query.tag);
  if (query.consent && query.consent !== "all") params.set("consent", query.consent);
  if (query.sortBy) params.set("sortBy", query.sortBy);
  if (query.sortOrder) params.set("sortOrder", query.sortOrder);

  const res = await backendApi.get(`/api/auth/contacts/export?${params.toString()}`, {
    responseType: "blob",
  });
  const blob = new Blob([res.data], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "bizwapp_contacts.csv";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function fetchSegments(): Promise<{ success: boolean; segments: SegmentRecord[] }> {
  return apiFetch("/api/auth/segments");
}

export async function createSegment(payload: {
  name: string;
  description?: string;
  filters: { search?: string; status?: string; tags?: string[]; consent?: string };
}): Promise<{ success: boolean; segment: SegmentRecord }> {
  return apiFetch("/api/auth/segments", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function deleteSegment(segmentId: string) {
  return apiFetch(`/api/auth/segments/${encodeURIComponent(segmentId)}`, {
    method: "DELETE",
  });
}
