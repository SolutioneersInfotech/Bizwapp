"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  Handle,
  Position,
  addEdge,
  useNodesState,
  useEdgesState,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  GitBranch,
  Loader2,
  Pause,
  Play,
  Plus,
  Rocket,
  Save,
  Trash2,
  Zap,
} from "lucide-react";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { useToast } from "@/hooks/use-toast";
import {
  dryRunWorkflow,
  pauseWorkflow,
  publishWorkflow,
  updateWorkflow,
  validateWorkflow,
  type WorkflowNodeRecord,
  type WorkflowNodeType,
  type WorkflowRecord,
  type WorkflowTriggerType,
} from "@/lib/workflows-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

function TriggerNodeView({ data, selected }: NodeProps) {
  return (
    <div
      className={`min-w-[190px] rounded-xl border bg-card p-3 shadow-sm transition-shadow ${
        selected ? "border-[#00875A] ring-2 ring-[#00875A]/30" : "border-border"
      }`}
    >
      <div className="flex items-center gap-2 text-xs font-semibold text-[#00875A]">
        <Zap className="h-3.5 w-3.5" />
        <span>TRIGGER</span>
      </div>
      <div className="mt-1 text-sm font-medium text-foreground">{String(data?.label || "Trigger")}</div>
      <Handle type="source" position={Position.Right} className="!bg-[#00875A]" />
    </div>
  );
}

function ConditionNodeView({ data, selected }: NodeProps) {
  return (
    <div
      className={`min-w-[200px] rounded-xl border bg-card p-3 shadow-sm transition-shadow ${
        selected ? "border-amber-500 ring-2 ring-amber-500/30" : "border-border"
      }`}
    >
      <Handle type="target" position={Position.Left} className="!bg-slate-400" />
      <div className="flex items-center gap-2 text-xs font-semibold text-amber-600 dark:text-amber-400">
        <GitBranch className="h-3.5 w-3.5" />
        <span>CONDITION</span>
      </div>
      <div className="mt-1 text-sm font-medium text-foreground">{String(data?.label || "Condition")}</div>
      <div className="mt-2 flex justify-between text-[10px] font-medium text-muted-foreground">
        <span>True ↗</span>
        <span>False ↘</span>
      </div>
      <Handle
        id="true"
        type="source"
        position={Position.Right}
        style={{ top: "32%" }}
        className="!bg-[#00875A]"
      />
      <Handle
        id="false"
        type="source"
        position={Position.Right}
        style={{ top: "72%" }}
        className="!bg-rose-500"
      />
    </div>
  );
}

function DelayNodeView({ data, selected }: NodeProps) {
  return (
    <div
      className={`min-w-[180px] rounded-xl border bg-card p-3 shadow-sm transition-shadow ${
        selected ? "border-blue-500 ring-2 ring-blue-500/30" : "border-border"
      }`}
    >
      <Handle type="target" position={Position.Left} className="!bg-slate-400" />
      <div className="flex items-center gap-2 text-xs font-semibold text-blue-600 dark:text-blue-400">
        <Clock className="h-3.5 w-3.5" />
        <span>DELAY</span>
      </div>
      <div className="mt-1 text-sm font-medium text-foreground">{String(data?.label || "Wait")}</div>
      <Handle type="source" position={Position.Right} className="!bg-blue-500" />
    </div>
  );
}

function ActionNodeView({ data, selected }: NodeProps) {
  return (
    <div
      className={`min-w-[190px] rounded-xl border bg-card p-3 shadow-sm transition-shadow ${
        selected ? "border-[#00875A] ring-2 ring-[#00875A]/30" : "border-border"
      }`}
    >
      <Handle type="target" position={Position.Left} className="!bg-slate-400" />
      <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
        <Play className="h-3.5 w-3.5" />
        <span>ACTION</span>
      </div>
      <div className="mt-1 text-sm font-medium text-foreground">{String(data?.label || "Action")}</div>
      <Handle type="source" position={Position.Right} className="!bg-[#00875A]" />
    </div>
  );
}

const NODE_TYPES = {
  trigger: TriggerNodeView,
  condition: ConditionNodeView,
  delay: DelayNodeView,
  action: ActionNodeView,
};

