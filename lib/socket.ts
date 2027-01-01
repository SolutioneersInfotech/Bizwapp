import { io, type Socket } from "socket.io-client";
import { SOCKET_URL } from "@/lib/config";
import { refreshOidcSession } from "@/lib/api";
import { getActiveWorkspaceId } from "@/lib/workspace";
import { getConfirmedLegacyBearer } from "@/lib/auth-session-policy";

export interface AuthenticatedSocketOptions {
  workspaceId?: string | null;
  onSessionExpired?: () => void;
}

/**
 * Creates a Socket.IO client authenticated via HttpOnly session cookies
 * (withCredentials: true) or a legacy HS256 token if present, and propagates
 * the authorized workspaceId. OIDC tokens are never read from browser JS.
 */
export function createAuthenticatedSocket(
  userId: string,
  options: AuthenticatedSocketOptions = {},
): Socket {
  const workspaceId = options.workspaceId ?? getActiveWorkspaceId();

  const socket = io(SOCKET_URL, {
    withCredentials: true,
    auth: (callback) => {
      const authPayload: Record<string, string> = {};
      const legacyToken = getConfirmedLegacyBearer();
      if (legacyToken) authPayload.token = legacyToken;
      if (workspaceId) authPayload.workspaceId = workspaceId;
      callback(authPayload);
    },
    transports: ["websocket", "polling"],
  });

  let attemptedRefresh = false;

  socket.on("connect", () => {
    attemptedRefresh = false;
    socket.emit("join", userId);
    if (workspaceId) {
      socket.emit("join", `workspace:${workspaceId}`);
    }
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
