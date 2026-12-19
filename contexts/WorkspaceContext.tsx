"use client";

import type React from "react";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { apiFetch } from "@/lib/api";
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
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const queryClient = useQueryClient();

  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [activeWorkspaceIdState, setActiveWorkspaceIdState] = useState<string | null>(() =>
    getActiveWorkspaceId(),
  );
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
      setWhatsappAccounts(accounts);
      setWhatsappAccountsLoaded(true);
      const defaultAcc = accounts.find((a) => a.isDefault) || accounts[0] || null;
      setSelectedPhoneNumberId((prev) =>
        prev && accounts.some((a) => a.phoneNumberId === prev)
          ? prev
          : defaultAcc?.phoneNumberId || null,
      );
    } catch (err: any) {
      // Never interpret failed account requests as disconnected status
      setWhatsappAccountsError(err?.message || "Failed to verify WhatsApp accounts");
      setWhatsappAccountsLoaded(false);
    } finally {
      setWhatsappAccountsLoading(false);
    }
  }, [isAuthenticated]);

  const refreshWorkspaces = useCallback(async () => {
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

      const list = Array.isArray(data?.workspaces) ? data.workspaces : [];
      setWorkspaces(list);

      const currentStored = getActiveWorkspaceId();
      const validStored = list.find((w) => w.id === currentStored)?.id || null;
      const nextId = validStored || data?.activeWorkspaceId || list[0]?.id || null;

      setActiveWorkspaceId(nextId);
      setActiveWorkspaceIdState(nextId);
      if (nextId) {
        void refreshWhatsAppAccounts();
        void fetchWorkspacePermissions(nextId)
          .then((permRes) => {
            setEffectivePermissions(Array.isArray(permRes?.effectivePermissions) ? permRes.effectivePermissions : []);
            setPermissionsLoaded(true);
          })
          .catch(() => {
            setEffectivePermissions([]);
            setPermissionsLoaded(false);
          });
        void fetchWorkspaceSubscription(nextId)
          .then((subRes) => setSubscriptionState(subRes))
          .catch(() => setSubscriptionState(null));
      }
    } catch (err: any) {
      setError(err?.message || "Failed to load workspaces");
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (authLoading) return;
    if (isAuthenticated) {
      void refreshWorkspaces();
    } else {
      setWorkspaces([]);
      setActiveWorkspaceId(null);
      setActiveWorkspaceIdState(null);
      resetClientCaches();
    }
  }, [authLoading, isAuthenticated, refreshWorkspaces, resetClientCaches]);

  useEffect(() => {
    const onDenied = () => {
      setError("You no longer have access to that workspace. Switched to your default workspace.");
      resetClientCaches();
      void refreshWorkspaces();
    };
    window.addEventListener("bw:workspace-access-denied", onDenied);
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
    if (!id) return;
    const subRes = await fetchWorkspaceSubscription(id);
    setSubscriptionState(subRes);
  }, [activeWorkspace?.id, activeWorkspaceIdState]);

  return () => window.removeEventListener("bw:workspace-access-denied", onDenied);
  }, [refreshWorkspaces, resetClientCaches]);

  const switchWorkspace = useCallback(
    async (workspaceId: string) => {
      if (!workspaceId || workspaceId === activeWorkspaceIdState) return;
      await apiFetch("/api/auth/workspaces/switch", {
        method: "POST",
        body: JSON.stringify({ workspaceId }),
      });
      setActiveWorkspaceId(workspaceId);
      setActiveWorkspaceIdState(workspaceId);
      resetClientCaches();
      await refreshWorkspaces();
    },
    [activeWorkspaceIdState, refreshWorkspaces, resetClientCaches],
  );

  const createWorkspace = useCallback(
    async (name: string) => {
      const res = await apiFetch<{ workspace: WorkspaceSummary }>("/api/auth/workspaces", {
        method: "POST",
        body: JSON.stringify({ name }),
      });
      setActiveWorkspaceId(res.workspace.id);
      setActiveWorkspaceIdState(res.workspace.id);
      resetClientCaches();
      await refreshWorkspaces();
      return res.workspace;
    },
    [refreshWorkspaces, resetClientCaches],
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
    if (!id) return;
    const subRes = await fetchWorkspaceSubscription(id);
    setSubscriptionState(subRes);
  }, [activeWorkspace?.id, activeWorkspaceIdState]);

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
