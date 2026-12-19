"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  CheckCircle2,
  Copy,
  Edit,
  Eye,
  Megaphone,
  Pause,
  Phone,
  Play,
  Plus,
  RefreshCw,
  Search,
  Send,
  Trash2,
  XCircle,
} from "lucide-react";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { useToast } from "@/hooks/use-toast";
import {
  cancelCampaign,
  deleteCampaign,
  duplicateCampaignToDraft,
  launchCampaign,
  listCampaigns,
  pauseCampaign,
  resumeCampaign,
  type CampaignRecord,
} from "@/lib/campaigns-api";
import { CampaignStatusBadge } from "@/components/campaigns/CampaignStatusBadge";
import { CampaignWizardDialog } from "@/components/campaigns/CampaignWizardDialog";
import {
  PageContainer,
  PageHeader,
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/layout/PagePrimitives";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type ConfirmAction =
  | { type: "launch"; campaign: CampaignRecord }
  | { type: "cancel"; campaign: CampaignRecord }
  | { type: "delete"; campaign: CampaignRecord }
  | null;

export default function CampaignsPage() {
  const {
    activeWorkspace,
    activeWorkspaceId,
    workspaceEpoch,
    canWrite,
    whatsappAccounts,
    whatsappAccountsLoaded,
    whatsappAccountsError,
    setOnboardingModalOpen,
  } = useWorkspace();
  const { toast } = useToast();

  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState<CampaignRecord | null>(null);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  const epochRef = useRef(workspaceEpoch);
  epochRef.current = workspaceEpoch;

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    setPage(1);
  }, [activeWorkspaceId, statusFilter]);

  const loadCampaigns = useCallback(
    async (silent = false) => {
      if (!activeWorkspaceId) {
        setCampaigns([]);
        setLoading(false);
        return;
      }
      const reqEpoch = workspaceEpoch;
      if (!silent) {
        setLoading(true);
        setError(null);
      }
      try {
        const res = await listCampaigns({
          page,
          limit: 15,
          status: statusFilter,
          search,
        });
        if (epochRef.current !== reqEpoch) return;
        setCampaigns(res.data);
        setPagination(res.pagination);
      } catch (err: any) {
        if (epochRef.current !== reqEpoch) return;
        if (!silent) {
          setError(err?.message || "Failed to load campaigns");
        }
      } finally {
        if (epochRef.current === reqEpoch && !silent) {
          setLoading(false);
        }
      }
    },
    [activeWorkspaceId, workspaceEpoch, page, statusFilter, search],
  );

  useEffect(() => {
    void loadCampaigns(false);
  }, [loadCampaigns]);

  // Bounded polling only while a visible campaign is actively queued or running
  const hasActiveRun = useMemo(
    () => campaigns.some((c) => c.status === "queued" || c.status === "running"),
    [campaigns],
  );

  useEffect(() => {
    if (!hasActiveRun || !activeWorkspaceId) return;
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      void loadCampaigns(true);
    }, 8000);
    return () => clearInterval(timer);
  }, [hasActiveRun, activeWorkspaceId, loadCampaigns]);

  const kpis = useMemo(() => {
    let activeScheduled = 0;
    let totalSent = 0;
    let totalDelivered = 0;
    for (const c of campaigns) {
      if (["scheduled", "queued", "running"].includes(c.status)) activeScheduled += 1;
      const s = c.stats || { sent: 0, delivered: 0, read: 0 };
      const sentInCampaign = (s.sent || 0) + (s.delivered || 0) + (s.read || 0);
      totalSent += sentInCampaign;
      totalDelivered += (s.delivered || 0) + (s.read || 0);
    }
    const deliveryRate = totalSent > 0 ? Math.round((totalDelivered / totalSent) * 100) : 0;
    return {
      total: pagination.total,
      activeScheduled,
      totalDelivered,
      deliveryRate,
    };
  }, [campaigns, pagination.total]);

  const handlePause = async (c: CampaignRecord) => {
    setActionBusyId(c._id);
    try {
      await pauseCampaign(c._id);
      toast({ title: "Campaign paused", description: `${c.name} has been paused.` });
      await loadCampaigns(true);
    } catch (err: any) {
      toast({
        title: "Pause failed",
        description: err?.message || "Could not pause campaign.",
        variant: "destructive",
      });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleResume = async (c: CampaignRecord) => {
    setActionBusyId(c._id);
    try {
      await resumeCampaign(c._id);
      toast({ title: "Campaign resumed", description: `${c.name} is queued for dispatch.` });
      await loadCampaigns(true);
    } catch (err: any) {
      toast({
        title: "Resume failed",
        description: err?.message || "Could not resume campaign.",
        variant: "destructive",
      });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleDuplicate = async (c: CampaignRecord) => {
    setActionBusyId(c._id);
    try {
      const copy = await duplicateCampaignToDraft(c);
      toast({ title: "Campaign duplicated", description: `${copy.name} created as draft.` });
      await loadCampaigns(true);
    } catch (err: any) {
      toast({
        title: "Duplication failed",
        description: err?.message || "Could not duplicate campaign.",
        variant: "destructive",
      });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleConfirmedAction = async () => {
    if (!confirmAction) return;
    const { type, campaign } = confirmAction;
    setActionBusyId(campaign._id);
    try {
      if (type === "launch") {
        await launchCampaign(campaign._id);
        toast({ title: "Campaign launched", description: `${campaign.name} queued for dispatch.` });
      } else if (type === "cancel") {
        await cancelCampaign(campaign._id);
        toast({ title: "Campaign cancelled", description: `${campaign.name} has been cancelled.` });
      } else if (type === "delete") {
        await deleteCampaign(campaign._id);
        toast({ title: "Campaign deleted", description: `${campaign.name} was deleted.` });
      }
      setConfirmAction(null);
      await loadCampaigns(true);
    } catch (err: any) {
      toast({
        title: "Action failed",
        description: err?.message || "Could not complete campaign action.",
        variant: "destructive",
      });
    } finally {
      setActionBusyId(null);
    }
  };

  const isDisconnected =
    whatsappAccountsLoaded && !whatsappAccountsError && whatsappAccounts.length === 0;

  return (
    <PageContainer>
      <PageHeader
        title="Campaigns"
        description={`Create, schedule, and monitor bulk WhatsApp template campaigns for ${activeWorkspace?.name || "your workspace"}.`}
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={() => void loadCampaigns(false)}
            >
              <RefreshCw className={`mr-1.5 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            {canWrite && (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setEditingCampaign(null);
                  setWizardOpen(true);
                }}
                className="bg-[#00875A] text-white hover:bg-[#064E3B]"
              >
                <Plus className="mr-1.5 h-4 w-4" />
                New Campaign
              </Button>
            )}
          </>
        }
      />

      {isDisconnected && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm">
          <div className="flex items-center gap-2.5 text-amber-900 dark:text-amber-200">
            <Phone className="h-4 w-4 shrink-0" />
            <span>
              Connect a Meta Cloud API or Twilio WhatsApp sender to launch campaigns in this
              workspace.
            </span>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => setOnboardingModalOpen(true)}
            className="bg-[#00875A] text-white hover:bg-[#064E3B]"
          >
            Connect Sender
          </Button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Campaigns
            </CardTitle>
            <Megaphone className="h-4 w-4 text-[#00875A]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">{kpis.total}</div>
            <p className="mt-1 text-xs text-muted-foreground">Workspace-scoped campaigns</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Active &amp; Scheduled
            </CardTitle>
            <Send className="h-4 w-4 text-[#00875A]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">{kpis.activeScheduled}</div>
            <p className="mt-1 text-xs text-muted-foreground">On current page</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Delivered / Read
            </CardTitle>
            <CheckCircle2 className="h-4 w-4 text-[#00875A]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">
              {kpis.totalDelivered.toLocaleString()}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">Webhook-confirmed deliveries</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Delivery Rate
            </CardTitle>
            <BarChart3 className="h-4 w-4 text-[#00875A]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">{kpis.deliveryRate}%</div>
            <p className="mt-1 text-xs text-muted-foreground">Across dispatched messages</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search campaigns or templates..."
            className="pl-8"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="All Statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="scheduled">Scheduled</SelectItem>
            <SelectItem value="queued">Queued</SelectItem>
            <SelectItem value="running">Running</SelectItem>
            <SelectItem value="paused">Paused</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
            <SelectItem value="failed">Failed</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {error && (
        <ErrorState
          title="Unable to load campaigns"
          message={error}
          onRetry={() => void loadCampaigns(false)}
        />
      )}

      {loading ? (
        <LoadingState label="Loading workspace campaigns..." />
      ) : campaigns.length === 0 ? (
        <EmptyState
          icon={<Megaphone className="h-5 w-5 text-[#00875A]" />}
          title="No campaigns yet"
          description="Create a WhatsApp template campaign with audience segmentation, preflight checks, and delivery tracking."
          action={
            canWrite ? (
              <Button
                type="button"
                onClick={() => {
                  setEditingCampaign(null);
                  setWizardOpen(true);
                }}
                className="bg-[#00875A] text-white hover:bg-[#064E3B]"
              >
                <Plus className="mr-1.5 h-4 w-4" />
                Create First Campaign
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="space-y-3">
          {campaigns.map((c) => {
            const total = c.stats?.total || 0;
            const processed =
              (c.stats?.submitted || 0) +
              (c.stats?.sent || 0) +
              (c.stats?.delivered || 0) +
              (c.stats?.read || 0) +
              (c.stats?.failed || 0) +
              (c.stats?.skipped || 0);
            const pct = total > 0 ? Math.min(100, Math.round((processed / total) * 100)) : 0;
            const busy = actionBusyId === c._id;

            return (
              <div
                key={c._id}
                className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/campaigns/${c._id}`}
                      className="text-base font-semibold text-foreground hover:text-[#00875A] truncate"
                    >
                      {c.name}
                    </Link>
                    <CampaignStatusBadge status={c.status} />
                    <Badge variant="outline" className="text-[11px] uppercase">
                      {c.provider}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Template: <span className="font-mono text-foreground">{c.templateName}</span> ·
                    Audience: <span className="capitalize">{c.audience?.mode?.replace("_", " ")}</span>
                    {c.schedule?.type === "scheduled" && c.schedule?.scheduledAt
                      ? ` · Scheduled: ${new Date(c.schedule.scheduledAt).toLocaleString()} (${c.schedule.timezone || "UTC"})`
                      : ""}
                  </p>
                  {total > 0 && (
                    <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-muted-foreground">
                      <div className="h-1.5 w-32 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full bg-[#00875A] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span>
                        {c.stats.delivered + c.stats.read} delivered · {c.stats.read} read ·{" "}
                        {c.stats.failed} failed · {c.stats.skipped} skipped / {total} total
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <Button variant="outline" size="sm" asChild>
                    <Link href={`/campaigns/${c._id}`}>
                      <Eye className="mr-1.5 h-3.5 w-3.5" />
                      Details
                    </Link>
                  </Button>

                  {canWrite && ["draft", "scheduled"].includes(c.status) && (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setEditingCampaign(c);
                          setWizardOpen(true);
                        }}
                      >
                        <Edit className="mr-1 h-3.5 w-3.5" />
                        Edit
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={busy}
                        onClick={() => setConfirmAction({ type: "launch", campaign: c })}
                        className="bg-[#00875A] text-white hover:bg-[#064E3B]"
                      >
                        <Play className="mr-1 h-3.5 w-3.5" />
                        Launch
                      </Button>
                    </>
                  )}

                  {canWrite && ["scheduled", "queued", "running"].includes(c.status) && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() => void handlePause(c)}
                    >
                      <Pause className="mr-1 h-3.5 w-3.5" />
                      Pause
                    </Button>
                  )}

                  {canWrite && c.status === "paused" && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={busy}
                      onClick={() => void handleResume(c)}
                      className="bg-[#00875A] text-white hover:bg-[#064E3B]"
                    >
                      <Play className="mr-1 h-3.5 w-3.5" />
                      Resume
                    </Button>
                  )}

                  {canWrite &&
                    ["scheduled", "queued", "running", "paused"].includes(c.status) && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busy}
                        onClick={() => setConfirmAction({ type: "cancel", campaign: c })}
                        className="text-rose-600 hover:text-rose-700"
                      >
                        <XCircle className="mr-1 h-3.5 w-3.5" />
                        Cancel
                      </Button>
                    )}

                  {canWrite && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={busy}
                      aria-label={`Duplicate ${c.name}`}
                      onClick={() => void handleDuplicate(c)}
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  )}

                  {canWrite && !["queued", "running"].includes(c.status) && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={busy}
                      aria-label={`Delete ${c.name}`}
                      onClick={() => setConfirmAction({ type: "delete", campaign: c })}
                      className="text-rose-600 hover:text-rose-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            );
          })}

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-xs text-muted-foreground">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} campaigns)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      <CampaignWizardDialog
        open={wizardOpen}
        onOpenChange={setWizardOpen}
        editingCampaign={editingCampaign}
        onSaved={() => void loadCampaigns(true)}
      />

      <AlertDialog open={Boolean(confirmAction)} onOpenChange={(o) => !o && setConfirmAction(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction?.type === "launch"
                ? `Launch "${confirmAction.campaign.name}"?`
                : confirmAction?.type === "cancel"
                  ? `Cancel "${confirmAction.campaign.name}"?`
                  : `Delete "${confirmAction?.campaign.name}"?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmAction?.type === "launch"
                ? "This will snapshot the eligible audience and queue WhatsApp template messages for background delivery."
                : confirmAction?.type === "cancel"
                  ? "Remaining queued recipients will be cancelled and will not receive messages."
                  : "This permanently removes the campaign and its recipient log."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Close</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void handleConfirmedAction()}
              className={
                confirmAction?.type === "launch"
                  ? "bg-[#00875A] text-white hover:bg-[#064E3B]"
                  : "bg-rose-600 text-white hover:bg-rose-700"
              }
            >
              Confirm
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageContainer>
  );
}
