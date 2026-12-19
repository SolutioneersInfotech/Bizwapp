"use client";

import type React from "react";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Clock,
  CreditCard,
  GitBranch,
  KeyRound,
  ListPlus,
  MessageSquare,
  ScrollText,
  Settings2,
  Shield,
  Users,
} from "lucide-react";
import { WhatsAppAccountsManager } from "@/components/whatsapp/WhatsAppAccountsManager";
import { MembersTeamsTab, type EnterpriseInvitation, type EnterpriseMember } from "@/components/settings/MembersTeamsTab";
import { RolesPermissionsTab } from "@/components/settings/RolesPermissionsTab";
import { RoutingSlaTab } from "@/components/settings/RoutingSlaTab";
import { AuditKeysTab } from "@/components/settings/AuditKeysTab";
import { CustomFieldsTab } from "@/components/settings/CustomFieldsTab";
import { BillingSubscriptionTab } from "@/components/settings/BillingSubscriptionTab";
import {
  ErrorState,
  LoadingState,
  PageContainer,
  PageHeader,
} from "@/components/layout/PagePrimitives";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/contexts/AuthContext";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { useToast } from "@/hooks/use-toast";
import { apiFetch } from "@/lib/api";
import {
  type AuditLogEntry,
  type CustomFieldDefinitionSummary,
  type CustomRoleSummary,
  type RoutingRuleSummary,
  type SavedReplySummary,
  type SlaPolicySummary,
  type TeamSummary,
  type WorkspaceApiKeySummary,
  fetchAuditLogs,
  fetchCustomFields,
  fetchRoutingRules,
  fetchSavedReplies,
  fetchSlaPolicies,
  fetchWorkspaceApiKeys,
  fetchWorkspacePermissions,
  fetchWorkspaceRoles,
  fetchWorkspaceTeams,
} from "@/lib/enterprise-api";

type SettingsSectionId =
  | "general"
  | "messaging"
  | "custom-fields"
  | "members"
  | "roles"
  | "routing"
  | "sla"
  | "audit"
  | "apikeys"
  | "billing";

