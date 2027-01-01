"use client";

import type React from "react";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { apiFetch } from "@/lib/api";
import { currentAppAuthority, currentAppRequestScope } from "@/lib/auth-session-policy";
import {
  type WorkspaceRole,
  type WorkspaceSummary,
  canAdminWorkspace,
  canOwnerWorkspace,
  canWriteWorkspace,
  clearWorkspaceClientCaches,
  getActiveWorkspaceId,
  setActiveWorkspaceId,
} from "@/lib/workspace";
import {
  type WhatsAppAccountSummary,
  fetchWhatsAppAccounts,
} from "@/lib/whatsapp-accounts";
import { fetchWorkspacePermissions } from "@/lib/enterprise-api";
import {
  type EffectiveSubscriptionState,
  type PlanFeatures,
  fetchWorkspaceSubscription,
} from "@/lib/subscription-api";

interface WorkspaceContextType {
  workspaces: WorkspaceSummary[];
  activeWorkspace: WorkspaceSummary | null;
  activeWorkspaceId: string | null;
  activeRole: WorkspaceRole | null;
  whatsappAccounts: WhatsAppAccountSummary[];
  whatsappAccountsLoaded: boolean;
  whatsappAccountsLoading: boolean;
  whatsappAccountsError: string | null;
  selectedPhoneNumberId: string | null;
  setSelectedPhoneNumberId: (phoneNumberId: string | null) => void;
  refreshWhatsAppAccounts: () => Promise<void>;
  onboardingModalOpen: boolean;
  setOnboardingModalOpen: (open: boolean) => void;
  workspaceEpoch: number;
  isLoading: boolean;
  error: string | null;
  canWrite: boolean;
  canAdmin: boolean;
  canOwner: boolean;
  effectivePermissions: string[];
  permissionsLoaded: boolean;
  hasPermission: (permission: string) => boolean;
  subscriptionState: EffectiveSubscriptionState | null;
  hasEntitlement: (feature: keyof PlanFeatures) => boolean;
  refreshSubscription: () => Promise<void>;
  refreshWorkspaces: () => Promise<void>;
  switchWorkspace: (workspaceId: string) => Promise<void>;
  createWorkspace: (name: string) => Promise<WorkspaceSummary>;
}

