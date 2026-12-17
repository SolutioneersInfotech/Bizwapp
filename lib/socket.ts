import { io, type Socket } from "socket.io-client";
import { SOCKET_URL } from "@/lib/config";
import { refreshOidcSession } from "@/lib/api";

export interface AuthenticatedSocketOptions {
  onSessionExpired?: () => void;
}

/**
 * Creates a Socket.IO client authenticated via HttpOnly session cookies
 * (withCredentials: true) or a legacy HS256 token if present.
 * OIDC tokens are never read from browser JavaScript or localStorage.
 */
export function createAuthenticatedSocket(
  userId: string,
  options: AuthenticatedSocketOptions = {},
): Socket {
  const legacyToken =
    typeof window !== "undefined" ? localStorage.getItem("token") : null;

  const socket = io(SOCKET_URL, {
    withCredentials: true,
    auth: legacyToken ? { token: legacyToken } : undefined,
    transports: ["websocket", "polling"],
  });

  let attemptedRefresh = false;

  socket.on("connect", () => {
    attemptedRefresh = false;
    socket.emit("join", userId);
  });

  socket.on("session_expired", async () => {
    const refreshed = await refreshOidcSession();
    if (refreshed) {
      socket.connect();
    } else {
      socket.disconnect();
      options.onSessionExpired?.();
    }
  });

  socket.on("connect_error", async (err) => {
    const msg = String(err?.message || "").toLowerCase();
    if (!attemptedRefresh && (msg.includes("unauthorized") || msg.includes("expired"))) {
      attemptedRefresh = true;
      const refreshed = await refreshOidcSession();
      if (refreshed) {
        socket.connect();
        return;
      }
      options.onSessionExpired?.();
    }
  });

  return socket;
}
