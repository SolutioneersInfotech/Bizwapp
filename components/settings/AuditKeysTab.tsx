"use client";

import { useState } from "react";
import { Copy, KeyRound, Plus, RefreshCw, ScrollText, Trash2 } from "lucide-react";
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
  type AuditLogEntry,
  type WorkspaceApiKeySummary,
  createWorkspaceApiKey,
  revokeWorkspaceApiKey,
  rotateWorkspaceApiKey,
} from "@/lib/enterprise-api";

interface AuditKeysTabProps {
  workspaceId: string;
  mode: "audit" | "apikeys";
  auditLogs: AuditLogEntry[];
  apiKeys: WorkspaceApiKeySummary[];
  allPermissions: string[];
  canManageKeys: boolean;
  onRefresh: () => Promise<void>;
}

export function AuditKeysTab({
  workspaceId,
  mode,
  auditLogs,
  apiKeys,
  allPermissions,
  canManageKeys,
  onRefresh,
}: AuditKeysTabProps) {
  const { toast } = useToast();
  const [actionFilter, setActionFilter] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [keyName, setKeyName] = useState("");
  const [selectedScopes, setSelectedScopes] = useState<string[]>(["contacts:read", "inbox:read"]);
  const [expiresInDays, setExpiresInDays] = useState("90");
  const [creating, setCreating] = useState(false);

  const [revealedKey, setRevealedKey] = useState<string | null>(null);

  const filteredLogs = actionFilter.trim()
    ? auditLogs.filter((l) => l.action.toLowerCase().includes(actionFilter.trim().toLowerCase()))
    : auditLogs;

  const toggleScope = (scope: string) => {
    setSelectedScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope],
    );
  };

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyName.trim() || selectedScopes.length === 0) return;
    setCreating(true);
    try {
      const res = await createWorkspaceApiKey(workspaceId, {
        name: keyName.trim(),
        scopes: selectedScopes,
        expiresInDays: Number(expiresInDays) || 90,
      });
      setCreateOpen(false);
      setKeyName("");
      setRevealedKey(res.plaintextKey);
      toast({ title: "API key created", description: "Copy your secret key now. It will not be shown again." });
      await onRefresh();
    } catch (err: unknown) {
      toast({
        title: "Create failed",
        description: err instanceof Error ? err.message : "Could not create API key.",
        variant: "destructive",
      });
    } finally {
      setCreating(false);
    }
  };

  const handleRotate = async (keyId: string) => {
    try {
      const res = await rotateWorkspaceApiKey(workspaceId, keyId);
      setRevealedKey(res.plaintextKey);
      toast({ title: "API key rotated", description: "Copy your new secret key now." });
      await onRefresh();
    } catch (err: unknown) {
      toast({
        title: "Rotate failed",
        description: err instanceof Error ? err.message : "Could not rotate API key.",
        variant: "destructive",
      });
    }
  };

  const handleRevoke = async (keyId: string) => {
    try {
      await revokeWorkspaceApiKey(workspaceId, keyId);
      toast({ title: "API key revoked" });
      await onRefresh();
    } catch (err: unknown) {
      toast({
        title: "Revoke failed",
        description: err instanceof Error ? err.message : "Could not revoke API key.",
        variant: "destructive",
      });
    }
  };

  if (mode === "audit") {
    return (
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base font-semibold">Audit logs</CardTitle>
            <CardDescription>Immutable record of workspace administrative and security events.</CardDescription>
          </div>
          <Input
            placeholder="Filter by action..."
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="h-8 w-full sm:w-56"
          />
        </CardHeader>
        <CardContent className="space-y-2">
          {filteredLogs.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              No audit events recorded.
            </div>
          ) : (
            filteredLogs.map((log) => (
              <div
                key={log._id}
                className="flex flex-col gap-1 rounded-lg border border-border px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-2">
                  <ScrollText className="h-4 w-4 text-muted-foreground" />
                  <span className="font-mono text-xs font-medium">{log.action}</span>
                  {log.targetType && (
                    <Badge variant="outline" className="text-[10px]">
                      {log.targetType}
                    </Badge>
                  )}
                </div>
                <div className="text-xs text-muted-foreground">
                  {log.actorEmail ? `${log.actorEmail} · ` : ""}
                  {new Date(log.createdAt).toLocaleString()}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div>
          <CardTitle className="text-base font-semibold">Scoped API keys</CardTitle>
          <CardDescription>
            Generate hashed, permission-scoped API keys for programmatic integrations.
          </CardDescription>
        </div>
        {canManageKeys && (
          <Button size="sm" onClick={() => setCreateOpen(true)} className="bg-[#00875A] text-white hover:bg-[#064E3B]">
            <Plus className="mr-1.5 h-4 w-4" />
            Create API key
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-2.5">
        {apiKeys.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            No API keys created yet.
          </div>
        ) : (
          apiKeys.map((k) => (
            <div
              key={k._id}
              className="flex flex-col gap-3 rounded-lg border border-border p-3.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <KeyRound className="h-4 w-4 text-[#00875A]" />
                  <span className="text-sm font-medium">{k.name}</span>
                  <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{k.keyPrefix}••••</code>
                  {k.status === "revoked" || k.revokedAt ? (
                    <Badge variant="destructive" className="text-[11px]">Revoked</Badge>
                  ) : (
                    <Badge variant="secondary" className="text-[11px]">
                      {k.scopes.length} scopes
                    </Badge>
                  )}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Created {new Date(k.createdAt).toLocaleDateString()}
                  {k.lastUsedAt ? ` · Last used ${new Date(k.lastUsedAt).toLocaleDateString()}` : " · Never used"}
                </p>
              </div>
              {canManageKeys && k.status !== "revoked" && !k.revokedAt && (
                <div className="flex items-center gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => void handleRotate(k._id)}>
                    <RefreshCw className="mr-1 h-3.5 w-3.5" />
                    Rotate
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    onClick={() => void handleRevoke(k._id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </div>
          ))
        )}
      </CardContent>

      {/* Create Key Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Create scoped API key</DialogTitle>
            <DialogDescription>The secret key is shown once after creation.</DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleCreateKey(e)} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="apikey-name">Key name</Label>
                <Input
                  id="apikey-name"
                  required
                  placeholder="e.g. CRM Sync"
                  value={keyName}
                  onChange={(e) => setKeyName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="apikey-exp">Expires (days)</Label>
                <Input
                  id="apikey-exp"
                  type="number"
                  min={1}
                  max={365}
                  value={expiresInDays}
                  onChange={(e) => setExpiresInDays(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Scopes</Label>
              <div className="grid max-h-48 grid-cols-1 gap-1.5 overflow-y-auto rounded-md border border-border p-2.5 sm:grid-cols-2">
                {allPermissions.map((scope) => (
                  <label key={scope} className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-xs hover:bg-muted">
                    <input
                      type="checkbox"
                      checked={selectedScopes.includes(scope)}
                      onChange={() => toggleScope(scope)}
                    />
                    <span className="truncate font-mono">{scope}</span>
                  </label>
                ))}
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={creating} className="bg-[#00875A] text-white hover:bg-[#064E3B]">
                {creating ? "Creating..." : "Create key"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* One-time Secret Reveal Dialog */}
      <Dialog open={Boolean(revealedKey)} onOpenChange={(open) => !open && setRevealedKey(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save your API key</DialogTitle>
            <DialogDescription>
              This secret key will only be displayed once. Store it securely before closing.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-2 rounded-lg border border-border bg-muted p-3">
            <code className="flex-1 break-all text-xs font-mono">{revealedKey}</code>
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                if (!revealedKey) return;
                await navigator.clipboard.writeText(revealedKey);
                toast({ title: "Copied to clipboard" });
              }}
            >
              <Copy className="h-4 w-4" />
            </Button>
          </div>
          <DialogFooter>
            <Button onClick={() => setRevealedKey(null)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
