"use client";

import { useState } from "react";
import Link from "next/link";
import { Building2, Check, ChevronDown, Loader2, Plus, Settings2 } from "lucide-react";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { useToast } from "@/hooks/use-toast";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function WorkspaceSwitcher() {
  const {
    workspaces,
    activeWorkspace,
    activeRole,
    isLoading,
    error,
    switchWorkspace,
    createWorkspace,
  } = useWorkspace();
  const { toast } = useToast();

  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSelect = async (id: string) => {
    try {
      await switchWorkspace(id);
      toast({ title: "Workspace switched" });
    } catch (err: any) {
      toast({
        title: "Switch failed",
        description: err?.message || "Could not switch workspace.",
        variant: "destructive",
      });
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (trimmed.length < 2 || submitting) return;
    setSubmitting(true);
    try {
      const ws = await createWorkspace(trimmed);
      setNewName("");
      setCreating(false);
      toast({ title: "Workspace created", description: `Switched to ${ws.name}.` });
    } catch (err: any) {
      toast({
        title: "Creation failed",
        description: err?.message || "Could not create workspace.",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="w-full flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-left text-xs hover:bg-white transition-colors"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Building2 className="h-4 w-4 shrink-0 text-[#00875A]" />
              <div className="min-w-0">
                <p className="truncate font-semibold text-[#0F172A]">
                  {isLoading ? "Loading..." : activeWorkspace?.name || "Default Workspace"}
                </p>
                {activeRole && (
                  <p className="text-[10px] uppercase tracking-wider text-[#475569]">
                    Role: {activeRole}
                  </p>
                )}
              </div>
            </div>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#475569]" />
          </button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuLabel className="text-xs text-[#475569]">Workspaces</DropdownMenuLabel>
          {workspaces.length === 0 ? (
            <div className="px-2 py-2 text-xs text-[#475569]">
              {isLoading ? "Loading workspaces..." : "No workspaces found."}
            </div>
          ) : (
            workspaces.map((ws) => (
              <DropdownMenuItem
                key={ws.id}
                onSelect={() => void handleSelect(ws.id)}
                className="flex items-center justify-between gap-2 cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-[#0F172A]">{ws.name}</p>
                  <p className="text-[10px] text-[#475569] capitalize">{ws.role}</p>
                </div>
                {ws.id === activeWorkspace?.id && (
                  <Check className="h-3.5 w-3.5 shrink-0 text-[#00875A]" />
                )}
              </DropdownMenuItem>
            ))
          )}

          <DropdownMenuSeparator />

          {creating ? (
            <form onSubmit={handleCreate} className="p-2 space-y-2" onClick={(e) => e.stopPropagation()}>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="New workspace name"
                minLength={2}
                required
                className="w-full rounded-lg border border-[#E2E8F0] px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#00875A]"
              />
              <div className="flex gap-1.5">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-[#00875A] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#064E3B] disabled:opacity-50"
                >
                  {submitting && <Loader2 className="h-3 w-3 animate-spin" />}
                  <span>Create</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCreating(false)}
                  className="rounded-lg border border-[#E2E8F0] px-2.5 py-1.5 text-xs text-[#475569]"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <DropdownMenuItem
              onSelect={(e) => {
                e.preventDefault();
                setCreating(true);
              }}
              className="gap-2 text-xs font-medium text-[#00875A] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create workspace</span>
            </DropdownMenuItem>
          )}

          <DropdownMenuItem asChild>
            <Link href="/settings/workspace" className="flex items-center gap-2 text-xs cursor-pointer">
              <Settings2 className="h-3.5 w-3.5" />
              <span>Workspace &amp; Team Settings</span>
            </Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {error && <p className="text-[11px] text-rose-600 px-1">{error}</p>}
    </div>
  );
}
