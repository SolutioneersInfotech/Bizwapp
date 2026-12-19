export type WorkspaceRole = "owner" | "admin" | "manager" | "agent" | "viewer";

export interface WorkspaceSummary {
  id: string;
  name: string;
  slug: string;
  businessName?: string;
  businessCategory?: string;
  website?: string;
  timezone?: string;
  onboardingDismissed?: boolean;
  role: WorkspaceRole;
  isDefault?: boolean;
}

export interface WorkspaceMember {
  id: string;
  userId: string;
  role: WorkspaceRole;
  firstName: string;
  lastName: string;
  email: string;
  avatar: string;
}

const ACTIVE_WORKSPACE_KEY = "bw_active_workspace_id";
let memoryWorkspaceId: string | null = null;

export function getActiveWorkspaceId(): string | null {
  if (memoryWorkspaceId) return memoryWorkspaceId;
  if (typeof window !== "undefined") {
    const stored = localStorage.getItem(ACTIVE_WORKSPACE_KEY);
    if (stored) {
      memoryWorkspaceId = stored;
      return stored;
    }
  }
  return null;
}

export function setActiveWorkspaceId(workspaceId: string | null): void {
  memoryWorkspaceId = workspaceId;
  if (typeof window !== "undefined") {
    if (workspaceId) {
      localStorage.setItem(ACTIVE_WORKSPACE_KEY, workspaceId);
    } else {
      localStorage.removeItem(ACTIVE_WORKSPACE_KEY);
    }
  }
}

export function clearWorkspaceClientCaches(): void {
  if (typeof window === "undefined") return;
  for (const key of [
    "whatsapp_templates",
    "whatsapp_messages",
    "whatsapp_analytics",
    "whatsapp_contacts",
  ]) {
    localStorage.removeItem(key);
  }
}

export function canReadWorkspace(role: WorkspaceRole | null | undefined): boolean {
  return role === "owner" || role === "admin" || role === "manager" || role === "agent" || role === "viewer";
}

export function canWriteWorkspace(role: WorkspaceRole | null | undefined): boolean {
  return role === "owner" || role === "admin" || role === "manager" || role === "agent";
}

export function canAdminWorkspace(role: WorkspaceRole | null | undefined): boolean {
  return role === "owner" || role === "admin";
}

export function canOwnerWorkspace(role: WorkspaceRole | null | undefined): boolean {
  return role === "owner";
}
