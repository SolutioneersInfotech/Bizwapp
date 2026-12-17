export const CUSTOMER_SERVICE_WINDOW_MS = 24 * 60 * 60 * 1000;

export function isMessagingWindowOpenFromMessages(
  messages: Array<{ direction?: string; timestamp?: string | number | Date }>,
  nowMs: number = Date.now(),
): boolean {
  if (!Array.isArray(messages) || messages.length === 0) return false;
  const cutoff = nowMs - CUSTOMER_SERVICE_WINDOW_MS;
  return messages.some((m) => {
    if (m?.direction !== "inbound" || !m.timestamp) return false;
    const ts = new Date(m.timestamp).getTime();
    return Number.isFinite(ts) && ts >= cutoff;
  });
}

export function getMessageDeliveryInfo(msg: {
  deliveryStatus?: string;
  status?: string;
  errorCode?: string;
  errorMessage?: string;
}) {
  const status = (msg?.deliveryStatus || msg?.status || "sent").toLowerCase();
  return {
    status,
    isFailed: status === "failed",
    isRead: status === "read",
    isDelivered: status === "delivered",
    errorCode: msg?.errorCode || "",
    errorMessage: msg?.errorMessage || "",
  };
}

export function extractTemplateVariables(text: string): number[] {
  const matches = String(text || "").match(/\{\{(\d+)\}\}/g) || [];
  const nums = matches.map((m) => Number(m.replace(/\D/g, "")));
  return Array.from(new Set(nums)).sort((a, b) => a - b);
}

export function renderTemplatePreviewText(text: string, samples: string[] = []): string {
  return String(text || "").replace(/\{\{(\d+)\}\}/g, (match, numStr) => {
    const idx = Number(numStr) - 1;
    const sample = samples[idx]?.trim();
    return sample ? sample : match;
  });
}

export function validateTemplateDraft(draft: {
  name: string;
  category: string;
  language: string;
  headerFormat?: string;
  headerText?: string;
  headerSamples?: string[];
  bodyText: string;
  bodySamples?: string[];
  footerText?: string;
  buttons?: Array<{ type: string; text: string; url?: string; phone_number?: string }>;
}, isEdit = false): string | null {
  if (!isEdit) {
    if (!/^[a-z0-9_]{1,512}$/.test(draft.name.trim())) {
      return "Template name must contain only lowercase letters, numbers, and underscores.";
    }
    if (!["MARKETING", "UTILITY", "AUTHENTICATION"].includes(draft.category.toUpperCase())) {
      return "Select a valid Meta category (Marketing, Utility, or Authentication).";
    }
    if (!draft.language.trim()) {
      return "Select a template language.";
    }
  }

  if (!draft.bodyText.trim()) {
    return "Body text is required.";
  }
  if (draft.bodyText.length > 1024) {
    return "Body text cannot exceed 1024 characters.";
  }

  const bodyVars = extractTemplateVariables(draft.bodyText);
  for (let i = 0; i < bodyVars.length; i += 1) {
    if (bodyVars[i] !== i + 1) {
      return "Body variables must be sequential starting at {{1}}.";
    }
  }
  if (bodyVars.length > 0) {
    const samples = draft.bodySamples || [];
    if (samples.length < bodyVars.length || bodyVars.some((_, idx) => !samples[idx]?.trim())) {
      return "Provide a sample value for every body variable.";
    }
  }

  if (draft.headerFormat === "TEXT" && draft.headerText) {
    if (draft.headerText.length > 60) {
      return "Text header cannot exceed 60 characters.";
    }
    const headerVars = extractTemplateVariables(draft.headerText);
    for (let i = 0; i < headerVars.length; i += 1) {
      if (headerVars[i] !== i + 1) {
        return "Header variables must be sequential starting at {{1}}.";
      }
    }
    if (headerVars.length > 0) {
      const hSamples = draft.headerSamples || [];
      if (hSamples.length < headerVars.length || headerVars.some((_, idx) => !hSamples[idx]?.trim())) {
        return "Provide a sample value for every header variable.";
      }
    }
  }

  if (draft.footerText && draft.footerText.length > 60) {
    return "Footer text cannot exceed 60 characters.";
  }

  if (Array.isArray(draft.buttons)) {
    if (draft.buttons.length > 10) {
      return "Templates support at most 10 buttons.";
    }
    for (const btn of draft.buttons) {
      if (!btn.text.trim()) return "Every button must have label text.";
      if (btn.type === "URL" && !btn.url?.trim()) return "URL buttons must include a destination URL.";
      if (btn.type === "PHONE_NUMBER" && !btn.phone_number?.trim()) {
        return "Phone buttons must include a phone number.";
      }
    }
  }

  return null;
}