function toFlowNodes(records: WorkflowNodeRecord[]): Node[] {
  return records.map((n) => ({
    id: n.id,
    type: n.type,
    position: n.position || { x: 80, y: 120 },
    data: { label: n.label, ...(n.data || {}) },
  }));
}

function toFlowEdges(records: WorkflowRecord["edges"]): Edge[] {
  return records.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    sourceHandle: e.sourceHandle || undefined,
    label: e.label || (e.sourceHandle === "true" ? "True" : e.sourceHandle === "false" ? "False" : undefined),
    animated: false,
  }));
}

export function VisualWorkflowBuilder({
  workflow,
  onWorkflowUpdated,
}: {
  workflow: WorkflowRecord;
  onWorkflowUpdated: (wf: WorkflowRecord) => void;
}) {
  const { canWrite, whatsappAccounts } = useWorkspace();
  const { toast } = useToast();

  const activeAccounts = useMemo(
    () => whatsappAccounts.filter((a) => a.status === "active"),
    [whatsappAccounts],
  );

  const [name, setName] = useState(workflow.name);
  const [triggerType, setTriggerType] = useState<WorkflowTriggerType>(workflow.triggerType);
  const [triggerConfig, setTriggerConfig] = useState<Record<string, any>>(
    workflow.triggerConfig || {},
  );
  const [phoneNumberId, setPhoneNumberId] = useState(workflow.phoneNumberId || "");
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>(toFlowNodes(workflow.nodes));
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(toFlowEdges(workflow.edges));
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(workflow.nodes[0]?.id || null);

  const [saving, setSaving] = useState(false);
  const [validating, setValidating] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [validationResult, setValidationResult] = useState<{
    valid: boolean;
    errors: string[];
    warnings: string[];
  } | null>(null);
  const [dryRunTrace, setDryRunTrace] = useState<Array<Record<string, any>> | null>(null);
  const [webhookSecret, setWebhookSecret] = useState<string | null>(null);

  useEffect(() => {
    setName(workflow.name);
    setTriggerType(workflow.triggerType);
    setTriggerConfig(workflow.triggerConfig || {});
    setPhoneNumberId(workflow.phoneNumberId || "");
    setNodes(toFlowNodes(workflow.nodes));
    setEdges(toFlowEdges(workflow.edges));
  }, [workflow, setNodes, setEdges]);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) || null,
    [nodes, selectedNodeId],
  );

  const selectedAccount = useMemo(
    () => activeAccounts.find((a) => a.phoneNumberId === phoneNumberId),
    [activeAccounts, phoneNumberId],
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      if (!canWrite) return;
      setEdges((eds) =>
        addEdge(
          {
            ...connection,
            id: `e_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            label:
              connection.sourceHandle === "true"
                ? "True"
                : connection.sourceHandle === "false"
                  ? "False"
                  : undefined,
          },
          eds,
        ),
      );
    },
    [canWrite, setEdges],
  );

  const addNode = (type: WorkflowNodeType) => {
    const id = `n_${Date.now().toString(36)}`;
    const defaults: Record<WorkflowNodeType, { label: string; data: Record<string, any> }> = {
      trigger: { label: "Trigger", data: {} },
      condition: {
        label: "Check Consent",
        data: { field: "contact.consent", operator: "not_equals", value: "opted_out" },
      },
      delay: { label: "Wait 15 mins", data: { delayMinutes: 15 } },
      action: {
        label: "Send Template",
        data: { actionType: "send_template", templateName: "", language: "en_US" },
      },
    };
    const nextNode: Node = {
      id,
      type,
      position: { x: 200 + nodes.length * 40, y: 120 + (nodes.length % 3) * 70 },
      data: { label: defaults[type].label, ...defaults[type].data },
    };
    setNodes((nds) => [...nds, nextNode]);
    setSelectedNodeId(id);
  };

  const updateSelectedNodeData = (patch: Record<string, any>) => {
    if (!selectedNodeId) return;
    setNodes((nds) =>
      nds.map((n) =>
        n.id === selectedNodeId ? { ...n, data: { ...(n.data || {}), ...patch } } : n,
      ),
    );
  };

  const deleteSelectedNode = () => {
    if (!selectedNodeId || selectedNode?.type === "trigger") return;
    setNodes((nds) => nds.filter((n) => n.id !== selectedNodeId));
    setEdges((eds) =>
      eds.filter((e) => e.source !== selectedNodeId && e.target !== selectedNodeId),
    );
    setSelectedNodeId(null);
  };

  const serializePayload = () => {
    const provider: "meta" | "twilio" =
      selectedAccount?.provider === "twilio" ? "twilio" : workflow.provider || "meta";
    return {
      name: name.trim() || workflow.name,
      triggerType,
      triggerConfig,
      provider,
      phoneNumberId,
      nodes: nodes.map((n) => {
        const { label, ...restData } = (n.data || {}) as Record<string, any>;
        return {
          id: n.id,
          type: (n.type || "action") as WorkflowNodeType,
          label: String(label || n.type || "Node"),
          position: n.position,
          data: restData,
        };
      }),
      edges: edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        sourceHandle: e.sourceHandle || null,
        label: typeof e.label === "string" ? e.label : "",
      })),
    };
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await updateWorkflow(workflow._id, serializePayload());
      onWorkflowUpdated(updated);
      toast({ title: "Workflow saved", description: `Draft v${updated.version} saved.` });
      return updated;
    } catch (err: any) {
      toast({
        title: "Save failed",
        description: err?.message || "Could not save workflow.",
        variant: "destructive",
      });
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleValidate = async () => {
    setValidating(true);
    try {
      const saved = await handleSave();
      if (!saved) return;
      const res = await validateWorkflow(saved._id);
      setValidationResult(res);
    } finally {
      setValidating(false);
    }
  };

  const handleDryRun = async () => {
    const saved = await handleSave();
    if (!saved) return;
    try {
      const res = await dryRunWorkflow(saved._id, {
        contact: { name: "Sample Customer", consent: "opted_in", tags: ["vip"] },
        message: { text: triggerConfig?.keyword || "pricing" },
      });
      setDryRunTrace(res.trace || []);
      toast({ title: "Dry-run complete", description: `Simulated ${res.trace?.length || 0} step(s).` });
    } catch (err: any) {
      toast({
        title: "Dry-run failed",
        description: err?.message || "Could not simulate workflow.",
        variant: "destructive",
      });
    }
  };

  const handlePublish = async () => {
    setPublishing(true);
    try {
      const saved = await handleSave();
      if (!saved) return;
      const res = await publishWorkflow(saved._id);
      onWorkflowUpdated(res.data);
      if (res.webhookSecret) {
        setWebhookSecret(res.webhookSecret);
      }
      toast({
        title: "Workflow published",
        description: `Version ${res.data.version} is now live.`,
      });
    } catch (err: any) {
      toast({
        title: "Publish blocked",
        description: err?.message || "Fix validation errors before publishing.",
        variant: "destructive",
      });
    } finally {
      setPublishing(false);
    }
  };

  const handlePause = async () => {
    setPublishing(true);
    try {
      const updated = await pauseWorkflow(workflow._id);
      onWorkflowUpdated(updated);
      toast({ title: "Workflow paused" });
    } catch (err: any) {
      toast({
        title: "Pause failed",
        description: err?.message || "Could not pause workflow.",
        variant: "destructive",
      });
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Builder Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Input
            value={name}
            disabled={!canWrite}
            onChange={(e) => setName(e.target.value)}
            className="h-9 w-56 font-medium"
            aria-label="Workflow name"
          />
          <Select value={phoneNumberId || "none"} onValueChange={(v) => setPhoneNumberId(v === "none" ? "" : v)}>
            <SelectTrigger className="h-9 w-56">
              <SelectValue placeholder="Select WhatsApp sender" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No messaging sender</SelectItem>
              {activeAccounts.map((acc) => (
                <SelectItem key={acc.phoneNumberId} value={acc.phoneNumberId}>
                  {acc.verifiedName || acc.displayPhoneNumber || acc.phoneNumberId} (
                  {(acc.provider || "meta").toUpperCase()})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Badge variant="outline">v{workflow.version}</Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canWrite && (
            <>
              <Button type="button" variant="outline" size="sm" onClick={() => addNode("condition")}>
                <Plus className="mr-1 h-3.5 w-3.5" />
                Condition
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => addNode("delay")}>
                <Plus className="mr-1 h-3.5 w-3.5" />
                Delay
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => addNode("action")}>
                <Plus className="mr-1 h-3.5 w-3.5" />
                Action
              </Button>
              <Button type="button" variant="outline" size="sm" disabled={saving} onClick={() => void handleSave()}>
                <Save className="mr-1.5 h-3.5 w-3.5" />
                Save
              </Button>
              <Button type="button" variant="outline" size="sm" disabled={validating} onClick={() => void handleValidate()}>
                Validate
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => void handleDryRun()}>
                Dry Run
              </Button>
              {workflow.status === "published" ? (
                <Button type="button" variant="outline" size="sm" disabled={publishing} onClick={() => void handlePause()}>
                  <Pause className="mr-1.5 h-3.5 w-3.5" />
                  Pause
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  disabled={publishing}
                  onClick={() => void handlePublish()}
                  className="bg-[#00875A] text-white hover:bg-[#064E3B]"
                >
                  {publishing ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Rocket className="mr-1.5 h-3.5 w-3.5" />}
                  Publish
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {webhookSecret && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs">
          <p className="font-semibold text-foreground">
            Webhook Trigger Secret (shown once — pass via <code className="font-mono">x-workflow-secret</code>):
          </p>
          <p className="mt-1 font-mono select-all text-[#00875A]">{webhookSecret}</p>
        </div>
      )}

      {validationResult && (
        <div
          className={`rounded-xl border p-3 text-xs ${
            validationResult.valid
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
              : "border-destructive/30 bg-destructive/10 text-destructive"
          }`}
        >
          <div className="flex items-center gap-2 font-semibold">
            {validationResult.valid ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <AlertCircle className="h-4 w-4" />
            )}
            <span>{validationResult.valid ? "Workflow DAG is valid" : "Validation issues found"}</span>
          </div>
          {validationResult.errors.length > 0 && (
            <ul className="mt-1 list-disc pl-5 space-y-0.5">
              {validationResult.errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Canvas + Inspector */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8 h-[480px] rounded-xl border border-border bg-card overflow-hidden">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={NODE_TYPES}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={(_e, node) => setSelectedNodeId(node.id)}
            fitView
          >
            <Background />
            <Controls />
            <MiniMap />
          </ReactFlow>
        </div>

        {/* Node Inspector */}
        <div className="lg:col-span-4 rounded-xl border border-border bg-card p-4 space-y-4">
          {!selectedNode ? (
            <p className="text-sm text-muted-foreground">
              Select a node on the canvas to configure its trigger, condition, delay, or action.
            </p>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-foreground capitalize">
                  {selectedNode.type} Settings
                </h3>
                {canWrite && selectedNode.type !== "trigger" && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={deleteSelectedNode}
                    aria-label="Delete node"
                    className="text-rose-600 hover:text-rose-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Node Label</Label>
                <Input
                  value={String(selectedNode.data?.label || "")}
                  disabled={!canWrite}
                  onChange={(e) => updateSelectedNodeData({ label: e.target.value })}
                />
              </div>

              {selectedNode.type === "trigger" && (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Trigger Event</Label>
                    <Select
                      value={triggerType}
                      disabled={!canWrite}
                      onValueChange={(v) => setTriggerType(v as WorkflowTriggerType)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="contact_created">Contact Created</SelectItem>
                        <SelectItem value="contact_updated">Contact Updated</SelectItem>
                        <SelectItem value="tag_added">Tag Added</SelectItem>
                        <SelectItem value="tag_removed">Tag Removed</SelectItem>
                        <SelectItem value="inbound_message">Inbound Message</SelectItem>
                        <SelectItem value="google_sheet_row">Google Sheet Row</SelectItem>
                        <SelectItem value="schedule">Recurring Schedule</SelectItem>
                        <SelectItem value="webhook">External Webhook</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {triggerType === "inbound_message" && (
                    <div className="space-y-1.5">
                      <Label className="text-xs">Keyword Filter (Optional)</Label>
                      <Input
                        value={triggerConfig.keyword || ""}
                        disabled={!canWrite}
                        onChange={(e) =>
                          setTriggerConfig((c) => ({ ...c, keyword: e.target.value }))
                        }
                        placeholder="e.g. pricing"
                      />
                    </div>
                  )}

                  {(triggerType === "tag_added" || triggerType === "tag_removed") && (
                    <div className="space-y-1.5">
                      <Label className="text-xs">Tag Name (Optional)</Label>
                      <Input
                        value={triggerConfig.tag || ""}
                        disabled={!canWrite}
                        onChange={(e) => setTriggerConfig((c) => ({ ...c, tag: e.target.value }))}
                        placeholder="e.g. vip"
                      />
                    </div>
                  )}
                </div>
              )}

              {selectedNode.type === "condition" && (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Field Path</Label>
                    <Input
                      value={String(selectedNode.data?.field || "contact.consent")}
                      disabled={!canWrite}
                      onChange={(e) => updateSelectedNodeData({ field: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Operator</Label>
                    <Select
                      value={String(selectedNode.data?.operator || "equals")}
                      disabled={!canWrite}
                      onValueChange={(v) => updateSelectedNodeData({ operator: v })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="equals">Equals</SelectItem>
                        <SelectItem value="not_equals">Not Equals</SelectItem>
                        <SelectItem value="contains">Contains</SelectItem>
                        <SelectItem value="tag_includes">Tag Includes</SelectItem>
                        <SelectItem value="exists">Exists</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Comparison Value</Label>
                    <Input
                      value={String(selectedNode.data?.value || "")}
                      disabled={!canWrite}
                      onChange={(e) => updateSelectedNodeData({ value: e.target.value })}
                    />
                  </div>
                </div>
              )}

              {selectedNode.type === "delay" && (
                <div className="space-y-1.5">
                  <Label className="text-xs">Wait Duration (Minutes)</Label>
                  <Input
                    type="number"
                    min={1}
                    max={43200}
                    disabled={!canWrite}
                    value={Number(selectedNode.data?.delayMinutes || 15)}
                    onChange={(e) =>
                      updateSelectedNodeData({ delayMinutes: Number(e.target.value) || 1 })
                    }
                  />
                </div>
              )}

              {selectedNode.type === "action" && (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Action Type</Label>
                    <Select
                      value={String(selectedNode.data?.actionType || "send_template")}
                      disabled={!canWrite}
                      onValueChange={(v) => updateSelectedNodeData({ actionType: v })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="send_template">Send Approved Template</SelectItem>
                        <SelectItem value="send_session_reply">Send 24h Session Reply</SelectItem>
                        <SelectItem value="add_tag">Add Contact Tag</SelectItem>
                        <SelectItem value="remove_tag">Remove Contact Tag</SelectItem>
                        <SelectItem value="assign_conversation">Assign Conversation</SelectItem>
                        <SelectItem value="update_contact">Update Contact</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {selectedNode.data?.actionType === "send_template" && (
                    <div className="space-y-1.5">
                      <Label className="text-xs">Approved Template Name</Label>
                      <Input
                        value={String(selectedNode.data?.templateName || "")}
                        disabled={!canWrite}
                        onChange={(e) => updateSelectedNodeData({ templateName: e.target.value })}
                        placeholder="welcome_message"
                      />
                    </div>
                  )}

                  {selectedNode.data?.actionType === "send_session_reply" && (
                    <div className="space-y-1.5">
                      <Label className="text-xs">Reply Message</Label>
                      <Textarea
                        rows={3}
                        value={String(selectedNode.data?.message || "")}
                        disabled={!canWrite}
                        onChange={(e) => updateSelectedNodeData({ message: e.target.value })}
                      />
                    </div>
                  )}

                  {(selectedNode.data?.actionType === "add_tag" ||
                    selectedNode.data?.actionType === "remove_tag") && (
                    <div className="space-y-1.5">
                      <Label className="text-xs">Tag Name</Label>
                      <Input
                        value={String(selectedNode.data?.tag || "")}
                        disabled={!canWrite}
                        onChange={(e) => updateSelectedNodeData({ tag: e.target.value })}
                        placeholder="welcomed"
                      />
                    </div>
                  )}
                </div>
              )}

              {dryRunTrace && (
                <div className="border-t border-border pt-3 space-y-1.5">
                  <p className="text-xs font-semibold text-foreground">Latest Dry-Run Trace</p>
                  <div className="max-h-36 overflow-y-auto space-y-1 text-xs">
                    {dryRunTrace.map((t, idx) => (
                      <div key={idx} className="rounded bg-muted px-2 py-1">
                        <span className="font-medium">{t.label}</span>{" "}
                        <span className="text-muted-foreground">
                          ({t.type}
                          {t.branch ? ` -> ${t.branch}` : ""})
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
