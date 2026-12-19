"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, RefreshCw, XCircle } from "lucide-react";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { useToast } from "@/hooks/use-toast";
import {
  cancelWorkflowExecution,
  getWorkflow,
  listWorkflowExecutions,
  type WorkflowExecutionRecord,
  type WorkflowRecord,
} from "@/lib/workflows-api";
import { VisualWorkflowBuilder } from "@/components/workflows/VisualWorkflowBuilder";
import {
  PageContainer,
  PageHeader,
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/layout/PagePrimitives";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function WorkflowDetailPage() {
  const params = useParams<{ id: string }>();
  const workflowId = params?.id;
  const { activeWorkspaceId, workspaceEpoch, canWrite } = useWorkspace();
  const { toast } = useToast();

  const [workflow, setWorkflow] = useState<WorkflowRecord | null>(null);
  const [executions, setExecutions] = useState<WorkflowExecutionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const epochRef = useRef(workspaceEpoch);
  epochRef.current = workspaceEpoch;

  const loadData = useCallback(async () => {
    if (!activeWorkspaceId || !workflowId) return;
    const reqEpoch = workspaceEpoch;
    setLoading(true);
    setError(null);
    try {
      const [wf, ex] = await Promise.all([
        getWorkflow(workflowId),
        listWorkflowExecutions(workflowId, { limit: 25 }),
      ]);
      if (epochRef.current !== reqEpoch) return;
      setWorkflow(wf);
      setExecutions(ex.data);
    } catch (err: any) {
      if (epochRef.current !== reqEpoch) return;
      setError(err?.message || "Failed to load workflow");
    } finally {
      if (epochRef.current === reqEpoch) {
        setLoading(false);
      }
    }
  }, [activeWorkspaceId, workspaceEpoch, workflowId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCancelExec = async (execId: string) => {
    try {
      await cancelWorkflowExecution(execId);
      toast({ title: "Execution cancelled" });
      await loadData();
    } catch (err: any) {
      toast({
        title: "Cancel failed",
        description: err?.message || "Could not cancel execution.",
        variant: "destructive",
      });
    }
  };

  if (loading) {
    return (
      <PageContainer>
        <LoadingState label="Loading visual workflow builder..." />
      </PageContainer>
    );
  }

  if (error || !workflow) {
    return (
      <PageContainer>
        <Button variant="ghost" size="sm" asChild className="w-fit">
          <Link href="/automation">
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Back to Automation
          </Link>
        </Button>
        <ErrorState
          title="Unable to load workflow"
          message={error || "Workflow not found in this workspace."}
          onRetry={() => void loadData()}
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/automation">
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Back to Automation
          </Link>
        </Button>
      </div>

      <PageHeader
        title={workflow.name}
        badge={
          <Badge variant="outline" className="capitalize">
            {workflow.status} · v{workflow.version}
          </Badge>
        }
        description={
          workflow.description ||
          `Visual workflow triggered by ${workflow.triggerType.replace(/_/g, " ")}.`
        }
        actions={
          <Button variant="outline" size="sm" onClick={() => void loadData()}>
            <RefreshCw className="mr-1.5 h-4 w-4" />
            Refresh
          </Button>
        }
      />

      <Tabs defaultValue="builder" className="space-y-4">
        <TabsList>
          <TabsTrigger value="builder">Visual Builder</TabsTrigger>
          <TabsTrigger value="history">Execution History ({executions.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="builder">
          <VisualWorkflowBuilder
            workflow={workflow}
            onWorkflowUpdated={(next) => setWorkflow(next)}
          />
        </TabsContent>

        <TabsContent value="history" className="space-y-3">
          {executions.length === 0 ? (
            <EmptyState
              title="No executions recorded yet"
              description="Publish this workflow and trigger an event to inspect step-by-step execution traces."
            />
          ) : (
            executions.map((ex) => (
              <div
                key={ex._id}
                className="rounded-xl border border-border bg-card p-4 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <Badge variant="outline" className="capitalize">
                      {ex.status}
                    </Badge>
                    <span>v{ex.workflowVersion}</span>
                    {ex.phoneNumber && (
                      <span className="font-mono text-xs text-muted-foreground">
                        {ex.phoneNumber}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span>{new Date(ex.startedAt).toLocaleString()}</span>
                    {canWrite && ["running", "waiting"].includes(ex.status) && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void handleCancelExec(ex._id)}
                        className="text-rose-600"
                      >
                        <XCircle className="mr-1 h-3.5 w-3.5" />
                        Cancel
                      </Button>
                    )}
                  </div>
                </div>
                {ex.errorMessage && (
                  <p className="text-xs text-destructive">{ex.errorMessage}</p>
                )}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {(ex.history || []).map((step, i) => (
                    <Badge key={i} variant="secondary" className="text-[11px]">
                      {step.label}: {step.status}
                      {step.branch ? ` (${step.branch})` : ""}
                    </Badge>
                  ))}
                </div>
              </div>
            ))
          )}
        </TabsContent>
      </Tabs>
    </PageContainer>
  );
}
