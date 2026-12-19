"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  GitBranch,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { useToast } from "@/hooks/use-toast";
import {
  archiveWorkflow,
  createWorkflow,
  deleteWorkflow,
  listWorkflowBlueprints,
  listWorkflows,
  pauseWorkflow,
  publishWorkflow,
  type WorkflowBlueprint,
  type WorkflowRecord,
} from "@/lib/workflows-api";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SectionHeader,
} from "@/components/layout/PagePrimitives";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export function WorkflowsOverviewTab() {
  const router = useRouter();
  const { activeWorkspaceId, workspaceEpoch, canWrite, whatsappAccounts } = useWorkspace();
  const { toast } = useToast();

  const [workflows, setWorkflows] = useState<WorkflowRecord[]>([]);
  const [blueprints, setBlueprints] = useState<WorkflowBlueprint[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const epochRef = useRef(workspaceEpoch);
  epochRef.current = workspaceEpoch;

  const loadAll = useCallback(async () => {
    if (!activeWorkspaceId) {
      setWorkflows([]);
      setLoading(false);
      return;
    }
    const reqEpoch = workspaceEpoch;
    setLoading(true);
    setError(null);
    try {
      const [wfRes, bpRes] = await Promise.all([
        listWorkflows({ search: search.trim() || undefined }),
        listWorkflowBlueprints().catch(() => []),
      ]);
      if (epochRef.current !== reqEpoch) return;
      setWorkflows(wfRes.data);
      setBlueprints(bpRes);
    } catch (err: any) {
      if (epochRef.current !== reqEpoch) return;
      setError(err?.message || "Failed to load workflows");
    } finally {
      if (epochRef.current === reqEpoch) {
        setLoading(false);
      }
    }
  }, [activeWorkspaceId, workspaceEpoch, search]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleCreateBlank = async () => {
    setCreating(true);
    try {
      const defaultAcc = whatsappAccounts.find((a) => a.isDefault) || whatsappAccounts[0];
      const created = await createWorkflow({
        name: "Untitled Workflow",
        triggerType: "contact_created",
        provider: defaultAcc?.provider === "twilio" ? "twilio" : "meta",
        phoneNumberId: defaultAcc?.phoneNumberId || "",
      });
      router.push(`/automation/${created._id}`);
    } catch (err: any) {
      toast({
        title: "Failed to create workflow",
        description: err?.message || "Could not create workflow.",
        variant: "destructive",
      });
    } finally {
      setCreating(false);
    }
  };

  const handleUseBlueprint = async (bp: WorkflowBlueprint) => {
    setCreating(true);
    try {
      const defaultAcc = whatsappAccounts.find((a) => a.isDefault) || whatsappAccounts[0];
      const created = await createWorkflow({
        name: bp.name,
        description: bp.description,
        triggerType: bp.triggerType,
        triggerConfig: bp.triggerConfig,
        provider: defaultAcc?.provider === "twilio" ? "twilio" : "meta",
        phoneNumberId: defaultAcc?.phoneNumberId || "",
        nodes: bp.nodes,
        edges: bp.edges,
      });
      toast({ title: "Blueprint created", description: `Opened ${created.name} in visual builder.` });
      router.push(`/automation/${created._id}`);
    } catch (err: any) {
      toast({
        title: "Blueprint failed",
        description: err?.message || "Could not create workflow from blueprint.",
        variant: "destructive",
      });
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search visual workflows..."
            className="pl-8"
          />
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => void loadAll()}>
            <RefreshCw className={`mr-1.5 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          {canWrite && (
            <Button
              type="button"
              size="sm"
              disabled={creating}
              onClick={() => void handleCreateBlank()}
              className="bg-[#00875A] text-white hover:bg-[#064E3B]"
            >
              <Plus className="mr-1.5 h-4 w-4" />
              New Visual Workflow
            </Button>
          )}
        </div>
      </div>

      {error && (
        <ErrorState
          title="Unable to load workflows"
          message={error}
          onRetry={() => void loadAll()}
        />
      )}

      {loading ? (
        <LoadingState label="Loading visual workflows..." />
      ) : workflows.length === 0 ? (
        <EmptyState
          icon={<GitBranch className="h-5 w-5 text-[#00875A]" />}
          title="No visual workflows yet"
          description="Build automated customer journeys with triggers, conditions, delays, and WhatsApp template actions."
          action={
            canWrite ? (
              <Button
                type="button"
                disabled={creating}
                onClick={() => void handleCreateBlank()}
                className="bg-[#00875A] text-white hover:bg-[#064E3B]"
              >
                <Plus className="mr-1.5 h-4 w-4" />
                Create First Workflow
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="grid gap-3">
          {workflows.map((wf) => (
            <div
              key={wf._id}
              className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/automation/${wf._id}`}
                    className="text-base font-semibold text-foreground hover:text-[#00875A] truncate"
                  >
                    {wf.name}
                  </Link>
                  <Badge variant="outline" className="capitalize">
                    {wf.status} · v{wf.version}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  Trigger: {wf.triggerType.replace(/_/g, " ")} · Runs:{" "}
                  {wf.stats?.totalRuns ?? 0} ({wf.stats?.completedRuns ?? 0} completed,{" "}
                  {wf.stats?.failedRuns ?? 0} failed)
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/automation/${wf._id}`}>Open Builder</Link>
                </Button>
                {canWrite && wf.status !== "published" && wf.status !== "archived" && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() =>
                      void publishWorkflow(wf._id)
                        .then(() => {
                          toast({ title: "Workflow published" });
                          return loadAll();
                        })
                        .catch((e) =>
                          toast({
                            title: "Publish failed",
                            description: e?.message,
                            variant: "destructive",
                          }),
                        )
                    }
                    className="bg-[#00875A] text-white hover:bg-[#064E3B]"
                  >
                    <Play className="mr-1 h-3.5 w-3.5" />
                    Publish
                  </Button>
                )}
                {canWrite && wf.status === "published" && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      void pauseWorkflow(wf._id).then(() => {
                        toast({ title: "Workflow paused" });
                        return loadAll();
                      })
                    }
                  >
                    <Pause className="mr-1 h-3.5 w-3.5" />
                    Pause
                  </Button>
                )}
                {canWrite && wf.status !== "archived" && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Archive ${wf.name}`}
                    onClick={() =>
                      void archiveWorkflow(wf._id).then(() => {
                        toast({ title: "Workflow archived" });
                        return loadAll();
                      })
                    }
                  >
                    <Archive className="h-4 w-4" />
                  </Button>
                )}
                {canWrite && wf.status !== "published" && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Delete ${wf.name}`}
                    onClick={() =>
                      void deleteWorkflow(wf._id).then(() => {
                        toast({ title: "Workflow deleted" });
                        return loadAll();
                      })
                    }
                    className="text-rose-600 hover:text-rose-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {blueprints.length > 0 && (
        <div className="space-y-3 pt-2">
          <SectionHeader
            title="Workflow Starter Templates"
            description="Launch proven automation blueprints with preconfigured triggers, conditions, and actions."
          />
          <div className="grid gap-4 md:grid-cols-3">
            {blueprints.map((bp) => (
              <Card key={bp.key} className="flex flex-col justify-between">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-base font-semibold">
                    <Sparkles className="h-4 w-4 text-[#00875A]" />
                    {bp.name}
                  </CardTitle>
                  <CardDescription className="text-xs">{bp.description}</CardDescription>
                </CardHeader>
                <CardContent className="pt-2">
                  {canWrite && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={creating}
                      onClick={() => void handleUseBlueprint(bp)}
                      className="w-full"
                    >
                      Use Blueprint
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
