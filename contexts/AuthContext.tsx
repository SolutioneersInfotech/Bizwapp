"use client";

import React from "react";
import { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import type { AuthConfig } from "@/lib/types";
import { setAuthToken, setWhatsAppAccessToken } from "@/lib/api";
import { apiUrl } from "@/lib/config";
import { AuthEpoch, AUTH_MODE, LOGOUT_PENDING, SESSION_CHANGED, canonicalUser, confirmedBrowserSignOut, resolveAppIdentity, safeIssuerLogout, type Mode } from "@/lib/auth-session-policy";
import { clearWorkspaceClientCaches, setActiveWorkspaceId } from "@/lib/workspace";
import { useToast } from "@/hooks/use-toast";

export interface AppUser {
  id: string;
  firstName?: string;
  lastName?: string;
  email: string;
  phone?: string;
  avatar?: string;
  authProvider?: string;
  authServiceSubLinked?: boolean;
}

interface AuthContextType {
  isAuthenticated: boolean;
  user: AppUser | null;
  authConfig: AuthConfig | null;
  authErrorCode: string | null;
  isLoading: boolean;
  login: (config: AuthConfig) => Promise<void>;
  setSession: (user: AppUser, token?: string) => void;
  refreshSession: () => Promise<void>;
  logout: () => Promise<void>;
  updateConfig: (config: Partial<AuthConfig>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function readReply(path: string, bearer?: string) {
  // The canonical profile must be fetched with exactly the selected authority.
  // No generic interceptor, cached workspace header, automatic retry or fallback.
  const response = await fetch(path, {
    credentials: "include", cache: "no-store", redirect: "error",
    headers: { Accept: "application/json", ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) },
    signal: AbortSignal.timeout(12000),
  });
  let body: unknown;
  try { body = await response.json(); } catch { /* malformed data is never authorization */ }
  return { status: response.status, body };
}



export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [user, setUser] = useState<AppUser | null>(null);
  const [authConfig, setAuthConfig] = useState<AuthConfig | null>(null);
  const [authErrorCode, setAuthErrorCode] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const { toast } = useToast();

  const epoch = useRef(new AuthEpoch());
  const currentUser = useRef<AppUser | null>(null);
  const currentMode = useRef<Mode | null>(null);
  const closingSession = useRef(false);
  const [scopeEpoch, setScopeEpoch] = useState(0);

  const applyUser = useCallback((next: AppUser | null, mode: Mode | null = null) => {
    if (currentUser.current?.id !== next?.id || currentMode.current !== mode) {
      setActiveWorkspaceId(null);
      clearWorkspaceClientCaches();
      setScopeEpoch(value => value + 1);
    }
    currentUser.current = next;
    currentMode.current = mode;
    setUser(next);
    setIsAuthenticated(Boolean(next));
    if (next) localStorage.setItem("user", JSON.stringify(next));
    else localStorage.removeItem("user");
  }, []);

  const clearLegacy = useCallback(() => {
    localStorage.removeItem("token");
    localStorage.removeItem("whatsapp_auth");
    setAuthToken("");
    setWhatsAppAccessToken("");
    setAuthConfig(null);
  }, []);

  const verifySession = useCallback(async (isMounted: () => boolean = () => true) => {
    const generation = epoch.current.begin();
    const active = () => isMounted() && epoch.current.current(generation) && !closingSession.current;
    setIsLoading(true);
    if (localStorage.getItem(LOGOUT_PENDING) === "1") {
      if (active()) {
        clearLegacy(); applyUser(null);
        setAuthErrorCode("sign_out_unconfirmed"); setIsLoading(false);
      }
      return;
    }
    const stored = localStorage.getItem(AUTH_MODE);
    const lastMode: Mode | null = stored === "oidc" || stored === "legacy" ? stored : null;
    try {
      const result = await resolveAppIdentity({
        readOidc: () => readReply("/api/oidc/session"),
        readProfile: bearer => readReply(apiUrl("/api/auth/me"), bearer),
        lastMode,
        legacyBearer: localStorage.getItem("token"),
        current: active,
        onOidc: () => {
          if (!active()) return;
          localStorage.removeItem("token");
          setAuthToken("");
          if (lastMode !== "oidc") clearLegacy();
          localStorage.setItem(AUTH_MODE, "oidc");
        },
      });
      if (!active()) return;
      if (result.kind === "ready") {
        if (!result.bearer) { localStorage.removeItem("token"); setAuthToken(""); }
        else setAuthToken(localStorage.getItem("token") || "");
        localStorage.setItem(AUTH_MODE, result.mode);
        applyUser(result.user, result.mode);
        setAuthErrorCode(null);
      } else {
        applyUser(null);
        setAuthToken("");
        if (result.kind === "anonymous") {
          clearLegacy();
          setAuthErrorCode(null);
        } else if (result.kind === "blocked" && result.code === "social_link_required") {
          setAuthErrorCode("social_link_required");
        } else setAuthErrorCode(result.kind === "blocked" ? result.code : "session_unavailable");
      }
    } finally {
      if (active()) setIsLoading(false);
    }
  }, [applyUser, clearLegacy]);

  useEffect(() => {
    let active = true;
    const savedAuth = localStorage.getItem("whatsapp_auth");
    if (savedAuth) {
      try {
        const parsedAuth = JSON.parse(savedAuth) as AuthConfig;
        setAuthConfig(parsedAuth);
        if (parsedAuth.accessToken) setWhatsAppAccessToken(parsedAuth.accessToken);
      } catch { localStorage.removeItem("whatsapp_auth"); }
    }
    void verifySession(() => active);
    const storageChanged = (event: StorageEvent) => {
      if (event.key === LOGOUT_PENDING || event.key === SESSION_CHANGED) void verifySession(() => active);
    };
    const restored = (event: PageTransitionEvent) => {
      if (event.persisted) void verifySession(() => active);
    };
    window.addEventListener("storage", storageChanged);
    window.addEventListener("pageshow", restored);
    return () => {
      active = false; epoch.current.begin();
      window.removeEventListener("storage", storageChanged);
      window.removeEventListener("pageshow", restored);
    };
  }, [verifySession]);

  const refreshSession = useCallback(() => verifySession(), [verifySession]);

  const setSession = useCallback((nextUser: AppUser, token?: string) => {
    if (closingSession.current || localStorage.getItem(LOGOUT_PENDING) === "1") return;
    const verified = canonicalUser(nextUser);
    if (!verified) throw new Error("Invalid account session");
    epoch.current.begin();
    clearLegacy();
    if (token) {
      localStorage.setItem("token", token);
      setAuthToken(token);
    }
    localStorage.setItem(AUTH_MODE, "legacy");
    applyUser(null);
    setAuthErrorCode(null);
    localStorage.setItem(SESSION_CHANGED, String(Date.now()));
    void verifySession();
  }, [applyUser, clearLegacy, verifySession]);

  const login = async (config: AuthConfig) => {
    try {
      setIsLoading(true);
      setWhatsAppAccessToken(config.accessToken);
      localStorage.setItem("whatsapp_auth", JSON.stringify(config));
      setAuthConfig(config);

      toast({
        title: "Authentication successful",
        description: "You are now connected to the WhatsApp Cloud API.",
      });
    } catch (error) {
      console.error("Login error:", error);
      toast({
        title: "Authentication failed",
        description: "Please check your credentials and try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const logout = useCallback(async () => {
    if (closingSession.current) return;
    closingSession.current = true;
    epoch.current.begin();
    localStorage.setItem(LOGOUT_PENDING, "1");
    setIsLoading(true);
    clearLegacy();
    applyUser(null);
    setActiveWorkspaceId(null);
    clearWorkspaceClientCaches();
    let confirmed = false;
    let issuerLogout: string | null = null;
    try {
      const [oidc, legacy] = await Promise.allSettled([
        fetch("/api/oidc/logout", { method: "POST", credentials: "include", cache: "no-store", signal: AbortSignal.timeout(12000) }),
        fetch(apiUrl("/api/auth/logout"), { method: "POST", credentials: "include", cache: "no-store", signal: AbortSignal.timeout(12000) }),
      ]);
      if (oidc.status === "fulfilled" && oidc.value.ok && legacy.status === "fulfilled" && legacy.value.ok) {
        const reply = await oidc.value.json() as { ok?: boolean; logoutUrl?: unknown };
        const [oidcProof, legacyProof] = await Promise.all([
          readReply("/api/oidc/session"), readReply(apiUrl("/api/auth/me")),
        ]);
        confirmed = reply.ok === true && confirmedBrowserSignOut(oidcProof, legacyProof);
        issuerLogout = safeIssuerLogout(reply.logoutUrl);
      }
    } catch { /* lack of proof must never report success */ }
    finally {
      closingSession.current = false;
      setIsLoading(false);
      if (confirmed) {
        localStorage.removeItem(LOGOUT_PENDING);
        localStorage.removeItem(AUTH_MODE);
        localStorage.setItem(SESSION_CHANGED, String(Date.now()));
        setAuthErrorCode(null);
        toast({ title: "Signed out", description: "Your browser session has been cleared." });
        window.location.replace(issuerLogout || "/login");
      } else {
        setAuthErrorCode("sign_out_unconfirmed");
        toast({ title: "Sign-out not confirmed", description: "Retry sign-out before leaving this browser.", variant: "destructive" });
      }
    }
  }, [applyUser, clearLegacy, toast]);

  const updateConfig = (config: Partial<AuthConfig>) => {
    if (!authConfig) return;
    const updatedConfig = { ...authConfig, ...config };
    localStorage.setItem("whatsapp_auth", JSON.stringify(updatedConfig));
    setAuthConfig(updatedConfig);
    if (config.accessToken) {
      setWhatsAppAccessToken(config.accessToken);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        user,
        authConfig,
        authErrorCode,
        isLoading,
        login,
        setSession,
        refreshSession,
        logout,
        updateConfig,
      }}
    >
      <React.Fragment key={scopeEpoch}>{children}</React.Fragment>
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
