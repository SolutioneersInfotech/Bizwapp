"use client";

import React from "react";
import { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import type { AuthConfig } from "@/lib/types";
import { setAuthToken, setWhatsAppAccessToken } from "@/lib/api";
import { apiUrl } from "@/lib/config";
import { AuthEpoch, AUTH_IDENTITY_KEY, AUTH_MODE, GRAPH_OWNER_KEY, LEGACY_INTENT_KEY, LEGACY_INTENT_DONE_KEY, LEGACY_LAST_LAUNCH_KEY, LOGOUT_PENDING, SESSION_CHANGED, canonicalUser, canAdoptVerifiedIdentity, canCompleteDirectGoogle, directGoogleIntentFor, readLegacyPublicGeneration, confirmedBrowserSignOut, confirmAppRequestAuthority, currentAppAuthority, currentAppRequestScope, graphConfigBelongsToIdentity, identityAfterConfirmedLogout, identityFingerprint, hasOutstandingLegacyRequests, trackLegacyRequest, settleLegacyRequest, pendingLegacyIntent, readPublicGeneration, invalidateAppRequestScope, mergeVerifiedProfile, resolveAppIdentity, safeIssuerLogout, type ExplicitLegacyProof, type Mode } from "@/lib/auth-session-policy";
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
  profileBio?: string;
  language?: string;
  timeFormat?: "12h" | "24h";
  timezone?: string;
}

interface AuthContextType {
  isAuthenticated: boolean;
  user: AppUser | null;
  authConfig: AuthConfig | null;
  authErrorCode: string | null;
  isLoading: boolean;
  scopeEpoch: number;
  login: (config: AuthConfig) => Promise<void>;
  beginLegacyAuth: () => string | null;
  setSession: (user: AppUser, token?: string, intent?: string) => Promise<boolean>;
  refreshSession: () => Promise<void>;
  updateOwnProfile: (profile: unknown, expectedScope: number) => boolean;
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
  const [scopeEpoch, setScopeEpoch] = useState(currentAppRequestScope);