const WorkspaceContext = createContext<WorkspaceContextType | undefined>(undefined);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading: authLoading, scopeEpoch } = useAuth();
  const queryClient = useQueryClient();
  const mounted = useRef(true);
  const current = useCallback(() => mounted.current && currentAppRequestScope() === scopeEpoch && (!isAuthenticated || currentAppAuthority()), [scopeEpoch, isAuthenticated]);
  const workspaceRead = useRef(0);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [activeWorkspaceIdState, setActiveWorkspaceIdState] = useState<string | null>(null);

  useEffect(() => {
    const saved = getActiveWorkspaceId();
    if (saved) setActiveWorkspaceIdState(saved);
  }, []);
  const [whatsappAccounts, setWhatsappAccounts] = useState<WhatsAppAccountSummary[]>([]);
  const [whatsappAccountsLoaded, setWhatsappAccountsLoaded] = useState(false);
  const [whatsappAccountsLoading, setWhatsappAccountsLoading] = useState(false);
  const [whatsappAccountsError, setWhatsappAccountsError] = useState<string | null>(null);
  const [onboardingModalOpen, setOnboardingModalOpen] = useState(false);
  const [selectedPhoneNumberId, setSelectedPhoneNumberId] = useState<string | null>(null);
  const [workspaceEpoch, setWorkspaceEpoch] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [effectivePermissions, setEffectivePermissions] = useState<string[]>([]);
  const [permissionsLoaded, setPermissionsLoaded] = useState(false);
  const [subscriptionState, setSubscriptionState] = useState<EffectiveSubscriptionState | null>(null);

  const resetClientCaches = useCallback(() => {
    clearWorkspaceClientCaches();
    setWhatsappAccounts([]);
    setWhatsappAccountsLoaded(false);
    setWhatsappAccountsError(null);
    setSelectedPhoneNumberId(null);
    setEffectivePermissions([]);
    setPermissionsLoaded(false);
    setSubscriptionState(null);
    void queryClient.cancelQueries();
    queryClient.clear();
    setWorkspaceEpoch((e) => e + 1);
  }, [queryClient]);

  const refreshWhatsAppAccounts = useCallback(async () => {
    if (!current()) return;
    const requestedWorkspace = getActiveWorkspaceId();
    const stillCurrent = () => current() && requestedWorkspace === getActiveWorkspaceId();
    if (!isAuthenticated) {
      setWhatsappAccounts([]);
      setWhatsappAccountsLoaded(false);
      setWhatsappAccountsError(null);
      setSelectedPhoneNumberId(null);
      return;
    }
    setWhatsappAccountsLoading(true);
    setWhatsappAccountsError(null);
    try {
      const accounts = await fetchWhatsAppAccounts();
      if (!stillCurrent()) return;
      setWhatsappAccounts(accounts);
      setWhatsappAccountsLoaded(true);
      const defaultAcc = accounts.find((a) => a.isDefault) || accounts[0] || null;
      setSelectedPhoneNumberId((prev) =>
        prev && accounts.some((a) => a.phoneNumberId === prev)
          ? prev
          : defaultAcc?.phoneNumberId || null,
      );
    } catch (err: any) {
      if (!stillCurrent()) return;
      // Never interpret failed account requests as disconnected status
      setWhatsappAccountsError(err?.message || "Failed to verify WhatsApp accounts");
      setWhatsappAccountsLoaded(false);
    } finally {
      if (stillCurrent()) setWhatsappAccountsLoading(false);
    }
  }, [isAuthenticated, current]);

  const refreshWorkspaces = useCallback(async () => {
    if (!current()) return;
    const generation = ++workspaceRead.current;
    const stillCurrent = () => current() && workspaceRead.current === generation;
    if (!isAuthenticated) {
      setWorkspaces([]);
      setActiveWorkspaceId(null);
      setActiveWorkspaceIdState(null);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const data = await apiFetch<{
        activeWorkspaceId?: string | null;
        workspaces?: WorkspaceSummary[];
      }>("/api/auth/workspaces");

      if (!stillCurrent()) return;
      const list = Array.isArray(data?.workspaces) ? data.workspaces : [];
      setWorkspaces(list);

      const currentStored = getActiveWorkspaceId();
      const validStored = list.find((w) => w.id === currentStored)?.id || null;
      const validReturned = list.find((w) => w.id === data?.activeWorkspaceId)?.id || null;
      const nextId = validStored || validReturned || list[0]?.id || null;

      setActiveWorkspaceId(nextId);
      setActiveWorkspaceIdState(nextId);
      if (nextId) {
        void refreshWhatsAppAccounts();
        void fetchWorkspacePermissions(nextId)
          .then((permRes) => {
            if (!stillCurrent() || getActiveWorkspaceId() !== nextId) return;
            setEffectivePermissions(Array.isArray(permRes?.effectivePermissions) ? permRes.effectivePermissions : []);
            setPermissionsLoaded(true);
          })
          .catch(() => {
            if (!stillCurrent() || getActiveWorkspaceId() !== nextId) return;
            setEffectivePermissions([]);
            setPermissionsLoaded(false);
          });
        void fetchWorkspaceSubscription(nextId)
          .then((subRes) => { if (stillCurrent() && getActiveWorkspaceId() === nextId) setSubscriptionState(subRes); })
          .catch(() => { if (stillCurrent() && getActiveWorkspaceId() === nextId) setSubscriptionState(null); });
      }
    } catch (err: any) {
      if (stillCurrent()) setError(err?.message || "Failed to load workspaces");
    } finally {
      if (stillCurrent()) setIsLoading(false);
    }
  }, [isAuthenticated, refreshWhatsAppAccounts, current]);

  useEffect(() => {
    if (authLoading || !current()) return;
    if (isAuthenticated) {
      void refreshWorkspaces();
    } else {
      setWorkspaces([]);
      setActiveWorkspaceId(null);
      setActiveWorkspaceIdState(null);
      resetClientCaches();
    }
  }, [authLoading, isAuthenticated, refreshWorkspaces, resetClientCaches, current]);

  useEffect(() => {
    const onDenied = () => {
      if (!current()) return;
      setError("You no longer have access to that workspace. Switched to your default workspace.");
      resetClientCaches();
      void refreshWorkspaces();
    };
    window.addEventListener("bw:workspace-access-denied", onDenied);
    return () => window.removeEventListener("bw:workspace-access-denied", onDenied);
  }, [refreshWorkspaces, resetClientCaches, current]);

  const switchWorkspace = useCallback(
    async (workspaceId: string) => {
      if (!current() || !workspaceId || workspaceId === activeWorkspaceIdState) return;
      await apiFetch("/api/auth/workspaces/switch", {
        method: "POST",
        body: JSON.stringify({ workspaceId }),
      });
      if (!current()) return;
      setActiveWorkspaceId(workspaceId);
      setActiveWorkspaceIdState(workspaceId);
      resetClientCaches();
      await refreshWorkspaces();
    },
    [activeWorkspaceIdState, refreshWorkspaces, resetClientCaches, current],
  );

  const createWorkspace = useCallback(
    async (name: string) => {
      if (!current()) throw new Error("Workspace session changed");
      const res = await apiFetch<{ workspace: WorkspaceSummary }>("/api/auth/workspaces", {
        method: "POST",
        body: JSON.stringify({ name }),
      });
      if (!current()) return res.workspace;
      setActiveWorkspaceId(res.workspace.id);
      setActiveWorkspaceIdState(res.workspace.id);
      resetClientCaches();
      await refreshWorkspaces();
      return res.workspace;
    },
    [refreshWorkspaces, resetClientCaches, current],
  );

  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w.id === activeWorkspaceIdState) || workspaces[0] || null,
    [workspaces, activeWorkspaceIdState],
  );

  const activeRole = activeWorkspace?.role || null;

  const hasPermission = useCallback(
    (permission: string) => {
      if (activeRole === "owner") return true;
      if (permissionsLoaded) {
        return effectivePermissions.includes("*") || effectivePermissions.includes(permission);
      }
      // Conservative fallback while permissions are loading
      if (activeRole === "admin") {
        return permission !== "workspace:delete" && permission !== "workspace:transfer";
      }
      return false;
    },
    [activeRole, effectivePermissions, permissionsLoaded],
  );

  const hasEntitlement = useCallback(
    (feature: keyof PlanFeatures) => {
      if (!subscriptionState || !subscriptionState.enforced) return true;
      if (subscriptionState.inactiveStatus) return false;
      return subscriptionState.features?.[feature] === true;
    },
    [subscriptionState],
  );

  const refreshSubscription = useCallback(async () => {
    const id = activeWorkspace?.id || activeWorkspaceIdState;
    if (!id || !current()) return;
    const subRes = await fetchWorkspaceSubscription(id);
    if (current() && getActiveWorkspaceId() === id) setSubscriptionState(subRes);
  }, [activeWorkspace?.id, activeWorkspaceIdState, current]);

  return (
    <WorkspaceContext.Provider
      value={{
        workspaces,
        activeWorkspace,
        activeWorkspaceId: activeWorkspace?.id || activeWorkspaceIdState,
        activeRole,
        whatsappAccounts,
        whatsappAccountsLoaded,
        whatsappAccountsLoading,
        whatsappAccountsError,
        selectedPhoneNumberId,
        setSelectedPhoneNumberId,
        refreshWhatsAppAccounts,
        onboardingModalOpen,
        setOnboardingModalOpen,
        workspaceEpoch,
        isLoading,
        error,
        canWrite: canWriteWorkspace(activeRole),
        canAdmin: canAdminWorkspace(activeRole),
        canOwner: canOwnerWorkspace(activeRole),
        effectivePermissions,
        permissionsLoaded,
        hasPermission,
        subscriptionState,
        hasEntitlement,
        refreshSubscription,
        refreshWorkspaces,
        switchWorkspace,
        createWorkspace,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used within a WorkspaceProvider");
  }
  return ctx;
}
