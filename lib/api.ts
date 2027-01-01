import axios from "axios";
import { API_BASE_URL, apiUrl } from "./config";
import { getActiveWorkspaceId, setActiveWorkspaceId } from "./workspace";
import { AUTH_IDENTITY_KEY, GRAPH_OWNER_KEY, confirmLegacyBearer, currentAppAuthority, currentAppRequestScope, getConfirmedLegacyBearer, graphConfigBelongsToIdentity, isExplicitSessionBootstrap, mustBlockStaleAppRequest, requestAppAuthorityRecheck, pendingLegacyIntent, settleLegacyRequest, LOGOUT_PENDING } from "./auth-session-policy";

export const backendApi = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

backendApi.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    if (mustBlockStaleAppRequest() && !isExplicitSessionBootstrap(config.url || "", Boolean(config.headers.Authorization))) {
      requestAppAuthorityRecheck();
      return Promise.reject(new Error("Account session changed. Verify the current account before retrying."));
    }
    const token = getConfirmedLegacyBearer();
    if (token && currentAppAuthority() && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    const workspaceId = getActiveWorkspaceId();
    if (workspaceId && !config.headers["x-workspace-id"]) {
      config.headers["x-workspace-id"] = workspaceId;
    }
  }
  return config;
});

let refreshInFlight: Promise<boolean> | null = null;

/** Refreshes the HttpOnly OIDC session via the same-origin BFF (single-flight). */
export function refreshOidcSession(): Promise<boolean> {
  if (typeof window === "undefined" || mustBlockStaleAppRequest() || localStorage.getItem(LOGOUT_PENDING) === "1") return Promise.resolve(false);
  if (!refreshInFlight) {
    refreshInFlight = fetch("/api/oidc/session", { cache: "no-store", credentials: "include" })
      .then(async (r) => (r.ok && localStorage.getItem(LOGOUT_PENDING) !== "1" ? Boolean((await r.json())?.authenticated) : false))
      .catch(() => false)
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit = {},
  _retried = false
): Promise<T> {
  const token = getConfirmedLegacyBearer();
  const scope = currentAppRequestScope();

  const headers = new Headers(options.headers || {});
  const bootstrap = isExplicitSessionBootstrap(path, headers.has("Authorization"));
  if (mustBlockStaleAppRequest() && !bootstrap) {
    requestAppAuthorityRecheck();
    throw new Error("Account session changed. Verify the current account before retrying.");
  }
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token && currentAppAuthority() && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  const workspaceId = getActiveWorkspaceId();
  if (workspaceId && !headers.has("x-workspace-id")) {
    headers.set("x-workspace-id", workspaceId);
  }

  const response = await fetch(apiUrl(path), {
    ...options,
    credentials: "include",
    headers,
  });

  if (!bootstrap && (mustBlockStaleAppRequest() || currentAppRequestScope() !== scope)) {
    requestAppAuthorityRecheck();
    throw new Error("Account session changed. Verify the current account before retrying.");
  }
  if (response.status === 401 && !_retried && !mustBlockStaleAppRequest() && currentAppRequestScope() === scope && getActiveWorkspaceId() === workspaceId && !/\/(logIn|signup)$/i.test(path)) {
    if (await refreshOidcSession() && !mustBlockStaleAppRequest() && currentAppRequestScope() === scope && getActiveWorkspaceId() === workspaceId) {
      return apiFetch<T>(path, options, true);
    }
  }

  if (!response.ok) {
    let errorMessage = `Request failed (${response.status})`;
    let errorCode: string | undefined;
    try {
      const errData = await response.json();
      errorMessage = errData.message || errData.error || errorMessage;
      errorCode = errData.code;
    } catch {
      // ignore non-JSON error body
    }
    if (response.status === 403 && errorCode === "workspace_access_denied" && !mustBlockStaleAppRequest() && currentAppRequestScope() === scope && getActiveWorkspaceId() === workspaceId) {
      setActiveWorkspaceId(null);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("bw:workspace-access-denied"));
      }
    }
    const err = new Error(errorMessage) as Error & { status?: number; code?: string };
    err.status = response.status;
    if (errorCode) err.code = errorCode;
    throw err;
  }

  return response.json();
}

