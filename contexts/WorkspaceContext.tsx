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

interface WorkspaceContextType {
  workspaces: WorkspaceSummary[];
  activeWorkspace: WorkspaceSummary | null;
  activeWorkspaceId: string | null;
  activeRole: WorkspaceRole | null;
  whatsappAccounts: WhatsAppAccountSummary[];
  selectedPhoneNumberId: string | null;
  setSelectedPhoneNumberId: (phoneNumberId: string | null) => void;
  refreshWhatsAppAccounts: () => Promise<void>;
  workspaceEpoch: number;
  isLoading: boolean;
  error: string | null;
  canWrite: boolean;
  canAdmin: boolean;
  canOwner: boolean;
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
  const [selectedPhoneNumberId, setSelectedPhoneNumberId] = useState<string | null>(null);
  const [workspaceEpoch, setWorkspaceEpoch] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resetClientCaches = useCallback(() => {
    clearWorkspaceClientCaches();
    setWhatsappAccounts([]);
    setSelectedPhoneNumberId(null);
    void queryClient.cancelQueries();
    queryClient.clear();
    setWorkspaceEpoch((e) => e + 1);
  }, [queryClient]);

  const refreshWhatsAppAccounts = useCallback(async () => {
    if (!isAuthenticated) {
      setWhatsappAccounts([]);
      setSelectedPhoneNumberId(null);
      return;
    }
    try {
      const accounts = await fetchWhatsAppAccounts();
      setWhatsappAccounts(accounts);
      const defaultAcc = accounts.find((a) => a.isDefault) || accounts[0] || null;
      setSelectedPhoneNumberId((prev) =>
        prev && accounts.some((a) => a.phoneNumberId === prev)
          ? prev
          : defaultAcc?.phoneNumberId || null,
      );
    } catch {
      setWhatsappAccounts([]);
      setSelectedPhoneNumberId(null);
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

  return (
    <WorkspaceContext.Provider
      value={{
        workspaces,
        activeWorkspace,
        activeWorkspaceId: activeWorkspace?.id || activeWorkspaceIdState,
        activeRole,
        whatsappAccounts,
        selectedPhoneNumberId,
        setSelectedPhoneNumberId,
        refreshWhatsAppAccounts,
        workspaceEpoch,
        isLoading,
        error,
        canWrite: canWriteWorkspace(activeRole),
        canAdmin: canAdminWorkspace(activeRole),
        canOwner: canOwnerWorkspace(activeRole),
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
