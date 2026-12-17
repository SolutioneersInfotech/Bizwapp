export interface InboxMessageLike {
  _id?: string;
  messageId?: string | null;
  clientMessageId?: string;
  phoneNumber: string;
  message?: string;
  direction: "inbound" | "outbound";
  deliveryStatus?: string;
  timestamp: string;
}

export function deduplicateMessages<T extends InboxMessageLike>(items: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    if (item.deliveryStatus === "superseded") continue;
    const key =
      (item._id && `id:${item._id}`) ||
      (item.messageId && `wamid:${item.messageId}`) ||
      (item.clientMessageId && `cid:${item.clientMessageId}`) ||
      `ts:${item.timestamp}:${item.direction}:${item.message || ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out.sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );
}