/** Exact-request settlement runs in the network promise, not a component
 * callback that may disappear when another tab changes account. */
export async function submitTrackedLegacyRequest<T>(path: string, intent: string, options: RequestInit): Promise<T> {
  if (typeof window === "undefined" || localStorage.getItem(LOGOUT_PENDING)==="1" || pendingLegacyIntent()!==intent) {
    if (typeof window !== "undefined") settleLegacyRequest(intent,true); // never sent
    throw new Error("The sign-in attempt is no longer current.");
  }
  try {
    const response=await apiFetch<T>(path,options);
    settleLegacyRequest(intent,true);
    return response;
  } catch(error) {
    const delivered=Boolean(error && typeof error==="object" && "status" in error && typeof error.status==="number");
    settleLegacyRequest(intent,delivered);
    throw error;
  }
}

// Legacy WhatsApp Cloud API client kept for backward compatibility
const api = axios.create({
  headers: {
    "Content-Type": "application/json",
  },
});
api.interceptors.request.use((config) => {
  if (typeof window === "undefined" || !currentAppAuthority() || !graphConfigBelongsToIdentity(localStorage.getItem(GRAPH_OWNER_KEY),localStorage.getItem(AUTH_IDENTITY_KEY))) {
    requestAppAuthorityRecheck();
    return Promise.reject(new Error("Reconnect WhatsApp credentials for the verified account."));
  }
  return config;
});

/** No inherited Axios Authorization: each request uses current per-tab verified proof. */
export const setAuthToken = (token: string) => {
  confirmLegacyBearer(token || null);
  delete backendApi.defaults.headers.common["Authorization"];
};

/** WhatsApp Graph credentials are never used as BizWapp app credentials. */
export const setWhatsAppAccessToken = (token: string) => {
  if (token) api.defaults.headers.common["Authorization"] = `Bearer ${token}`;
  else delete api.defaults.headers.common["Authorization"];
};

export const whatsappApi = {
  getBusinessProfile: async (phoneNumberId: string) => {
    const response = await api.get(
      `https://graph.facebook.com/v18.0/${phoneNumberId}/whatsapp_business_profile`
    );
    return response.data;
  },

  sendTextMessage: async (
    phoneNumberId: string,
    to: string,
    message: string
  ) => {
    const response = await api.post(
      `https://graph.facebook.com/v18.0/${phoneNumberId}/messages`,
      {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to,
        type: "text",
        text: { body: message },
      }
    );
    return response.data;
  },

  sendBulkMessages: async (
    phoneNumberId: string,
    recipients: string[],
    message: string
  ) => {
    const promises = recipients.map((recipient) =>
      whatsappApi.sendTextMessage(phoneNumberId, recipient, message)
    );
    return Promise.all(promises);
  },

  sendTemplateMessage: async (
    phoneNumberId: string,
    to: string,
    templateName: string,
    language = "en_US",
    components: any[] = []
  ) => {
    const response = await api.post(
      `https://graph.facebook.com/v18.0/${phoneNumberId}/messages`,
      {
        messaging_product: "whatsapp",
        to,
        type: "template",
        template: {
          name: templateName,
          language: { code: language },
          components,
        },
      }
    );
    return response.data;
  },

  getTemplates: async (whatsappBusinessAccountId: string) => {
    const response = await api.get(
      `https://graph.facebook.com/v18.0/${whatsappBusinessAccountId}/message_templates`
    );
    return response.data;
  },

  getMessageStatus: async (messageId: string) => {
    const response = await api.get(
      `https://graph.facebook.com/v18.0/${messageId}`
    );
    return response.data;
  },

  getApiErrors: async (phoneNumberId: string) => {
    const response = await api.get(
      `https://graph.facebook.com/v18.0/${phoneNumberId}/errors`
    );
    return response.data;
  },
};

export default api;
