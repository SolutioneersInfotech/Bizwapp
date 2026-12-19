"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Copy,
  Download,
  Pause,
  Play,
  RefreshCw,
  Search,
  XCircle,
} from "lucide-react";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { useToast } from "@/hooks/use-toast";
import {
  cancelCampaign,
  duplicateCampaignToDraft,
  exportRecipientsCsv,
  getCampaign,
  getCampaignAnalytics,
  getCampaignRecipients,
  pauseCampaign,
  resumeCampaign,
  type CampaignAnalyticsResult,
  type CampaignRecipientRecord,
  type CampaignRecord,
} from "@/lib/campaigns-api";
import {
  CampaignStatusBadge,
  RecipientStatusBadge,
} from "@/components/campaigns/CampaignStatusBadge";
import {
  PageContainer,
  PageHeader,
  SectionHeader,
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function CampaignDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const campaignId = params?.id;
  const { activeWorkspaceId, workspaceEpoch, canWrite } = useWorkspace();
  const { toast } = useToast();

  const [campaign, setCampaign] = useState<CampaignRecord | null>(null);
  const [analytics, setAnalytics] = useState<CampaignAnalyticsResult | null>(null);
  const [recipients, setRecipients] = useState<CampaignRecipientRecord[]>([]);
  const [recPagination, setRecPagination] = useState({
    page: 1,
    limit: 25,
    total: 0,
    totalPages: 1,
  });
  const [recPage, setRecPage] = useState(1);
  const [recStatus, setRecStatus] = useState("all");
  const [recSearchInput, setRecSearchInput] = useState("");
  const [recSearch, setRecSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const epochRef = useRef(workspaceEpoch);
  epochRef.current = workspaceEpoch;

  useEffect(() => {
    const t = setTimeout(() => {
      setRecSearch(recSearchInput.trim());
      setRecPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [recSearchInput]);

  const loadAll = useCallback(
    async (silent = false) => {
      if (!activeWorkspaceId || !campaignId) return;
      const reqEpoch = workspaceEpoch;
      if (!silent) {
        setLoading(true);
        setError(null);
      }
      try {
        const [cmp, ana, rec] = await Promise.all([
          getCampaign(campaignId),
          getCampaignAnalytics(campaignId),
          getCampaignRecipients(campaignId, {
            page: recPage,
            limit: 25,
            status: recStatus,
            search: recSearch,
          }),
        ]);
        if (epochRef.current !== reqEpoch) return;
        setCampaign(cmp);
        setAnalytics(ana);
        setRecipients(rec.data);
        setRecPagination(rec.pagination);
      } catch (err: any) {
        if (epochRef.current !== reqEpoch) return;
        if (!silent) {
          setError(err?.message || "Failed to load campaign details");
        }
      } finally {
        if (epochRef.current === reqEpoch && !silent) {
          setLoading(false);
        }
      }
    },
    [activeWorkspaceId, campaignId, workspaceEpoch, recPage, recStatus, recSearch],
  );

  useEffect(() => {
    void loadAll(false);
  }, [loadAll]);

  // Bounded polling while active
  useEffect(() => {
    if (!campaign || !["queued", "running"].includes(campaign.status)) return;
    const timer = setInterval(() => {
      void loadAll(true);
    }, 8000);
    return () => clearInterval(timer);
  }, [campaign, loadAll]);

  const handleLifecycle = async (action: "pause" | "resume" | "cancel" | "duplicate") => {
    if (!campaign) return;
    setBusy(true);
    try {
      if (action === "pause") {
        await pauseCampaign(campaign._id);
        toast({ title: "Campaign paused" });
      } else if (action === "resume") {
        await resumeCampaign(campaign._id);
        toast({ title: "Campaign resumed" });
      } else if (action === "cancel") {
        await cancelCampaign(campaign._id);
        toast({ title: "Campaign cancelled" });
      } else if (action === "duplicate") {
        const copy = await duplicateCampaignToDraft(campaign);
        toast({ title: "Duplicated as draft", description: copy.name });
        router.push(`/campaigns/${copy._id}`);
        return;
      }
      await loadAll(true);
    } catch (err: any) {
      toast({
        title: "Action failed",
        description: err?.message || "Could not update campaign.",
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <PageContainer>
        <LoadingState label="Loading campaign analytics and recipients..." />
      </PageContainer>
    );
  }

  if (error || !campaign) {
    return (
      <PageContainer>
        <Button variant="ghost" size="sm" asChild className="w-fit">
          <Link href="/campaigns">
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Back to Campaigns
          </Link>
        </Button>
        <ErrorState
          title="Unable to load campaign"
          message={error || "Campaign not found in this workspace."}
          onRetry={() => void loadAll(false)}
        />
      </PageContainer>
    );
  }

  const stats = analytics?.stats || campaign.stats;
  const stateCards = [
    { label: "Queued", value: stats.queued, tone: "text-foreground" },
    { label: "Submitted", value: stats.submitted, tone: "text-sky-600 dark:text-sky-400" },
    { label: "Sent", value: stats.sent, tone: "text-blue-600 dark:text-blue-400" },
    { label: "Delivered", value: stats.delivered, tone: "text-emerald-600 dark:text-emerald-400" },
    { label: "Read", value: stats.read, tone: "text-[#00875A] dark:text-[#10B981]" },
    { label: "Failed", value: stats.failed, tone: "text-rose-600 dark:text-rose-400" },
    { label: "Skipped", value: stats.skipped, tone: "text-amber-600 dark:text-amber-400" },
  ];

  return (
    <PageContainer>
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/campaigns">
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Back to Campaigns
          </Link>
        </Button>
      </div>

      <PageHeader
        title={campaign.name}
        badge={
          <div className="flex items-center gap-2">
            <CampaignStatusBadge status={campaign.status} />
            <Badge variant="outline" className="uppercase">
              {campaign.provider}
            </Badge>
          </div>
        }
        description={`Template: ${campaign.templateName} (${campaign.templateLanguage}) · Delivery Rate: ${analytics?.rates.deliveryRate ?? 0}% · Read Rate: ${analytics?.rates.readRate ?? 0}%`}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => void loadAll(true)}>
              <RefreshCw className="mr-1.5 h-4 w-4" />
              Refresh
            </Button>
            {canWrite && ["scheduled", "queued", "running"].includes(campaign.status) && (
              <Button
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => void handleLifecycle("pause")}
              >
                <Pause className="mr-1.5 h-4 w-4" />
                Pause
              </Button>
            )}
            {canWrite && campaign.status === "paused" && (
              <Button
                size="sm"
                disabled={busy}
                onClick={() => void handleLifecycle("resume")}
                className="bg-[#00875A] text-white hover:bg-[#064E3B]"
              >
                <Play className="mr-1.5 h-4 w-4" />
                Resume
              </Button>
            )}
            {canWrite &&
              ["scheduled", "queued", "running", "paused"].includes(campaign.status) && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => void handleLifecycle("cancel")}
                  className="text-rose-600 hover:text-rose-700"
                >
                  <XCircle className="mr-1.5 h-4 w-4" />
                  Cancel
                </Button>
              )}
            {canWrite && (
              <Button
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => void handleLifecycle("duplicate")}
              >
                <Copy className="mr-1.5 h-4 w-4" />
                Duplicate
              </Button>
            )}
          </>
        }
      />

      {campaign.failureReason && (
        <ErrorState title="Campaign failed" message={campaign.failureReason} />
      )}

      {/* Delivery Funnel States */}
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-4 lg:grid-cols-7">
        {stateCards.map((card) => (
          <Card key={card.label}>
            <CardHeader className="pb-1 pt-3 px-3">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                {card.label}
              </CardTitle>
            </CardHeader>
            <CardContent className="px-3 pb-3">
              <div className={`text-xl font-bold ${card.tone}`}>{card.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recipient Results */}
      <SectionHeader
        title={`Recipient Results (${recPagination.total})`}
        description="Per-recipient delivery status, webhook receipts, and failure or skip reasons."
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={recipients.length === 0}
            onClick={() => exportRecipientsCsv(campaign.name, recipients)}
          >
            <Download className="mr-1.5 h-4 w-4" />
            Export CSV
          </Button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={recSearchInput}
            onChange={(e) => setRecSearchInput(e.target.value)}
            placeholder="Search name or phone..."
            className="pl-8"
          />
        </div>
        <Select value={recStatus} onValueChange={setRecStatus}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="All Statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="queued">Queued</SelectItem>
            <SelectItem value="submitted">Submitted</SelectItem>
            <SelectItem value="sent">Sent</SelectItem>
            <SelectItem value="delivered">Delivered</SelectItem>
            <SelectItem value="read">Read</SelectItem>
            <SelectItem value="failed">Failed</SelectItem>
            <SelectItem value="skipped">Skipped</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {recipients.length === 0 ? (
        <EmptyState
          title="No recipient records"
          description={
            campaign.status === "draft"
              ? "Recipients are snapshotted when the campaign is scheduled or launched."
              : "No recipients match the current filters."
          }
        />
      ) : (
        <div className="rounded-xl border border-border bg-card overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Recipient</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Variables</TableHead>
                <TableHead>Message ID / Notes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recipients.map((r) => (
                <TableRow key={r._id}>
                  <TableCell className="font-medium text-foreground">{r.name}</TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {r.phoneNumber}
                  </TableCell>
                  <TableCell>
                    <RecipientStatusBadge status={r.status} />
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {r.resolvedVariables?.length ? r.resolvedVariables.join(", ") : "—"}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground max-w-xs truncate">
                    {r.errorMessage
                      ? `${r.errorCode ? `[${r.errorCode}] ` : ""}${r.errorMessage}`
                      : r.skipReason
                        ? `Skipped: ${r.skipReason}`
                        : r.externalMessageId || "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {recPagination.totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            Page {recPagination.page} of {recPagination.totalPages}
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={recPage <= 1}
              onClick={() => setRecPage((p) => p - 1)}
            >
              Previous
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={recPage >= recPagination.totalPages}
              onClick={() => setRecPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </PageContainer>
  );
}
