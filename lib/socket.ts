import { io, type Socket } from "socket.io-client";
import { SOCKET_URL } from "@/lib/config";
import { refreshOidcSession } from "@/lib/api";
import { getActiveWorkspaceId } from "@/lib/workspace";
import { currentAppAuthority, currentAppRequestScope, getConfirmedLegacyBearer, requestAppAuthorityRecheck } from "@/lib/auth-session-policy";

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
  const scope = currentAppRequestScope();
  const current = () => currentAppRequestScope() === scope && currentAppAuthority();

  const socket: Socket = io(SOCKET_URL, {
    withCredentials: true,
    autoConnect: false,
    auth: (callback) => {
      if (!current()) { socket.disconnect(); requestAppAuthorityRecheck(); return; }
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
    if (!current()) { socket.disconnect(); return; }
    attemptedRefresh = false;
    socket.emit("join", userId);
    if (workspaceId) {
      socket.emit("join", `workspace:${workspaceId}`);
    }
  });

  socket.on("session_expired", async () => {
    if (!current()) { socket.disconnect(); return; }
    const refreshed = await refreshOidcSession();
    if (refreshed && current()) {
      socket.connect();
    } else {
      socket.disconnect();
      options.onSessionExpired?.();
    }
  });

  socket.on("connect_error", async (err) => {
    if (!current()) { socket.disconnect(); return; }
    const msg = String(err?.message || "").toLowerCase();
    if (!attemptedRefresh && (msg.includes("unauthorized") || msg.includes("expired"))) {
      attemptedRefresh = true;
      const refreshed = await refreshOidcSession();
      if (refreshed && current()) {
        socket.connect();
        return;
      }
      options.onSessionExpired?.();
    }
  });

  if (current()) socket.connect();
  return socket;
}
