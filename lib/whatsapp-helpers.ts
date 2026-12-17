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
