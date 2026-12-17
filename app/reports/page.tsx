"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import type { DateRange } from "react-day-picker";
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Download,
  Loader2,
  MessageSquare,
  RefreshCw,
  Users,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { useToast } from "@/hooks/use-toast";
import { DateRangePicker } from "@/components/date-range-picker";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  downloadReportCsv,
  fetchWorkspaceAnalytics,
  formatPeriodChange,
  type WorkspaceAnalyticsReport,
} from "@/lib/reports-api";

const CONSENT_COLORS = ["#00875A", "#E11D48", "#94A3B8"];

export default function ReportsPage() {
  const { activeWorkspace } = useWorkspace();
  const { toast } = useToast();

  const [preset, setPreset] = useState<"7d" | "30d" | "90d" | "custom">("30d");
  const [dateRange, setDateRange] = useState<DateRange | undefined>(() => ({
    from: new Date(Date.now() - 29 * 24 * 60 * 60 * 1000),
    to: new Date(),
  }));
  const [phoneNumberId, setPhoneNumberId] = useState("all");
  const [agentUserId, setAgentUserId] = useState("all");
  const [activeTab, setActiveTab] = useState<"messages" | "team" | "contacts" | "templates">(
    "messages",
  );

  const [report, setReport] = useState<WorkspaceAnalyticsReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const timezone = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    } catch {
      return "UTC";
    }
  }, []);

  const queryParams = useMemo(
    () => ({
      startDate: dateRange?.from?.toISOString(),
      endDate: dateRange?.to?.toISOString(),
      timezone,
      phoneNumberId,
      agentUserId,
    }),
    [dateRange, timezone, phoneNumberId, agentUserId],
  );

  const loadReport = useCallback(async () => {
    if (!activeWorkspace) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchWorkspaceAnalytics(queryParams);
      setReport(data);
    } catch (err: any) {
      setError(err?.message || "Failed to load workspace analytics.");
    } finally {
      setLoading(false);
    }
  }, [activeWorkspace, queryParams]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const handlePresetChange = (val: "7d" | "30d" | "90d") => {
    setPreset(val);
    const days = val === "7d" ? 6 : val === "30d" ? 29 : 89;
    setDateRange({
      from: new Date(Date.now() - days * 24 * 60 * 60 * 1000),
      to: new Date(),
    });
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await downloadReportCsv(activeTab, queryParams);
      toast({
        title: "CSV exported",
        description: `Downloaded ${activeTab} report for ${activeWorkspace?.name || "workspace"}.`,
      });
    } catch (err: any) {
      toast({
        title: "Export failed",
        description: err?.message || "Could not export report CSV.",
        variant: "destructive",
      });
    } finally {
      setExporting(false);
    }
  };

  const sentDelta = formatPeriodChange(report?.previousPeriod.sentChangePct);
  const deliveredDelta = formatPeriodChange(report?.previousPeriod.deliveredChangePct);
  const contactsDelta = formatPeriodChange(report?.previousPeriod.contactsChangePct);

  const consentPieData = useMemo(() => {
    if (!report) return [];
    return [
      { name: "Opted In", value: report.contacts.optedIn },
      { name: "Opted Out", value: report.contacts.optedOut },
      { name: "Unknown", value: report.contacts.unknownConsent },
    ].filter((d) => d.value > 0);
  }, [report]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Reports &amp; Analytics
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Workspace-scoped messaging, team workload, contact consent, and template analytics (
            {timezone}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={exporting || loading}
            onClick={() => void handleExport()}
          >
            <Download className="mr-1.5 h-4 w-4" />
            {exporting ? "Exporting..." : `Export ${activeTab} CSV`}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={loading}
            onClick={() => void loadReport()}
            className="bg-[#00875A] text-white hover:bg-[#064E3B]"
          >
            <RefreshCw className={`mr-1.5 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4">
        <div className="flex items-center gap-1 rounded-lg bg-[#F8FAFC] p-1">
          {(["7d", "30d", "90d"] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => handlePresetChange(p)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                preset === p
                  ? "bg-white text-[#0F172A] shadow-sm"
                  : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              Last {p.replace("d", " days")}
            </button>
          ))}
        </div>

        <DateRangePicker
          date={dateRange}
          onDateChange={(next: DateRange | undefined) => {
            setPreset("custom");
            setDateRange(next);
          }}
        />

        <Select value={phoneNumberId} onValueChange={setPhoneNumberId}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="All WhatsApp Numbers" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All WhatsApp Numbers</SelectItem>
            {(report?.filters.accounts || []).map((acc) => (
              <SelectItem key={acc.phoneNumberId} value={acc.phoneNumberId}>
                {acc.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={agentUserId} onValueChange={setAgentUserId}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="All Agents" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Team Agents</SelectItem>
            {(report?.filters.agents || []).map((ag) => (
              <SelectItem key={ag.userId} value={ag.userId}>
                {ag.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {error && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </span>
          <Button size="sm" variant="outline" onClick={() => void loadReport()}>
            Retry
          </Button>
        </div>
      )}

      {loading && !report ? (
        <div className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white p-10 text-sm text-[#64748B]">
          <Loader2 className="h-4 w-4 animate-spin text-[#00875A]" />
          Aggregating workspace analytics...
        </div>
      ) : report ? (
        <>
          {/* KPI Summary Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-[#475569]">
                  Outbound Sent
                </CardTitle>
                <MessageSquare className="h-4 w-4 text-[#00875A]" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-[#0F172A]">
                  {report.summary.sent.toLocaleString()}
                </div>
                <p className="mt-1 flex items-center gap-1 text-xs text-[#64748B]">
                  {sentDelta.positive === true && (
                    <ArrowUpRight className="h-3.5 w-3.5 text-emerald-600" />
                  )}
                  {sentDelta.positive === false && (
                    <ArrowDownRight className="h-3.5 w-3.5 text-rose-600" />
                  )}
                  <span>{sentDelta.label}</span>
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-[#475569]">
                  Delivery Rate
                </CardTitle>
                <CheckCircle2 className="h-4 w-4 text-[#00875A]" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-[#0F172A]">
                  {report.summary.deliveryRate}%
                </div>
                <p className="mt-1 text-xs text-[#64748B]">
                  {report.summary.delivered.toLocaleString()} delivered ·{" "}
                  {report.summary.readRate}% read ({deliveredDelta.label})
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-[#475569]">
                  Avg First Response
                </CardTitle>
                <Clock className="h-4 w-4 text-[#00875A]" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-[#0F172A]">
                  {report.team.avgFirstResponseMinutes !== null
                    ? `${report.team.avgFirstResponseMinutes} min`
                    : "Insufficient data"}
                </div>
                <p className="mt-1 text-xs text-[#64748B]">
                  {report.team.openThreads} open · {report.team.resolvedThreads} resolved threads
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-[#475569]">
                  Workspace Contacts
                </CardTitle>
                <Users className="h-4 w-4 text-[#00875A]" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-[#0F172A]">
                  {report.contacts.total.toLocaleString()}
                </div>
                <p className="mt-1 text-xs text-[#64748B]">
                  +{report.contacts.newInPeriod} in period ({contactsDelta.label})
                </p>
              </CardContent>
            </Card>
          </div>

          <Tabs
            value={activeTab}
            onValueChange={(v) => setActiveTab(v as typeof activeTab)}
            className="space-y-4"
          >
            <TabsList>
              <TabsTrigger value="messages">Messaging</TabsTrigger>
              <TabsTrigger value="team">Team Performance</TabsTrigger>
              <TabsTrigger value="contacts">Contacts &amp; Consent</TabsTrigger>
              <TabsTrigger value="templates">Templates</TabsTrigger>
            </TabsList>

            <TabsContent value="messages" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Message Volume &amp; Delivery Trend</CardTitle>
                  <CardDescription>
                    {report.metricDefinitions.deliveryRate}
                  </CardDescription>
                </CardHeader>
                <CardContent className="h-80">
                  {report.dailyTrend.length === 0 ? (
                    <div className="flex h-full items-center justify-center text-sm text-[#64748B]">
                      No message activity recorded in this date range.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={report.dailyTrend}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend />
                        <Area
                          type="monotone"
                          dataKey="sent"
                          name="Sent"
                          stroke="#00875A"
                          fill="#D1FAE5"
                        />
                        <Area
                          type="monotone"
                          dataKey="delivered"
                          name="Delivered"
                          stroke="#0EA5E9"
                          fill="#E0F2FE"
                        />
                        <Area
                          type="monotone"
                          dataKey="received"
                          name="Inbound Received"
                          stroke="#6366F1"
                          fill="#E0E7FF"
                        />
                        <Area
                          type="monotone"
                          dataKey="failed"
                          name="Failed"
                          stroke="#E11D48"
                          fill="#FFE4E6"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="team" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Agent Workload &amp; Resolution</CardTitle>
                  <CardDescription>
                    Assigned open and resolved conversations per workspace member.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {report.team.agentWorkload.length === 0 ? (
                    <p className="py-8 text-center text-sm text-[#64748B]">
                      No active workspace agents found.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr className="border-b border-[#E2E8F0] text-xs text-[#64748B]">
                            <th className="py-2 pr-4">Agent</th>
                            <th className="py-2 pr-4">Role</th>
                            <th className="py-2 pr-4">Assigned</th>
                            <th className="py-2 pr-4">Open</th>
                            <th className="py-2">Resolved</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F1F5F9]">
                          {report.team.agentWorkload.map((ag) => (
                            <tr key={ag.userId}>
                              <td className="py-2.5 pr-4 font-medium text-[#0F172A]">
                                {ag.name}
                              </td>
                              <td className="py-2.5 pr-4 capitalize text-[#475569]">{ag.role}</td>
                              <td className="py-2.5 pr-4">{ag.totalAssigned}</td>
                              <td className="py-2.5 pr-4 text-amber-700">{ag.openCount}</td>
                              <td className="py-2.5 text-emerald-700">{ag.resolvedCount}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="contacts" className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Contact Growth &amp; Opt-Out Trend</CardTitle>
                </CardHeader>
                <CardContent className="h-72">
                  {report.contacts.dailyTrend.length === 0 ? (
                    <div className="flex h-full items-center justify-center text-sm text-[#64748B]">
                      No contacts added during this period.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={report.contacts.dailyTrend}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="newContacts" name="New Contacts" fill="#00875A" />
                        <Bar dataKey="optedOut" name="Opted Out" fill="#E11D48" />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">WhatsApp Consent Breakdown</CardTitle>
                </CardHeader>
                <CardContent className="h-72">
                  {consentPieData.length === 0 ? (
                    <div className="flex h-full items-center justify-center text-sm text-[#64748B]">
                      No contacts in workspace yet.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={consentPieData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          outerRadius={85}
                          label
                        >
                          {consentPieData.map((entry, idx) => (
                            <Cell
                              key={entry.name}
                              fill={CONSENT_COLORS[idx % CONSENT_COLORS.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="templates" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Template Usage &amp; Delivery</CardTitle>
                  <CardDescription>
                    Approved: {report.templates.inventory.APPROVED} · Pending:{" "}
                    {report.templates.inventory.PENDING} · Rejected:{" "}
                    {report.templates.inventory.REJECTED}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {report.templates.usage.length === 0 ? (
                    <p className="py-8 text-center text-sm text-[#64748B]">
                      No template dispatches recorded in this date range.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr className="border-b border-[#E2E8F0] text-xs text-[#64748B]">
                            <th className="py-2 pr-4">Template</th>
                            <th className="py-2 pr-4">Sent</th>
                            <th className="py-2 pr-4">Delivered</th>
                            <th className="py-2 pr-4">Read</th>
                            <th className="py-2">Failed</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F1F5F9]">
                          {report.templates.usage.map((row) => (
                            <tr key={row.templateName}>
                              <td className="py-2.5 pr-4 font-mono text-xs font-semibold text-[#0F172A]">
                                {row.templateName}
                              </td>
                              <td className="py-2.5 pr-4">{row.sent}</td>
                              <td className="py-2.5 pr-4">{row.delivered}</td>
                              <td className="py-2.5 pr-4">{row.read}</td>
                              <td className="py-2.5 text-rose-600">{row.failed}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </>
      ) : null}
    </div>
  );
}
