"use client";

import { useState } from "react";
import { Plus, RefreshCw, Shield, Trash2, UserCheck, UserMinus, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import {
  type CustomRoleSummary,
  type TeamSummary,
  createWorkspaceTeam,
  deleteWorkspaceTeam,
  resendWorkspaceInvitation,
  revokeWorkspaceInvitation,
  updateMemberStatus,
  updateWorkspaceTeam,
} from "@/lib/enterprise-api";
import { apiFetch } from "@/lib/api";

export interface EnterpriseMember {
  id: string;
  userId: string;
  role: string;
  customRoleId?: string | null;
  customRoleName?: string | null;
  teamIds?: string[];
  status?: "active" | "inactive";
  firstName: string;
  lastName: string;
  email: string;
}

export interface EnterpriseInvitation {
  id: string;
  email: string;
  role: string;
  expiresAt: string;
}

interface MembersTeamsTabProps {
  workspaceId: string;
  members: EnterpriseMember[];
  invitations: EnterpriseInvitation[];
  teams: TeamSummary[];
  customRoles: CustomRoleSummary[];
  canManageTeam: boolean;
  canOwner: boolean;
  currentUserId?: string;
  onRefresh: () => Promise<void>;
}

export function MembersTeamsTab({
  workspaceId,
  members,
  invitations,
  teams,
  customRoles,
  canManageTeam,
  canOwner,
  currentUserId,
  onRefresh,
}: MembersTeamsTabProps) {
  const { toast } = useToast();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("agent");
  const [inviting, setInviting] = useState(false);

  const [teamDialogOpen, setTeamDialogOpen] = useState(false);
  const [editingTeam, setEditingTeam] = useState<TeamSummary | null>(null);
  const [teamName, setTeamName] = useState("");
  const [teamDesc, setTeamDesc] = useState("");
  const [teamMemberIds, setTeamMemberIds] = useState<string[]>([]);
  const [savingTeam, setSavingTeam] = useState(false);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setInviting(true);
    try {
      await apiFetch(`/api/auth/workspaces/${workspaceId}/invitations`, {
        method: "POST",
        body: JSON.stringify({ email: inviteEmail.trim(), role: inviteRole }),
      });
      toast({ title: "Invitation sent", description: `Invited ${inviteEmail.trim()} as ${inviteRole}.` });
      setInviteEmail("");
      setInviteOpen(false);
      await onRefresh();
    } catch (err: unknown) {
      toast({
        title: "Invite failed",
        description: err instanceof Error ? err.message : "Could not send invitation.",
        variant: "destructive",
      });
    } finally {
      setInviting(false);
    }
  };

  const handleRoleChange = async (memberId: string, role: string) => {
    try {
      await apiFetch(`/api/auth/workspaces/${workspaceId}/members/${memberId}`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      });
      toast({ title: "Member role updated" });
      await onRefresh();
    } catch (err: unknown) {
      toast({
        title: "Role update failed",
        description: err instanceof Error ? err.message : "Could not update role.",
        variant: "destructive",
      });
    }
  };

  const handleStatusToggle = async (member: EnterpriseMember) => {
    const nextStatus = member.status === "inactive" ? "active" : "inactive";
    try {
      await updateMemberStatus(workspaceId, member.id, nextStatus);
      toast({ title: `Member ${nextStatus === "active" ? "reactivated" : "deactivated"}` });
      await onRefresh();
    } catch (err: unknown) {
      toast({
        title: "Status update failed",
        description: err instanceof Error ? err.message : "Could not update member status.",
        variant: "destructive",
      });
    }
  };

  const handleRemoveMember = async (member: EnterpriseMember) => {
    try {
      await apiFetch(`/api/auth/workspaces/${workspaceId}/members/${member.id}`, {
        method: "DELETE",
      });
      toast({ title: "Member removed" });
      await onRefresh();
    } catch (err: unknown) {
      toast({
        title: "Remove failed",
        description: err instanceof Error ? err.message : "Could not remove member.",
        variant: "destructive",
      });
    }
  };

  const openTeamDialog = (team?: TeamSummary) => {
    if (team) {
      setEditingTeam(team);
      setTeamName(team.name);
      setTeamDesc(team.description || "");
      setTeamMemberIds(team.memberUserIds || []);
    } else {
      setEditingTeam(null);
      setTeamName("");
      setTeamDesc("");
      setTeamMemberIds([]);
    }
    setTeamDialogOpen(true);
  };

  const handleSaveTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamName.trim()) return;
    setSavingTeam(true);
    try {
      if (editingTeam) {
        await updateWorkspaceTeam(workspaceId, editingTeam._id, {
          name: teamName.trim(),
          description: teamDesc.trim(),
          memberUserIds: teamMemberIds,
        });
        toast({ title: "Team updated" });
      } else {
        await createWorkspaceTeam(workspaceId, {
          name: teamName.trim(),
          description: teamDesc.trim(),
          memberUserIds: teamMemberIds,
        });
        toast({ title: "Team created" });
      }
      setTeamDialogOpen(false);
      await onRefresh();
    } catch (err: unknown) {
      toast({
        title: "Team save failed",
        description: err instanceof Error ? err.message : "Could not save team.",
        variant: "destructive",
      });
    } finally {
      setSavingTeam(false);
    }
  };

  const handleDeleteTeam = async (teamId: string) => {
    try {
      await deleteWorkspaceTeam(workspaceId, teamId);
      toast({ title: "Team deleted" });
      await onRefresh();
    } catch (err: unknown) {
      toast({
        title: "Delete failed",
        description: err instanceof Error ? err.message : "Could not delete team.",
        variant: "destructive",
      });
    }
  };

  const toggleTeamMember = (userId: string) => {
    setTeamMemberIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId],
    );
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div>
          <CardTitle className="text-base font-semibold">Members &amp; teams</CardTitle>
          <CardDescription>Manage workspace access, department teams, and pending invitations.</CardDescription>
        </div>
        {canManageTeam && (
          <Button
            size="sm"
            onClick={() => setInviteOpen(true)}
            className="bg-[#00875A] text-white hover:bg-[#064E3B]"
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Invite member
          </Button>
        )}
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="members">
          <TabsList className="mb-4">
            <TabsTrigger value="members">Members ({members.length})</TabsTrigger>
            <TabsTrigger value="teams">Teams ({teams.length})</TabsTrigger>
            <TabsTrigger value="invitations">Invitations ({invitations.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="members" className="space-y-2">
            {members.map((m) => {
              const name = [m.firstName, m.lastName].filter(Boolean).join(" ").trim() || m.email;
              const isSelf = currentUserId && String(m.userId) === String(currentUserId);
              const memberTeams = teams.filter((t) => t.memberUserIds?.includes(m.userId));
              return (
                <div
                  key={m.id}
                  className="flex flex-col gap-3 rounded-lg border border-border px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-medium">{name}</span>
                      {isSelf && <Badge variant="secondary">You</Badge>}
                      <Badge variant={m.status === "inactive" ? "outline" : "default"} className={m.status === "inactive" ? "text-muted-foreground" : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-0"}>
                        {m.status === "inactive" ? "Inactive" : "Active"}
                      </Badge>
                      {memberTeams.map((t) => (
                        <Badge key={t._id} variant="outline" className="text-[11px]">
                          {t.name}
                        </Badge>
                      ))}
                    </div>
                    <p className="truncate text-xs text-muted-foreground">{m.email}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {canManageTeam && m.role !== "owner" ? (
                      <Select
                        value={m.role}
                        onValueChange={(val) => void handleRoleChange(m.id, val)}
                      >
                        <SelectTrigger className="h-8 w-[140px] text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {canOwner && <SelectItem value="admin">Admin</SelectItem>}
                          <SelectItem value="manager">Manager</SelectItem>
                          <SelectItem value="agent">Agent</SelectItem>
                          <SelectItem value="viewer">Viewer</SelectItem>
                          {customRoles.map((cr) => (
                            <SelectItem key={cr._id} value={cr.name}>
                              {cr.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Badge variant="outline" className="capitalize">
                        <Shield className="mr-1 h-3 w-3" />
                        {m.customRoleName || m.role}
                      </Badge>
                    )}

                    {canManageTeam && m.role !== "owner" && !isSelf && (
                      <>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => void handleStatusToggle(m)}
                          title={m.status === "inactive" ? "Reactivate member" : "Deactivate member"}
                        >
                          {m.status === "inactive" ? (
                            <UserCheck className="h-4 w-4 text-emerald-600" />
                          ) : (
                            <UserMinus className="h-4 w-4 text-amber-600" />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => void handleRemoveMember(m)}
                          title="Remove member"
                          className="text-destructive hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </TabsContent>

          <TabsContent value="teams" className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground">
                Group agents into departments for queue routing and team-scoped saved replies.
              </p>
              {canManageTeam && (
                <Button size="sm" variant="outline" onClick={() => openTeamDialog()}>
                  <Plus className="mr-1.5 h-3.5 w-3.5" />
                  Create team
                </Button>
              )}
            </div>

            {teams.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                No teams created yet.
              </div>
            ) : (
              <div className="space-y-2">
                {teams.map((team) => (
                  <div
                    key={team._id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border px-3.5 py-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <Users className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm font-medium">{team.name}</span>
                        <Badge variant="secondary" className="text-[11px]">
                          {team.memberUserIds?.length || 0} members
                        </Badge>
                      </div>
                      {team.description && (
                        <p className="mt-0.5 text-xs text-muted-foreground">{team.description}</p>
                      )}
                    </div>
                    {canManageTeam && (
                      <div className="flex items-center gap-1.5">
                        <Button size="sm" variant="outline" onClick={() => openTeamDialog(team)}>
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:text-destructive"
                          onClick={() => void handleDeleteTeam(team._id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="invitations" className="space-y-2">
            {invitations.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                No pending invitations.
              </div>
            ) : (
              invitations.map((inv) => (
                <div
                  key={inv.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border px-3.5 py-2.5"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">{inv.email}</span>
                      <Badge variant="outline" className="capitalize text-[11px]">
                        {inv.role}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Expires {new Date(inv.expiresAt).toLocaleDateString()}
                    </p>
                  </div>
                  {canManageTeam && (
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          await resendWorkspaceInvitation(workspaceId, inv.id);
                          toast({ title: "Invitation resent" });
                          await onRefresh();
                        }}
                      >
                        <RefreshCw className="mr-1 h-3.5 w-3.5" />
                        Resend
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive hover:text-destructive"
                        onClick={async () => {
                          await revokeWorkspaceInvitation(workspaceId, inv.id);
                          toast({ title: "Invitation revoked" });
                          await onRefresh();
                        }}
                      >
                        Revoke
                      </Button>
                    </div>
                  )}
                </div>
              ))
            )}
          </TabsContent>
        </Tabs>
      </CardContent>

      {/* Invite Dialog */}
      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invite team member</DialogTitle>
            <DialogDescription>Send an email invitation to join this workspace.</DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleInvite(e)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="invite-email">Email address</Label>
              <Input
                id="invite-email"
                type="email"
                required
                placeholder="teammate@company.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="invite-role">Role</Label>
              <Select value={inviteRole} onValueChange={setInviteRole}>
                <SelectTrigger id="invite-role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {canOwner && <SelectItem value="admin">Admin</SelectItem>}
                  <SelectItem value="manager">Manager</SelectItem>
                  <SelectItem value="agent">Agent</SelectItem>
                  <SelectItem value="viewer">Viewer</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={inviting} className="bg-[#00875A] text-white hover:bg-[#064E3B]">
                {inviting ? "Sending..." : "Send invitation"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Team Dialog */}
      <Dialog open={teamDialogOpen} onOpenChange={setTeamDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingTeam ? "Edit team" : "Create team"}</DialogTitle>
            <DialogDescription>Assign workspace members to this department team.</DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleSaveTeam(e)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="team-name">Team name</Label>
              <Input
                id="team-name"
                required
                placeholder="e.g. Sales, Support"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="team-desc">Description</Label>
              <Input
                id="team-desc"
                placeholder="Optional description"
                value={teamDesc}
                onChange={(e) => setTeamDesc(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Team members</Label>
              <div className="max-h-44 space-y-1 overflow-y-auto rounded-md border border-border p-2">
                {members.map((m) => (
                  <label key={m.userId} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm hover:bg-muted">
                    <input
                      type="checkbox"
                      checked={teamMemberIds.includes(m.userId)}
                      onChange={() => toggleTeamMember(m.userId)}
                    />
                    <span className="truncate">
                      {[m.firstName, m.lastName].filter(Boolean).join(" ").trim() || m.email}
                    </span>
                  </label>
                ))}
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setTeamDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingTeam} className="bg-[#00875A] text-white hover:bg-[#064E3B]">
                {savingTeam ? "Saving..." : editingTeam ? "Save changes" : "Create team"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