  const applyUser = useCallback((next: AppUser | null, mode: Mode | null = null) => {
    if (currentUser.current?.id !== next?.id || currentMode.current !== mode) {
      setActiveWorkspaceId(null);
      clearWorkspaceClientCaches();
      const nextScope = invalidateAppRequestScope();
      setWhatsAppAccessToken("");
      setAuthConfig(null);
      setScopeEpoch(nextScope);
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
    localStorage.removeItem(GRAPH_OWNER_KEY);
    setAuthToken("");
    setWhatsAppAccessToken("");
    setAuthConfig(null);
  }, []);

  const restoreOwnedGraphConfig = useCallback((identity: string) => {
    setWhatsAppAccessToken("");
    setAuthConfig(null);
    const raw = localStorage.getItem("whatsapp_auth");
    const owner = localStorage.getItem(GRAPH_OWNER_KEY);
    if (!raw) { localStorage.removeItem(GRAPH_OWNER_KEY); return; }
    if (!graphConfigBelongsToIdentity(owner, identity)) {
      // Old unbound browser-only Graph credentials cannot be safely assigned to
      // the current user. Do not touch server-side connected WhatsApp accounts.
      localStorage.removeItem("whatsapp_auth");
      localStorage.removeItem(GRAPH_OWNER_KEY);
      toast({title:"Browser WhatsApp connection needs verification",description:"Reconnect browser-only credentials from Settings if needed."});
      return;
    }
    try {
      const config = JSON.parse(raw) as AuthConfig;
      if (typeof config.accessToken !== "string" || !config.accessToken || typeof config.phoneNumberId !== "string" || typeof config.whatsappBusinessAccountId !== "string") throw new Error("Invalid browser WhatsApp config");
      setAuthConfig(config);
      setWhatsAppAccessToken(config.accessToken);
    } catch {
      localStorage.removeItem("whatsapp_auth");
      localStorage.removeItem(GRAPH_OWNER_KEY);
    }
  }, [toast]);

  const verifySession = useCallback(async (isMounted: () => boolean = () => true, explicitLegacy?: ExplicitLegacyProof) => {
    const generation = epoch.current.begin();
    let sessionRevision = localStorage.getItem(SESSION_CHANGED);
    let admittedIntent = pendingLegacyIntent();
    const directIntent = explicitLegacy ? null : directGoogleIntentFor(admittedIntent);
    const browserGeneration = readPublicGeneration();
    const activeGeneration = () => isMounted() && epoch.current.current(generation) && !closingSession.current;
    const active = () => activeGeneration() && localStorage.getItem(LOGOUT_PENDING) !== "1" && localStorage.getItem(SESSION_CHANGED) === sessionRevision && readPublicGeneration() === browserGeneration && pendingLegacyIntent() === admittedIntent;
    setAuthToken("");
    setIsLoading(true);
    if (localStorage.getItem(LOGOUT_PENDING) === "1") {
      if (activeGeneration()) {
        clearLegacy(); applyUser(null);
        setAuthErrorCode("sign_out_unconfirmed"); setIsLoading(false);
      }
      return false;
    }
    if (admittedIntent && explicitLegacy?.intent !== admittedIntent && !directIntent) {
      if (activeGeneration()) {
        applyUser(null); setAuthErrorCode("legacy_sign_in_pending"); setIsLoading(false);
      }
      return false;
    }
    const stored = localStorage.getItem(AUTH_MODE);
    const lastMode: Mode | null = stored === "oidc" || stored === "legacy" ? stored : null;
    const storedBearer = localStorage.getItem("token");
    try {
      const result = await resolveAppIdentity({
        readOidc: () => readReply("/api/oidc/session"),
        readProfile: bearer => readReply(apiUrl("/api/auth/me"), bearer),
        lastMode: directIntent ? null : lastMode,
        legacyBearer: directIntent ? null : storedBearer,
        explicitLegacy,
        current: active,
        onOidc: () => {
          if (!active()) return;
          localStorage.removeItem("token");
          setAuthToken("");
          setWhatsAppAccessToken("");
          setAuthConfig(null);
          localStorage.setItem(AUTH_MODE, "oidc");
        },
      });
      if (!active()) return false;
      if (result.kind === "ready") {
        const identity = await identityFingerprint(result.mode, result.user.id, result.subject);
        if (!active()) return false;
        if (directIntent && (result.mode !== "legacy" || !canCompleteDirectGoogle({...directIntent,requiresChangedGeneration:directIntent.requiresChangedGeneration!==false || Boolean(localStorage.getItem(AUTH_IDENTITY_KEY))}, result.method, readLegacyPublicGeneration()))) {
          applyUser(null);
          setAuthErrorCode("legacy_sign_in_pending");
          return false;
        }
        if ((explicitLegacy && result.user.id !== explicitLegacy.expectedUserId) || !canAdoptVerifiedIdentity(result.mode, identity, localStorage.getItem(AUTH_IDENTITY_KEY), Boolean(explicitLegacy || directIntent))) {
          applyUser(null);
          setAuthErrorCode("session_authority_mismatch");
          return false;
        }
        const bearer = explicitLegacy?.bearer ?? storedBearer;
        if (result.bearer && (!bearer || (!explicitLegacy && localStorage.getItem("token") !== bearer))) {
          applyUser(null);
          setAuthErrorCode("session_unavailable");
          return false;
        }
        localStorage.setItem(AUTH_MODE, result.mode);
        if (result.bearer && bearer) {
          localStorage.setItem("token", bearer);
          setAuthToken(bearer);
        } else {
          localStorage.removeItem("token");
          setAuthToken("");
        }
        const previousIdentity = localStorage.getItem(AUTH_IDENTITY_KEY);
        if (explicitLegacy || directIntent || previousIdentity !== identity || !sessionRevision) {
          sessionRevision = crypto.randomUUID();
          localStorage.setItem(AUTH_IDENTITY_KEY, identity);
          localStorage.setItem(SESSION_CHANGED, sessionRevision);
        }
        const completedIntent = explicitLegacy?.intent ?? directIntent?.id;
        if (completedIntent) {
          // Complete only this intent. Never remove/overwrite a newer start.
          if (pendingLegacyIntent() !== completedIntent) return false;
          localStorage.setItem(LEGACY_INTENT_DONE_KEY, completedIntent);
          admittedIntent = null;
          if (pendingLegacyIntent()) return false;
        }
        applyUser(result.user, result.mode);
        confirmAppRequestAuthority(sessionRevision, identity, browserGeneration);
        restoreOwnedGraphConfig(identity);
        setAuthErrorCode(null);
        return true;
      } else {
        applyUser(null);
        setAuthToken("");
        if (result.kind === "anonymous") {
          clearLegacy();
          setAuthErrorCode(admittedIntent ? "legacy_sign_in_pending" : null);
        } else if (admittedIntent) {
          setAuthErrorCode("legacy_sign_in_pending");
        } else if (result.kind === "blocked" && result.code === "social_link_required") {
          setAuthErrorCode("social_link_required");
        } else setAuthErrorCode(result.kind === "blocked" ? result.code : "session_unavailable");
      }
    } catch {
      if (active()) { applyUser(null); setAuthToken(""); setAuthErrorCode(admittedIntent ? "legacy_sign_in_pending" : "session_unavailable"); }
    } finally {
      if (active()) setIsLoading(false);
      else if (activeGeneration() && localStorage.getItem(LOGOUT_PENDING) !== "1" && readPublicGeneration() !== browserGeneration) {
        // A new callback cookie can arrive before the other tab publishes its
        // validated identity revision. Recheck, never use the old account.
        applyUser(null);
        window.dispatchEvent(new Event("bw:app-authority-changed"));
      }
    }
    return false;
  }, [applyUser, clearLegacy, restoreOwnedGraphConfig]);

  useEffect(() => {
    let active = true;
    // Browser Graph credentials are not loaded until a matching canonical
    // identity has been verified by both BFF and backend.
    void verifySession(() => active);
    const storageChanged = (event: StorageEvent) => {
      if (event.key === null || event.key === LOGOUT_PENDING || event.key === SESSION_CHANGED || event.key === AUTH_IDENTITY_KEY || event.key === LEGACY_INTENT_KEY || event.key === LEGACY_INTENT_DONE_KEY || event.key === AUTH_MODE || event.key === "token") {
        // A different tab may have changed the account or grants even if the
        // canonical user id is unchanged. Invalidate this tab before rechecking.
        setAuthToken("");
        applyUser(null);
        void verifySession(() => active);
      }
    };
    const authorityChanged = () => {
      if (!active) return;
      setAuthToken("");
      applyUser(null);
      void verifySession(() => active);
    };
    const focused = () => { if (currentUser.current && !currentAppAuthority()) authorityChanged(); };
    const restored = (event: PageTransitionEvent) => {
      if (event.persisted) void verifySession(() => active);
    };
    window.addEventListener("storage", storageChanged);
    window.addEventListener("pageshow", restored);
    window.addEventListener("bw:app-authority-changed", authorityChanged);
    window.addEventListener("focus", focused);
    return () => {
      active = false; epoch.current.begin();
      window.removeEventListener("storage", storageChanged);
      window.removeEventListener("pageshow", restored);
      window.removeEventListener("bw:app-authority-changed", authorityChanged);
      window.removeEventListener("focus", focused);
    };
  }, [verifySession, applyUser]);

  const refreshSession = useCallback(async () => { await verifySession(); }, [verifySession]);

  const beginLegacyAuth = useCallback((): string | null => {
    if (closingSession.current || localStorage.getItem(LOGOUT_PENDING) === "1") return null;
    const intent = crypto.randomUUID();
    try {
      trackLegacyRequest(intent);
      if (localStorage.getItem(LOGOUT_PENDING) === "1") { settleLegacyRequest(intent,true); return null; }
    } catch { return null; }
    // Publish before the login/signup request can change the shared legacy cookie.
    // A completion for another/older intent can never release this one.
    localStorage.setItem(LEGACY_INTENT_KEY, intent);
    localStorage.setItem(SESSION_CHANGED, crypto.randomUUID());
    epoch.current.begin();
    setAuthToken("");
    // Close access immediately, but keep the initiating public form/mutation
    // mounted until its exact intent-specific response is validated. Private
    // providers cannot render without a verified user; the eventual confirmed
    // identity remounts the scoped query providers.
    if (currentUser.current) invalidateAppRequestScope();
    currentUser.current = null;
    currentMode.current = null;
    setUser(null);
    setIsAuthenticated(false);
    setWhatsAppAccessToken("");
    setAuthConfig(null);
    setActiveWorkspaceId(null);
    clearWorkspaceClientCaches();
    localStorage.removeItem("user");
    setAuthErrorCode("legacy_sign_in_pending");
    setIsLoading(false);
    return intent;
  }, []);

  const setSession = useCallback(async (nextUser: AppUser, token?: string, intent?: string): Promise<boolean> => {
    if (closingSession.current || localStorage.getItem(LOGOUT_PENDING) === "1" || !intent || pendingLegacyIntent() !== intent) return false;
    const verified = canonicalUser(nextUser);
    if (!verified) throw new Error("Invalid account session");
    epoch.current.begin();
    clearLegacy();
    applyUser(null);
    setAuthErrorCode("legacy_sign_in_pending");
    // No persisted bearer/default header before exact account and intent have
    // been independently checked. A different issuer cookie cannot complete it.
    return verifySession(() => true, { expectedUserId: verified.id, bearer: token, intent });
  }, [applyUser, clearLegacy, verifySession]);

  const updateOwnProfile = useCallback((profile: unknown, expectedScope: number): boolean => {
    if (closingSession.current || localStorage.getItem(LOGOUT_PENDING) === "1" ||
        currentAppRequestScope() !== expectedScope || !currentAppAuthority() || !currentUser.current || !currentMode.current) return false;
    const next = mergeVerifiedProfile(currentUser.current, profile);
    if (!next) return false;
    // The server authenticated the profile PATCH. A same-scope display edit
    // never starts a new session, writes a bearer, or re-grants permissions.
    applyUser(next, currentMode.current);
    return true;
  }, [applyUser]);

  const login = async (config: AuthConfig) => {
    try {
      const identity = localStorage.getItem(AUTH_IDENTITY_KEY);
      if (!identity || !currentAppAuthority() || !currentUser.current) throw new Error("A verified app account is required");
      setIsLoading(true);
      setWhatsAppAccessToken(config.accessToken);
      localStorage.setItem(GRAPH_OWNER_KEY, identity);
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
    const launchBefore = localStorage.getItem(LEGACY_LAST_LAUNCH_KEY);
    const outstandingBefore = Boolean(pendingLegacyIntent()) || hasOutstandingLegacyRequests();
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
        const startedIntent = localStorage.getItem(LEGACY_INTENT_KEY);
        const canceledLegacy = outstandingBefore || hasOutstandingLegacyRequests() || Boolean(pendingLegacyIntent()) || localStorage.getItem(LEGACY_LAST_LAUNCH_KEY) !== launchBefore;
        const tombstone = identityAfterConfirmedLogout(localStorage.getItem(AUTH_IDENTITY_KEY), canceledLegacy);
        if (startedIntent) localStorage.setItem(LEGACY_INTENT_DONE_KEY, startedIntent);
        localStorage.removeItem(AUTH_MODE);
        if (tombstone) localStorage.setItem(AUTH_IDENTITY_KEY, tombstone);
        else localStorage.removeItem(AUTH_IDENTITY_KEY);
        localStorage.setItem(SESSION_CHANGED, crypto.randomUUID());
        localStorage.removeItem(LOGOUT_PENDING);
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
    const identity = localStorage.getItem(AUTH_IDENTITY_KEY);
    if (!authConfig || !currentAppAuthority() || !graphConfigBelongsToIdentity(localStorage.getItem(GRAPH_OWNER_KEY), identity)) return;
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
        scopeEpoch,
        login,
        beginLegacyAuth,
        setSession,
        refreshSession,
        updateOwnProfile,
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
