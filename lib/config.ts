const rawApiUrl =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5001";

export const API_BASE_URL = rawApiUrl.replace(/\/+$/, "");

export const SOCKET_URL = (
  process.env.NEXT_PUBLIC_SOCKET_URL || API_BASE_URL
).replace(/\/+$/, "");

export function apiUrl(path: string): string {
  if (!path) return API_BASE_URL;
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE_URL}${normalized}`;
}
