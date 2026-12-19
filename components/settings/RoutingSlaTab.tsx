"use client";

import { useState } from "react";
import { Clock, GitBranch, Plus, Trash2 } from "lucide-react";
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
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import {
  type RoutingRuleSummary,
  type SlaPolicySummary,
  type TeamSummary,
  createRoutingRule,
  createSlaPolicy,
  deleteRoutingRule,
  deleteSlaPolicy,
  updateRoutingRule,
  updateSlaPolicy,
} from "@/lib/enterprise-api";

interface RoutingSlaTabProps {
  workspaceId: string;
  mode: "routing" | "sla";
  rules: RoutingRuleSummary[];
  policies: SlaPolicySummary[];
  teams: TeamSummary[];
  canManageTeam: boolean;
  onRefresh: () => Promise<void>;
}

export function RoutingSlaTab({
  workspaceId,
  mode,
  rules,
  policies,
  teams,
  canManageTeam,
  onRefresh,
}: RoutingSlaTabProps) {
  const { toast } = useToast();
  const [ruleOpen, setRuleOpen] = useState(false);
  const [ruleName, setRuleName] = useState("");
  const [strategy, setStrategy] = useState<RoutingRuleSummary["strategy"]>("round_robin");
  const [priority, setPriority] = useState("10");
  const [targetTeamId, setTargetTeamId] = useState<string>("none");
  const [tagsInput, setTagsInput] = useState("");
  const [keywordsInput, setKeywordsInput] = useState("");
  const [savingRule, setSavingRule] = useState(false);

  const [slaOpen, setSlaOpen] = useState(false);
  const [slaName, setSlaName] = useState("");
  const [firstResponseMinutes, setFirstResponseMinutes] = useState("15");
  const [resolutionMinutes, setResolutionMinutes] = useState("240");
  const [timezone, setTimezone] = useState("UTC");
  const [businessHoursOnly, setBusinessHoursOnly] = useState(true);
  const [holidaysInput, setHolidaysInput] = useState("");
  const [savingSla, setSavingSla] = useState(false);

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleName.trim()) return;
    setSavingRule(true);
    try {
      await createRoutingRule(workspaceId, {
        name: ruleName.trim(),
        strategy,
        priority: Number(priority) || 10,
        enabled: true,
        targetTeamId: targetTeamId === "none" ? null : targetTeamId,
        conditions: {
          tags: tagsInput
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          keywords: keywordsInput
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        },
      });
      toast({ title: "Routing rule created" });
      setRuleOpen(false);
      setRuleName("");
      setTagsInput("");
      setKeywordsInput("");
      await onRefresh();
    } catch (err: unknown) {
      toast({
        title: "Create failed",
        description: err instanceof Error ? err.message : "Could not create routing rule.",
        variant: "destructive",
      });
    } finally {
      setSavingRule(false);
    }
  };

  const handleToggleRule = async (rule: RoutingRuleSummary) => {
    try {
      await updateRoutingRule(workspaceId, rule._id, { enabled: !rule.enabled });
      toast({ title: `Rule ${rule.enabled ? "disabled" : "enabled"}` });
      await onRefresh();
    } catch (err: unknown) {
      toast({
        title: "Update failed",
        description: err instanceof Error ? err.message : "Could not update rule.",
        variant: "destructive",
      });
    }
  };

  const handleCreateSla = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slaName.trim()) return;
    setSavingSla(true);
    try {
      await createSlaPolicy(workspaceId, {
        name: slaName.trim(),
        enabled: true,
        firstResponseMinutes: Number(firstResponseMinutes) || 15,
        resolutionMinutes: Number(resolutionMinutes) || 240,
        timezone: timezone.trim() || "UTC",
        businessHoursOnly,
        holidays: holidaysInput
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      });
      toast({ title: "SLA policy created" });
      setSlaOpen(false);
      setSlaName("");
      setHolidaysInput("");
      await onRefresh();
    } catch (err: unknown) {
      toast({
        title: "Create failed",
        description: err instanceof Error ? err.message : "Could not create SLA policy.",
        variant: "destructive",
      });
    } finally {
      setSavingSla(false);
    }
  };

  const handleToggleSla = async (policy: SlaPolicySummary) => {
    try {
      await updateSlaPolicy(workspaceId, policy._id, { enabled: !policy.enabled });
      toast({ title: `SLA policy ${policy.enabled ? "disabled" : "enabled"}` });
      await onRefresh();
    } catch (err: unknown) {
      toast({
        title: "Update failed",
        description: err instanceof Error ? err.message : "Could not update SLA policy.",
        variant: "destructive",
      });
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div>
          <CardTitle className="text-base font-semibold">
            {mode === "routing" ? "Routing rules" : "Business hours & SLA"}
          </CardTitle>
          <CardDescription>
            {mode === "routing"
              ? "Configure automatic conversation assignment strategies and queue rules."
              : "Define response targets, timezones, business hours, and holidays."}
          </CardDescription>
        </div>
        {canManageTeam && mode === "routing" && (
          <Button size="sm" onClick={() => setRuleOpen(true)} className="bg-[#00875A] text-white hover:bg-[#064E3B]">
            <Plus className="mr-1.5 h-4 w-4" />
            Add routing rule
          </Button>
        )}
        {canManageTeam && mode === "sla" && (
          <Button size="sm" onClick={() => setSlaOpen(true)} className="bg-[#00875A] text-white hover:bg-[#064E3B]">
            <Plus className="mr-1.5 h-4 w-4" />
            Add SLA policy
          </Button>
        )}
      </CardHeader>
      <CardContent>
        <Tabs value={mode}>
          <TabsList className="hidden">
            <TabsTrigger value="routing">Routing</TabsTrigger>
            <TabsTrigger value="sla">SLA</TabsTrigger>
          </TabsList>

          <TabsContent value="routing" className="space-y-2.5">
            {rules.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                No routing rules configured. Incoming conversations land in the unassigned queue.
              </div>
            ) : (
              rules.map((rule) => {
                const team = teams.find((t) => t._id === rule.targetTeamId);
                return (
                  <div
                    key={rule._id}
                    className="flex flex-col gap-3 rounded-lg border border-border p-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <GitBranch className="h-4 w-4 text-[#00875A]" />
                        <span className="text-sm font-medium">{rule.name}</span>
                        <Badge variant="outline" className="capitalize text-[11px]">
                          {rule.strategy.replace("_", " ")}
                        </Badge>
                        <Badge variant="secondary" className="text-[11px]">
                          Priority {rule.priority}
                        </Badge>
                        {team && <Badge variant="secondary">{team.name}</Badge>}
                      </div>
                      {(rule.conditions?.tags?.length || rule.conditions?.keywords?.length) ? (
                        <p className="mt-1 text-xs text-muted-foreground">
                          {rule.conditions?.tags?.length ? `Tags: ${rule.conditions.tags.join(", ")} ` : ""}
                          {rule.conditions?.keywords?.length ? `Keywords: ${rule.conditions.keywords.join(", ")}` : ""}
                        </p>
                      ) : null}
                    </div>

                    {canManageTeam && (
                      <div className="flex items-center gap-2">
                        <Switch checked={rule.enabled} onCheckedChange={() => void handleToggleRule(rule)} />
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:text-destructive"
                          onClick={async () => {
                            await deleteRoutingRule(workspaceId, rule._id);
                            toast({ title: "Routing rule deleted" });
                            await onRefresh();
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </TabsContent>

          <TabsContent value="sla" className="space-y-2.5">
            {policies.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                No SLA policies configured yet.
              </div>
            ) : (
              policies.map((policy) => (
                <div
                  key={policy._id}
                  className="flex flex-col gap-3 rounded-lg border border-border p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Clock className="h-4 w-4 text-[#00875A]" />
                      <span className="text-sm font-medium">{policy.name}</span>
                      <Badge variant="secondary" className="text-[11px]">
                        First response: {policy.firstResponseMinutes}m
                      </Badge>
                      <Badge variant="secondary" className="text-[11px]">
                        Resolution: {policy.resolutionMinutes}m
                      </Badge>
                      <Badge variant="outline" className="text-[11px]">
                        {policy.timezone || "UTC"}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {policy.businessHoursOnly ? "Business hours enforced" : "24/7 tracking"}
                      {policy.holidays?.length ? ` · ${policy.holidays.length} holidays` : ""}
                    </p>
                  </div>

                  {canManageTeam && (
                    <div className="flex items-center gap-2">
                      <Switch checked={policy.enabled} onCheckedChange={() => void handleToggleSla(policy)} />
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive hover:text-destructive"
                        onClick={async () => {
                          await deleteSlaPolicy(workspaceId, policy._id);
                          toast({ title: "SLA policy deleted" });
                          await onRefresh();
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </div>
              ))
            )}
          </TabsContent>
        </Tabs>
      </CardContent>

      {/* Routing Rule Dialog */}
      <Dialog open={ruleOpen} onOpenChange={setRuleOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create routing rule</DialogTitle>
            <DialogDescription>Automatically route matching inbound conversations.</DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleCreateRule(e)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="rule-name">Rule name</Label>
              <Input
                id="rule-name"
                required
                placeholder="e.g. VIP Support Queue"
                value={ruleName}
                onChange={(e) => setRuleName(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="rule-strategy">Strategy</Label>
                <Select value={strategy} onValueChange={(v) => setStrategy(v as RoutingRuleSummary["strategy"])}>
                  <SelectTrigger id="rule-strategy">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="round_robin">Round robin</SelectItem>
                    <SelectItem value="least_load">Least load</SelectItem>
                    <SelectItem value="priority">Priority</SelectItem>
                    <SelectItem value="manual">Manual queue</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rule-priority">Priority (lower = first)</Label>
                <Input
                  id="rule-priority"
                  type="number"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rule-team">Target team</Label>
              <Select value={targetTeamId} onValueChange={setTargetTeamId}>
                <SelectTrigger id="rule-team">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">All available agents</SelectItem>
                  {teams.map((t) => (
                    <SelectItem key={t._id} value={t._id}>
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rule-tags">Match contact tags (comma-separated)</Label>
              <Input
                id="rule-tags"
                placeholder="vip, enterprise"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rule-keywords">Match message keywords (comma-separated)</Label>
              <Input
                id="rule-keywords"
                placeholder="billing, refund"
                value={keywordsInput}
                onChange={(e) => setKeywordsInput(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRuleOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingRule} className="bg-[#00875A] text-white hover:bg-[#064E3B]">
                {savingRule ? "Saving..." : "Create rule"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* SLA Policy Dialog */}
      <Dialog open={slaOpen} onOpenChange={setSlaOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create SLA policy</DialogTitle>
            <DialogDescription>Set response targets and business-hours tracking.</DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleCreateSla(e)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="sla-name">Policy name</Label>
              <Input
                id="sla-name"
                required
                placeholder="e.g. Standard Business SLA"
                value={slaName}
                onChange={(e) => setSlaName(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="sla-first">First response (minutes)</Label>
                <Input
                  id="sla-first"
                  type="number"
                  min={1}
                  required
                  value={firstResponseMinutes}
                  onChange={(e) => setFirstResponseMinutes(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sla-resolution">Resolution (minutes)</Label>
                <Input
                  id="sla-resolution"
                  type="number"
                  min={1}
                  required
                  value={resolutionMinutes}
                  onChange={(e) => setResolutionMinutes(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sla-tz">Timezone</Label>
              <Input
                id="sla-tz"
                placeholder="UTC or Asia/Kolkata"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sla-holidays">Holidays (YYYY-MM-DD, comma-separated)</Label>
              <Input
                id="sla-holidays"
                placeholder="2026-01-01, 2026-12-25"
                value={holidaysInput}
                onChange={(e) => setHolidaysInput(e.target.value)}
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <Switch checked={businessHoursOnly} onCheckedChange={setBusinessHoursOnly} />
              <span>Track SLA during business hours only</span>
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSlaOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingSla} className="bg-[#00875A] text-white hover:bg-[#064E3B]">
                {savingSla ? "Saving..." : "Create policy"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