export default function WorkspaceSettingsPage() {
  const { user } = useAuth();
  const {
    activeWorkspace,
    activeWorkspaceId,
    canAdmin,
    canOwner,
    hasPermission,
    refreshWorkspaces,
    isLoading: wsLoading,
  } = useWorkspace();
  const { toast } = useToast();

  const [section, setSection] = useState<SettingsSectionId>("members");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const requested = new URLSearchParams(window.location.search).get("section");
    if (
      requested &&
      ["general", "messaging", "custom-fields", "members", "roles", "routing", "sla", "audit", "apikeys", "billing"].includes(requested)
    ) {
      setSection(requested as SettingsSectionId);
    }
  }, []);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // General workspace form
  const [wsName, setWsName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [businessCategory, setBusinessCategory] = useState("");
  const [website, setWebsite] = useState("");
  const [timezone, setTimezone] = useState("UTC");
  const [savingWs, setSavingWs] = useState(false);
  const [transferTargetId, setTransferTargetId] = useState("");
  const [transferring, setTransferring] = useState(false);

  // Enterprise collections
  const [members, setMembers] = useState<EnterpriseMember[]>([]);
  const [invitations, setInvitations] = useState<EnterpriseInvitation[]>([]);
  const [teams, setTeams] = useState<TeamSummary[]>([]);
  const [builtInRoles, setBuiltInRoles] = useState<Record<string, string[]>>({});
  const [customRoles, setCustomRoles] = useState<CustomRoleSummary[]>([]);
  const [allPermissions, setAllPermissions] = useState<string[]>([]);
  const [routingRules, setRoutingRules] = useState<RoutingRuleSummary[]>([]);
  const [slaPolicies, setSlaPolicies] = useState<SlaPolicySummary[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [apiKeys, setApiKeys] = useState<WorkspaceApiKeySummary[]>([]);
  const [customFields, setCustomFields] = useState<CustomFieldDefinitionSummary[]>([]);
  const [savedReplies, setSavedReplies] = useState<SavedReplySummary[]>([]);

  const canManageTeam = hasPermission("team:manage") || canAdmin;
  const canReadTeam = hasPermission("team:read") || canManageTeam;
  const canManageRoles = hasPermission("roles:manage") || canAdmin;
  const canReadAudit = hasPermission("audit:read") || canAdmin;
  const canManageApiKeys = hasPermission("apikeys:manage") || canAdmin;
  const canWriteContacts = hasPermission("contacts:write") || canAdmin;
  const canReplyInbox = hasPermission("inbox:reply") || canAdmin;

  useEffect(() => {
    if (activeWorkspace) {
      setWsName(activeWorkspace.name || "");
      setBusinessName(activeWorkspace.businessName || "");
      setBusinessCategory(activeWorkspace.businessCategory || "");
      setWebsite(activeWorkspace.website || "");
      setTimezone(activeWorkspace.timezone || "UTC");
    }
  }, [activeWorkspace]);

  const loadEnterpriseData = useCallback(async () => {
    if (!activeWorkspaceId) return;
    setLoading(true);
    setError("");
    try {
      const [
        membersRes,
        permCatalog,
        rolesRes,
        teamsRes,
        rulesRes,
        slaRes,
        fieldsRes,
        repliesRes,
        auditRes,
        keysRes,
      ] = await Promise.all([
        apiFetch<{ members: EnterpriseMember[]; invitations?: EnterpriseInvitation[] }>(
          `/api/auth/workspaces/${activeWorkspaceId}/members`,
        ),
        fetchWorkspacePermissions(activeWorkspaceId).catch(() => null),
        canReadTeam ? fetchWorkspaceRoles(activeWorkspaceId).catch(() => null) : Promise.resolve(null),
        canReadTeam ? fetchWorkspaceTeams(activeWorkspaceId).catch(() => []) : Promise.resolve([]),
        canReadTeam ? fetchRoutingRules(activeWorkspaceId).catch(() => []) : Promise.resolve([]),
        canReadTeam ? fetchSlaPolicies(activeWorkspaceId).catch(() => []) : Promise.resolve([]),
        fetchCustomFields(activeWorkspaceId).catch(() => []),
        fetchSavedReplies(activeWorkspaceId).catch(() => []),
        canReadAudit ? fetchAuditLogs(activeWorkspaceId, { limit: 50 }).catch(() => null) : Promise.resolve(null),
        canManageApiKeys ? fetchWorkspaceApiKeys(activeWorkspaceId).catch(() => []) : Promise.resolve([]),
      ]);

      setMembers(Array.isArray(membersRes?.members) ? membersRes.members : []);
      setInvitations(Array.isArray(membersRes?.invitations) ? membersRes.invitations : []);
      if (permCatalog) {
        setAllPermissions(permCatalog.permissions || []);
        setBuiltInRoles(permCatalog.builtInRoles || {});
      }
      if (rolesRes) {
        if (Array.isArray(rolesRes.builtIn)) {
          const map: Record<string, string[]> = {};
          for (const item of rolesRes.builtIn as unknown as Array<{ slug?: string; name?: string; permissions?: string[] }>) {
            const key = item.slug || item.name || "";
            if (key) map[key] = Array.isArray(item.permissions) ? item.permissions : [];
          }
          setBuiltInRoles(map);
        } else {
          setBuiltInRoles(rolesRes.builtIn || permCatalog?.builtInRoles || {});
        }
        setCustomRoles(rolesRes.custom || []);
      }
      setTeams(teamsRes);
      setRoutingRules(rulesRes);
      setSlaPolicies(slaRes);
      setCustomFields(fieldsRes);
      setSavedReplies(repliesRes);
      setAuditLogs(auditRes?.logs || []);
      setApiKeys(keysRes);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load workspace settings.");
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId, canReadTeam, canReadAudit, canManageApiKeys]);

  useEffect(() => {
    void loadEnterpriseData();
  }, [loadEnterpriseData]);

  const handleSaveGeneral = async (e: React.FormEvent) => {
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
    } catch (err: unknown) {
      toast({
        title: "Update failed",
        description: err instanceof Error ? err.message : "Could not update workspace details.",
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
      await Promise.all([refreshWorkspaces(), loadEnterpriseData()]);
      toast({
        title: "Ownership transferred",
        description: "Workspace ownership has been transferred and your role is now Admin.",
      });
    } catch (err: unknown) {
      toast({
        title: "Transfer failed",
        description: err instanceof Error ? err.message : "Could not transfer ownership.",
        variant: "destructive",
      });
    } finally {
      setTransferring(false);
    }
  };

  if (wsLoading && !activeWorkspace) {
    return (
      <PageContainer>
        <LoadingState label="Loading workspace settings..." />
      </PageContainer>
    );
  }

  if (!activeWorkspaceId) {
    return (
      <PageContainer>
        <ErrorState
          title="No active workspace"
          message="Select or create a workspace to configure settings."
        />
      </PageContainer>
    );
  }

  const navGroups: Array<{
    label: string;
    items: Array<{ id: SettingsSectionId; label: string; icon: React.ComponentType<{ className?: string }>; visible: boolean }>;
  }> = [
    {
      label: "WORKSPACE",
      items: [
        { id: "general", label: "General", icon: Settings2, visible: true },
        { id: "messaging", label: "Messaging accounts", icon: MessageSquare, visible: true },
        { id: "custom-fields", label: "Custom fields & replies", icon: ListPlus, visible: true },
      ],
    },
    {
      label: "TEAM MANAGEMENT",
      items: [
        { id: "members", label: "Members & teams", icon: Users, visible: canReadTeam },
        { id: "roles", label: "Roles & permissions", icon: Shield, visible: canReadTeam },
        { id: "routing", label: "Routing rules", icon: GitBranch, visible: canReadTeam },
        { id: "sla", label: "Business hours & SLA", icon: Clock, visible: canReadTeam },
      ],
    },
    {
      label: "ADMINISTRATION",
      items: [
        { id: "audit", label: "Audit logs", icon: ScrollText, visible: canReadAudit },
        { id: "apikeys", label: "API keys", icon: KeyRound, visible: canManageApiKeys },
        { id: "billing", label: "Billing & subscription", icon: CreditCard, visible: true },
      ],
    },
  ];

  const currentUserId =
    (user as { id?: string; _id?: string } | null)?.id || (user as { _id?: string } | null)?._id;

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Settings"
        description={`Manage ${activeWorkspace?.name || "your workspace"} configuration, team access, routing, and security.`}
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link href="/settings">Account settings</Link>
          </Button>
        }
      />

      {error && <ErrorState message={error} onRetry={() => void loadEnterpriseData()} />}

      <div className="flex flex-col gap-6 lg:flex-row">
        {/* Sub-navigation */}
        <aside className="w-full shrink-0 lg:w-60">
          <div className="rounded-xl border border-border bg-card p-3 space-y-5">
            {navGroups.map((group) => {
              const visibleItems = group.items.filter((item) => item.visible);
              if (visibleItems.length === 0) return null;
              return (
                <div key={group.label} className="space-y-1">
                  <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {group.label}
                  </div>
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    const active = section === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSection(item.id)}
                        className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${
                          active
                            ? "bg-[#00875A]/10 font-medium text-[#00875A]"
                            : "text-foreground/80 hover:bg-muted hover:text-foreground"
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </aside>

        {/* Active Panel */}
        <div className="min-w-0 flex-1 space-y-6">
          {loading && members.length === 0 ? (
            <LoadingState label="Loading workspace configuration..." />
          ) : null}

          {section === "general" && (
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base font-semibold">Workspace details</CardTitle>
                  <CardDescription>
                    Update your business profile, website, and default reporting timezone.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={(e) => void handleSaveGeneral(e)} className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="ws-name">Workspace name</Label>
                      <Input
                        id="ws-name"
                        required
                        disabled={!canAdmin}
                        value={wsName}
                        onChange={(e) => setWsName(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="ws-business">Business name</Label>
                      <Input
                        id="ws-business"
                        disabled={!canAdmin}
                        value={businessName}
                        onChange={(e) => setBusinessName(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="ws-category">Category</Label>
                      <Input
                        id="ws-category"
                        disabled={!canAdmin}
                        value={businessCategory}
                        onChange={(e) => setBusinessCategory(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="ws-website">Website</Label>
                      <Input
                        id="ws-website"
                        disabled={!canAdmin}
                        value={website}
                        onChange={(e) => setWebsite(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="ws-tz">Timezone</Label>
                      <Input
                        id="ws-tz"
                        disabled={!canAdmin}
                        value={timezone}
                        onChange={(e) => setTimezone(e.target.value)}
                      />
                    </div>
                    {canAdmin && (
                      <div className="sm:col-span-2 flex justify-end">
                        <Button
                          type="submit"
                          disabled={savingWs}
                          className="bg-[#00875A] text-white hover:bg-[#064E3B]"
                        >
                          {savingWs ? "Saving..." : "Save changes"}
                        </Button>
                      </div>
                    )}
                  </form>
                </CardContent>
              </Card>

              {canOwner && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base font-semibold">Transfer ownership</CardTitle>
                    <CardDescription>
                      Transfer full workspace ownership to another active member. Your role becomes Admin.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={(e) => void handleTransferOwnership(e)} className="flex flex-col gap-3 sm:flex-row sm:items-end">
                      <div className="flex-1 space-y-1.5">
                        <Label htmlFor="transfer-target">New owner</Label>
                        <Select value={transferTargetId} onValueChange={setTransferTargetId}>
                          <SelectTrigger id="transfer-target">
                            <SelectValue placeholder="Select a workspace member" />
                          </SelectTrigger>
                          <SelectContent>
                            {members
                              .filter((m) => m.role !== "owner")
                              .map((m) => (
                                <SelectItem key={m.userId} value={m.userId}>
                                  {[m.firstName, m.lastName].filter(Boolean).join(" ").trim() || m.email}
                                </SelectItem>
                              ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <Button type="submit" variant="destructive" disabled={!transferTargetId || transferring}>
                        {transferring ? "Transferring..." : "Transfer ownership"}
                      </Button>
                    </form>
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {section === "messaging" && <WhatsAppAccountsManager />}

          {section === "custom-fields" && (
            <CustomFieldsTab
              workspaceId={activeWorkspaceId}
              customFields={customFields}
              savedReplies={savedReplies}
              canWriteContacts={canWriteContacts}
              canReplyInbox={canReplyInbox}
              onRefresh={loadEnterpriseData}
            />
          )}

          {section === "members" && (
            <MembersTeamsTab
              workspaceId={activeWorkspaceId}
              members={members}
              invitations={invitations}
              teams={teams}
              customRoles={customRoles}
              canManageTeam={canManageTeam}
              canOwner={canOwner}
              currentUserId={currentUserId}
              onRefresh={loadEnterpriseData}
            />
          )}

          {section === "roles" && (
            <RolesPermissionsTab
              workspaceId={activeWorkspaceId}
              builtInRoles={builtInRoles}
              customRoles={customRoles}
              allPermissions={allPermissions}
              canManageRoles={canManageRoles}
              onRefresh={loadEnterpriseData}
            />
          )}

          {(section === "routing" || section === "sla") && (
            <RoutingSlaTab
              workspaceId={activeWorkspaceId}
              mode={section}
              rules={routingRules}
              policies={slaPolicies}
              teams={teams}
              canManageTeam={canManageTeam}
              onRefresh={loadEnterpriseData}
            />
          )}

          {(section === "audit" || section === "apikeys") && (
            <AuditKeysTab
              workspaceId={activeWorkspaceId}
              mode={section === "audit" ? "audit" : "apikeys"}
              auditLogs={auditLogs}
              apiKeys={apiKeys}
              allPermissions={allPermissions}
              canManageKeys={canManageApiKeys}
              onRefresh={loadEnterpriseData}
            />
          )}

          {section === "billing" && <BillingSubscriptionTab />}
        </div>
      </div>
    </PageContainer>
  );
}
