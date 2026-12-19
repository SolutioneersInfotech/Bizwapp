"use client";

import { useState } from "react";
import { Plus, Shield, Trash2 } from "lucide-react";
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
import { useToast } from "@/hooks/use-toast";
import {
  type CustomRoleSummary,
  createCustomRole,
  deleteCustomRole,
  updateCustomRole,
} from "@/lib/enterprise-api";

interface RolesPermissionsTabProps {
  workspaceId: string;
  builtInRoles: Record<string, string[]>;
  customRoles: CustomRoleSummary[];
  allPermissions: string[];
  canManageRoles: boolean;
  onRefresh: () => Promise<void>;
}

export function RolesPermissionsTab({
  workspaceId,
  builtInRoles,
  customRoles,
  allPermissions,
  canManageRoles,
  onRefresh,
}: RolesPermissionsTabProps) {
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<CustomRoleSummary | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [selectedPerms, setSelectedPerms] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setDescription("");
    setSelectedPerms([]);
    setDialogOpen(true);
  };

  const openEdit = (role: CustomRoleSummary) => {
    setEditing(role);
    setName(role.name);
    setDescription(role.description || "");
    setSelectedPerms(role.permissions || []);
    setDialogOpen(true);
  };

  const togglePermission = (perm: string) => {
    setSelectedPerms((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm],
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      if (editing) {
        await updateCustomRole(workspaceId, editing._id, {
          name: name.trim(),
          description: description.trim(),
          permissions: selectedPerms,
        });
        toast({ title: "Custom role updated" });
      } else {
        await createCustomRole(workspaceId, {
          name: name.trim(),
          description: description.trim(),
          permissions: selectedPerms,
        });
        toast({ title: "Custom role created" });
      }
      setDialogOpen(false);
      await onRefresh();
    } catch (err: unknown) {
      toast({
        title: "Save failed",
        description: err instanceof Error ? err.message : "Could not save role.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (roleId: string) => {
    try {
      await deleteCustomRole(workspaceId, roleId);
      toast({ title: "Custom role deleted" });
      await onRefresh();
    } catch (err: unknown) {
      toast({
        title: "Delete failed",
        description: err instanceof Error ? err.message : "Could not delete role.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
          <div>
            <CardTitle className="text-base font-semibold">Roles &amp; permissions</CardTitle>
            <CardDescription>
              Built-in workspace roles and custom permission profiles.
            </CardDescription>
          </div>
          {canManageRoles && (
            <Button size="sm" onClick={openCreate} className="bg-[#00875A] text-white hover:bg-[#064E3B]">
              <Plus className="mr-1.5 h-4 w-4" />
              New custom role
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <h3 className="mb-2 text-sm font-semibold">Custom roles</h3>
            {customRoles.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-5 text-center text-sm text-muted-foreground">
                No custom roles configured. Built-in roles are active.
              </div>
            ) : (
              <div className="space-y-2">
                {customRoles.map((role) => (
                  <div
                    key={role._id}
                    className="flex flex-col gap-2 rounded-lg border border-border p-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <Shield className="h-4 w-4 text-[#00875A]" />
                        <span className="text-sm font-medium">{role.name}</span>
                        <Badge variant="secondary" className="text-[11px]">
                          {role.permissions.length} permissions
                        </Badge>
                      </div>
                      {role.description && (
                        <p className="mt-0.5 text-xs text-muted-foreground">{role.description}</p>
                      )}
                    </div>
                    {canManageRoles && (
                      <div className="flex items-center gap-1.5">
                        <Button size="sm" variant="outline" onClick={() => openEdit(role)}>
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:text-destructive"
                          onClick={() => void handleDelete(role._id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h3 className="mb-2 text-sm font-semibold">Built-in permission matrix</h3>
            <div className="grid gap-3 md:grid-cols-2">
              {Object.entries(builtInRoles).map(([roleName, rawPerms]) => {
                const perms = Array.isArray(rawPerms) ? rawPerms : [];
                return (
                <div key={roleName} className="rounded-lg border border-border p-3.5">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-sm font-semibold capitalize">{roleName}</span>
                    <Badge variant="outline" className="text-[11px]">
                      {perms.includes("*") ? "All permissions" : `${perms.length} permissions`}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(perms.includes("*") ? ["Full workspace access (*)"] : perms).slice(0, 12).map((p) => (
                      <Badge key={p} variant="secondary" className="text-[10px] font-normal">
                        {p}
                      </Badge>
                    ))}
                    {!perms.includes("*") && perms.length > 12 && (
                      <Badge variant="outline" className="text-[10px]">
                        +{perms.length - 12} more
                      </Badge>
                    )}
                  </div>
                </div>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit custom role" : "Create custom role"}</DialogTitle>
            <DialogDescription>Select granular permissions for this role.</DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="role-name">Role name</Label>
              <Input
                id="role-name"
                required
                placeholder="e.g. Support Supervisor"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="role-desc">Description</Label>
              <Input
                id="role-desc"
                placeholder="Optional description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Permissions</Label>
              <div className="grid max-h-56 grid-cols-1 gap-1.5 overflow-y-auto rounded-md border border-border p-2.5 sm:grid-cols-2">
                {allPermissions.map((perm) => (
                  <label key={perm} className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-xs hover:bg-muted">
                    <input
                      type="checkbox"
                      checked={selectedPerms.includes(perm)}
                      onChange={() => togglePermission(perm)}
                    />
                    <span className="truncate font-mono">{perm}</span>
                  </label>
                ))}
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving} className="bg-[#00875A] text-white hover:bg-[#064E3B]">
                {saving ? "Saving..." : editing ? "Save changes" : "Create role"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
