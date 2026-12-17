import { apiFetch, backendApi } from "@/lib/api";
export { formatPeriodChange } from "./reports-helpers";

export interface WorkspaceAnalyticsReport {
  range: {
    startDate: string;
    endDate: string;
    previousStartDate: string;
    previousEndDate: string;
    timezone: string;
  };
  summary: {
    totalMessages: number;
    sent: number;
    delivered: number;
    read: number;
    failed: number;
    received: number;
    deliveryRate: number;
    readRate: number;
    failureRate: number;
  };
  previousPeriod: {
    sent: number;
    delivered: number;
    read: number;
    failed: number;
    received: number;
    sentChangePct: number | null;
    deliveredChangePct: number | null;
    receivedChangePct: number | null;
    contactsChangePct: number | null;
  };
  dailyTrend: Array<{
    date: string;
    sent: number;
    delivered: number;
    read: number;
    failed: number;
    received: number;
  }>;
  team: {
    totalThreads: number;
    openThreads: number;
    resolvedThreads: number;
    unassignedThreads: number;
    avgFirstResponseMinutes: number | null;
    agentWorkload: Array<{
      userId: string;
      name: string;
      email: string;
      role: string;
      totalAssigned: number;
      openCount: number;
      resolvedCount: number;
    }>;
  };
  contacts: {
    total: number;
    newInPeriod: number;
    optedIn: number;
    optedOut: number;
    unknownConsent: number;
    dailyTrend: Array<{
      date: string;
      newContacts: number;
      optedOut: number;
    }>;
  };
  templates: {
    inventory: {
      APPROVED: number;
      PENDING: number;
      REJECTED: number;
    };
    usage: Array<{
      templateName: string;
      sent: number;
      delivered: number;
      read: number;
      failed: number;
    }>;
  };
  filters: {
    accounts: Array<{ phoneNumberId: string; label: string }>;
    agents: Array<{ userId: string; name: string; role: string }>;
  };
  metricDefinitions: Record<string, string>;
}

export interface WorkspaceNotificationItem {
  _id: string;
  type: "message" | "template" | "account" | "campaign" | "system";
  title: string;
  description: string;
  read: boolean;
  readAt?: string | null;
  actionUrl?: string;
  createdAt: string;
}

export interface NotificationPreferencesState {
  inAppMessages: boolean;
  inAppTemplates: boolean;
  inAppAccounts: boolean;
  inAppCampaigns: boolean;
  inAppSystem: boolean;
}


function buildAnalyticsQuery(params: {
  startDate?: string;
  endDate?: string;
  timezone?: string;
  phoneNumberId?: string;
  agentUserId?: string;
  section?: string;
}) {
  const qs = new URLSearchParams();
  if (params.startDate) qs.set("startDate", params.startDate);
  if (params.endDate) qs.set("endDate", params.endDate);
  if (params.timezone) qs.set("timezone", params.timezone);
  if (params.phoneNumberId && params.phoneNumberId !== "all") {
    qs.set("phoneNumberId", params.phoneNumberId);
  }
  if (params.agentUserId && params.agentUserId !== "all") {
    qs.set("agentUserId", params.agentUserId);
  }
  if (params.section) qs.set("section", params.section);
  const str = qs.toString();
  return str ? `?${str}` : "";
}

export async function fetchWorkspaceAnalytics(params: {
  startDate?: string;
  endDate?: string;
  timezone?: string;
  phoneNumberId?: string;
  agentUserId?: string;
}) {
  return apiFetch<WorkspaceAnalyticsReport>(
    `/api/auth/analytics${buildAnalyticsQuery(params)}`,
  );
}

export async function downloadReportCsv(
  section: "messages" | "contacts" | "templates" | "team",
  params: {
    startDate?: string;
    endDate?: string;
    timezone?: string;
    phoneNumberId?: string;
    agentUserId?: string;
  },
) {
  const res = await backendApi.get(
    `/api/auth/reports/export${buildAnalyticsQuery({ ...params, section })}`,
    { responseType: "blob" },
  );
  const blob = new Blob([res.data], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `bizwapp-${section}-report.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function fetchWorkspaceNotifications(params?: {
  tab?: string;
  search?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.tab) qs.set("tab", params.tab);
  if (params?.search) qs.set("search", params.search);
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return apiFetch<{
    notifications: WorkspaceNotificationItem[];
    unreadCount: number;
    totalCount: number;
  }>(`/api/auth/notifications${suffix}`);
}

export async function markNotificationReadStatus(notificationId: string, read: boolean) {
  return apiFetch<{ notification: WorkspaceNotificationItem; unreadCount: number }>(
    `/api/auth/notifications/${notificationId}/read`,
    {
      method: "PATCH",
      body: JSON.stringify({ read }),
    },
  );
}

export async function markAllWorkspaceNotificationsRead() {
  return apiFetch<{ unreadCount: number }>("/api/auth/notifications/read-all", {
    method: "POST",
  });
}

export async function deleteWorkspaceNotification(notificationId: string) {
  return apiFetch<{ unreadCount: number }>(`/api/auth/notifications/${notificationId}`, {
    method: "DELETE",
  });
}

export async function fetchNotificationPreferences() {
  return apiFetch<{ preferences: NotificationPreferencesState }>(
    "/api/auth/notifications/preferences",
  );
}

export async function updateNotificationPreferences(
  prefs: Partial<NotificationPreferencesState>,
) {
  return apiFetch<{ preferences: NotificationPreferencesState }>(
    "/api/auth/notifications/preferences",
    {
      method: "PATCH",
      body: JSON.stringify(prefs),
    },
  );
}
