"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Building2,
  Check,
  Copy,
  Loader2,
  Shield,
  Trash2,
  UserPlus,
} from "lucide-react";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { useToast } from "@/hooks/use-toast";
import { apiFetch } from "@/lib/api";
import type { WorkspaceMember, WorkspaceRole } from "@/lib/workspace";
import { WhatsAppAccountsManager } from "@/components/whatsapp/WhatsAppAccountsManager";

interface AuditItem {
  _id: string;
  action: string;
  targetType?: string;
  createdAt: string;
  metadata?: Record<string, unknown>;
}

export default function WorkspaceSettingsPage() {
  const {
    activeWorkspace,
    activeWorkspaceId,
    activeRole,
    canAdmin,
    canOwner,
    refreshWorkspaces,
    isLoading: wsLoading,
  } = useWorkspace();
  const { toast } = useToast();

  const [wsName, setWsName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [businessCategory, setBusinessCategory] = useState("");
  const [website, setWebsite] = useState("");
  const [timezone, setTimezone] = useState("UTC");
  const [savingWs, setSavingWs] = useState(false);

  const [transferTargetId, setTransferTargetId] = useState("");
  const [transferring, setTransferring] = useState(false);

  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [auditEvents, setAuditEvents] = useState<AuditItem[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [error, setError] = useState("");

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "agent" | "viewer">("agent");
  const [inviting, setInviting] = useState(false);
  const [inviteLink, setInviteLink] = useState("");
  const [copied, setCopied] = useState(false);

  const loadWorkspaceData = useCallback(async () => {
    if (!activeWorkspaceId) return;
    setLoadingMembers(true);
    setError("");
    try {
      const membersRes = await apiFetch<{ members: WorkspaceMember[] }>(
        `/api/auth/workspaces/${activeWorkspaceId}/members`,
      );
      setMembers(Array.isArray(membersRes?.members) ? membersRes.members : []);

      if (canAdmin) {
        const auditRes = await apiFetch<{ events: AuditItem[] }>(
          `/api/auth/workspaces/${activeWorkspaceId}/audit-events`,
        );
        setAuditEvents(Array.isArray(auditRes?.events) ? auditRes.events : []);
      } else {
        setAuditEvents([]);
      }
    } catch (err: any) {
      setError(err?.message || "Failed to load workspace details.");
    } finally {
      setLoadingMembers(false);
    }
  }, [activeWorkspaceId, canAdmin]);

  useEffect(() => {
    void loadWorkspaceData();
  }, [loadWorkspaceData]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspaceId || inviting) return;
    setInviting(true);
    setInviteLink("");
    try {
      const res = await apiFetch<{
        invitation: { inviteToken: string; email: string; role: string };
      }>(`/api/auth/workspaces/${activeWorkspaceId}/invitations`, {
        method: "POST",
        body: JSON.stringify({ email: inviteEmail.trim(), role: inviteRole }),
      });
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      setInviteLink(`${origin}/workspaces/invite?token=${res.invitation.inviteToken}`);
      setInviteEmail("");
      toast({
        title: "Invitation created",
        description: `Share the invite link with ${res.invitation.email}.`,
      });
      void loadWorkspaceData();
    } catch (err: any) {
      toast({
        title: "Invitation failed",
        description: err?.message || "Could not create invitation.",
        variant: "destructive",
      });
    } finally {
      setInviting(false);
    }
  };

  const handleRoleChange = async (memberId: string, role: WorkspaceRole) => {
    if (!activeWorkspaceId) return;
    try {
      await apiFetch(`/api/auth/workspaces/${activeWorkspaceId}/members/${memberId}`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      });
      toast({ title: "Role updated" });
      void loadWorkspaceData();
    } catch (err: any) {
      toast({
        title: "Update failed",
        description: err?.message || "Could not update role.",
        variant: "destructive",
      });
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    if (!activeWorkspaceId) return;
    try {
      await apiFetch(`/api/auth/workspaces/${activeWorkspaceId}/members/${memberId}`, {
        method: "DELETE",
      });
      toast({ title: "Member removed" });
      void loadWorkspaceData();
    } catch (err: any) {
      toast({
        title: "Removal failed",
        description: err?.message || "Could not remove member.",
        variant: "destructive",
      });
    }
  };

  useEffect(() => {
    if (activeWorkspace) {
      setWsName(activeWorkspace.name || "");
      setBusinessName(activeWorkspace.businessName || "");
      setBusinessCategory(activeWorkspace.businessCategory || "");
      setWebsite(activeWorkspace.website || "");
      setTimezone(activeWorkspace.timezone || "UTC");
    }
  }, [activeWorkspace]);

  const handleSaveWorkspaceSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspaceId || !wsName.trim()) return;
    setSavingWs(true);
    try {
      await apiFetch(`/api/auth/workspaces/${activeWorkspaceId}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: wsName.trim(),
          businessName: businessName.trim(),
          businessCategory: businessCategory.trim(),
          website: website.trim(),
          timezone: timezone.trim() || "UTC",
        }),
      });
      await refreshWorkspaces();
      toast({ title: "Workspace settings updated" });
    } catch (err: any) {
      toast({
        title: "Update failed",
        description: err?.message || "Could not update workspace details.",
        variant: "destructive",
      });
    } finally {
      setSavingWs(false);
    }
  };

  const handleTransferOwnership = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspaceId || !transferTargetId) return;
    setTransferring(true);
    try {
      await apiFetch(`/api/auth/workspaces/${activeWorkspaceId}/transfer-ownership`, {
        method: "POST",
        body: JSON.stringify({ targetUserId: transferTargetId }),
      });
      setTransferTargetId("");
      await Promise.all([refreshWorkspaces(), loadWorkspaceData()]);
      toast({
        title: "Ownership transferred",
        description: "Workspace ownership has been transferred and your role is now Admin.",
      });
    } catch (err: any) {
      toast({
        title: "Transfer failed",
        description: err?.message || "Could not transfer workspace ownership.",
        variant: "destructive",
      });
    } finally {
      setTransferring(false);
    }
  };

  const copyInviteLink = async () => {
    if (!inviteLink) return;
    await navigator.clipboard.writeText(inviteLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (wsLoading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm text-[#475569]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Loading workspace...
      </div>
    );
  }

  if (!activeWorkspace) {
    return (
      <div className="mx-auto max-w-3xl p-6">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center space-y-2">
          <Building2 className="mx-auto h-8 w-8 text-[#00875A]" />
          <h1 className="font-heading text-xl font-bold text-[#0F172A]">No Active Workspace</h1>
          <p className="text-sm text-[#475569]">
            Select or create a workspace from the sidebar to manage team members and roles.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#00875A]">
            Workspace &amp; Team
          </p>
          <h1 className="mt-1 font-heading text-2xl font-bold text-[#0F172A]">
            {activeWorkspace.name}
          </h1>
          <p className="text-xs text-[#475569]">Slug: {activeWorkspace.slug}</p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-1.5 text-xs font-semibold text-[#0F172A]">
          <Shield className="h-3.5 w-3.5 text-[#00875A]" />
          <span className="capitalize">Your role: {activeRole}</span>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* WhatsApp Business Accounts */}
      <WhatsAppAccountsManager />

      {canAdmin && (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4">
          <div className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-[#00875A]" />
            <h2 className="font-heading text-lg font-bold text-[#0F172A]">Invite Team Member</h2>
          </div>

          <form onSubmit={handleInvite} className="grid gap-3 sm:grid-cols-12">
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="teammate@company.com"
              className="sm:col-span-6 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00875A]"
            />
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as "admin" | "agent" | "viewer")}
              className="sm:col-span-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00875A]"
            >
              <option value="agent">Agent</option>
              <option value="viewer">Viewer</option>
              <option value="admin">Admin</option>
            </select>
            <button
              type="submit"
              disabled={inviting}
              className="sm:col-span-3 inline-flex items-center justify-center gap-2 rounded-xl bg-[#00875A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#064E3B] disabled:opacity-60"
            >
              {inviting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Generate Invite</span>
            </button>
          </form>

          {inviteLink && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#10B981]/30 bg-[#D1FAE5]/40 p-3 text-xs text-[#064E3B]">
              <span className="truncate font-mono">{inviteLink}</span>
              <button
                type="button"
                onClick={copyInviteLink}
                className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 font-semibold text-[#064E3B] border border-[#064E3B]/20"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? "Copied" : "Copy Link"}</span>
              </button>
            </div>
          )}
        </div>
      )}

      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4">
        <h2 className="font-heading text-lg font-bold text-[#0F172A]">
          Team Members ({members.length})
        </h2>

        {loadingMembers ? (
          <p className="text-sm text-[#475569]">Loading members...</p>
        ) : members.length === 0 ? (
          <p className="text-sm text-[#475569]">No active members in this workspace.</p>
        ) : (
          <div className="divide-y divide-[#E2E8F0]">
            {members.map((m) => (
              <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-semibold text-[#0F172A]">
                    {[m.firstName, m.lastName].filter(Boolean).join(" ") || m.email}
                  </p>
                  <p className="text-xs text-[#475569]">{m.email}</p>
                </div>

                <div className="flex items-center gap-2">
                  {canAdmin && (m.role !== "owner" || canOwner) ? (
                    <select
                      value={m.role}
                      onChange={(e) => void handleRoleChange(m.id, e.target.value as WorkspaceRole)}
                      className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-medium text-[#0F172A]"
                    >
                      {canOwner && <option value="owner">Owner</option>}
                      <option value="admin">Admin</option>
                      <option value="agent">Agent</option>
                      <option value="viewer">Viewer</option>
                    </select>
                  ) : (
                    <span className="rounded-full bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold capitalize text-[#475569]">
                      {m.role}
                    </span>
                  )}

                  {canAdmin && (m.role !== "owner" || canOwner) && (
                    <button
                      type="button"
                      onClick={() => void handleRemoveMember(m.id)}
                      title="Remove member"
                      className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {canAdmin && (
        <form
          onSubmit={(e) => void handleSaveWorkspaceSettings(e)}
          className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4"
        >
          <h2 className="font-heading text-lg font-bold text-[#0F172A]">
            Business Details &amp; Timezone
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-xs font-medium text-[#475569]">Workspace Name</label>
              <input
                type="text"
                required
                value={wsName}
                onChange={(e) => setWsName(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#00875A]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[#475569]">Legal / Business Name</label>
              <input
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="Acme Retail Pvt. Ltd."
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#00875A]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[#475569]">Industry / Category</label>
              <input
                type="text"
                value={businessCategory}
                onChange={(e) => setBusinessCategory(e.target.value)}
                placeholder="E-commerce, SaaS, Healthcare..."
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#00875A]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[#475569]">Website</label>
              <input
                type="url"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://example.com"
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#00875A]"
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-medium text-[#475569]">Workspace Timezone</label>
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#00875A]"
              >
                <option value="UTC">UTC</option>
                <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                <option value="America/New_York">America/New_York (ET)</option>
                <option value="America/Los_Angeles">America/Los_Angeles (PT)</option>
                <option value="Europe/London">Europe/London (GMT/BST)</option>
                <option value="Asia/Dubai">Asia/Dubai (GST)</option>
                <option value="Asia/Singapore">Asia/Singapore (SGT)</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingWs}
              className="inline-flex items-center gap-2 rounded-xl bg-[#00875A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#064E3B] disabled:opacity-60"
            >
              {savingWs ? "Saving..." : "Save Business Details"}
            </button>
          </div>
        </form>
      )}

      {canOwner && members.some((m) => m.role !== "owner") && (
        <form
          onSubmit={(e) => void handleTransferOwnership(e)}
          className="rounded-2xl border border-amber-200 bg-amber-50/40 p-6 space-y-3"
        >
          <h2 className="font-heading text-base font-bold text-[#0F172A]">
            Transfer Workspace Ownership
          </h2>
          <p className="text-xs text-[#475569]">
            Transfer ownership to another active workspace member. Your role will be changed to Admin.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={transferTargetId}
              onChange={(e) => setTransferTargetId(e.target.value)}
              required
              className="flex-1 min-w-[220px] rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]"
            >
              <option value="">Select new owner...</option>
              {members
                .filter((m) => m.role !== "owner")
                .map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {[m.firstName, m.lastName].filter(Boolean).join(" ") || m.email} ({m.role})
                  </option>
                ))}
            </select>
            <button
              type="submit"
              disabled={transferring || !transferTargetId}
              className="rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
            >
              {transferring ? "Transferring..." : "Transfer Ownership"}
            </button>
          </div>
        </form>
      )}

      {canAdmin && (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-3">
          <h2 className="font-heading text-lg font-bold text-[#0F172A]">Recent Audit Events</h2>
          {auditEvents.length === 0 ? (
            <p className="text-sm text-[#475569]">No audit events recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#E2E8F0] text-xs">
              {auditEvents.slice(0, 20).map((ev) => (
                <div key={ev._id} className="flex items-center justify-between gap-2 py-2">
                  <span className="font-mono font-medium text-[#0F172A]">{ev.action}</span>
                  <span className="text-[#475569]">
                    {new Date(ev.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
