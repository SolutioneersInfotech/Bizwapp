"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Edit,
  Eye,
  FileText,
  Loader2,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  XCircle,
} from "lucide-react";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { useToast } from "@/hooks/use-toast";
import {
  deleteWorkspaceTemplate,
  fetchWorkspaceTemplates,
  syncWorkspaceTemplates,
  type WhatsAppAccountSummary,
  type WhatsAppTemplateRecord,
} from "@/lib/whatsapp-accounts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import CreateTemplateModal from "./create-template-modal";
import { WhatsAppTemplatePreview } from "@/components/templates/WhatsAppTemplatePreview";

function statusBadge(status?: string) {
  const s = (status || "").toUpperCase();
  if (s === "APPROVED") {
    return (
      <Badge className="bg-[#D1FAE5] text-[#064E3B] hover:bg-[#D1FAE5]">
        <CheckCircle2 className="mr-1 h-3 w-3" />
        Approved
      </Badge>
    );
  }
  if (s === "PENDING") {
    return (
      <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100">
        <Clock className="mr-1 h-3 w-3" />
        Pending Review
      </Badge>
    );
  }
  if (s === "REJECTED") {
    return (
      <Badge className="bg-rose-100 text-rose-800 hover:bg-rose-100">
        <XCircle className="mr-1 h-3 w-3" />
        Rejected
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="text-[#475569]">
      {s || "UNKNOWN"}
    </Badge>
  );
}

export default function TemplatesPage() {
  const { activeWorkspace, canAdmin } = useWorkspace();
  const { toast } = useToast();

  const [templates, setTemplates] = useState<WhatsAppTemplateRecord[]>([]);
  const [accounts, setAccounts] = useState<WhatsAppAccountSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [statusTab, setStatusTab] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [languageFilter, setLanguageFilter] = useState("all");
  const [wabaFilter, setWabaFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<WhatsAppTemplateRecord | null>(null);
  const [previewTemplate, setPreviewTemplate] = useState<WhatsAppTemplateRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WhatsAppTemplateRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadTemplates = useCallback(async () => {
    if (!activeWorkspace) return;
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetchWorkspaceTemplates({
        wabaId: wabaFilter,
      });
      setTemplates(Array.isArray(res?.data) ? res.data : []);
      setAccounts(Array.isArray(res?.accounts) ? res.accounts : []);
    } catch (err: any) {
      setLoadError(err?.message || "Failed to load WhatsApp templates.");
    } finally {
      setLoading(false);
    }
  }, [activeWorkspace, wabaFilter]);

  useEffect(() => {
    void loadTemplates();
  }, [loadTemplates]);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const res = await syncWorkspaceTemplates(wabaFilter !== "all" ? wabaFilter : undefined);
      await loadTemplates();
      toast({
        title: "Templates synchronized",
        description: `${res.count} template(s) synced from Meta.`,
      });
    } catch (err: any) {
      toast({
        title: "Sync failed",
        description: err?.message || "Could not sync templates from Meta.",
        variant: "destructive",
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteWorkspaceTemplate(deleteTarget._id);
      toast({
        title: "Template deleted",
        description: `"${deleteTarget.name}" has been deleted from Meta and your workspace.`,
      });
      setDeleteTarget(null);
      await loadTemplates();
    } catch (err: any) {
      toast({
        title: "Delete failed",
        description: err?.message || "Could not delete template.",
        variant: "destructive",
      });
    } finally {
      setDeleting(false);
    }
  };

  const availableLanguages = useMemo(
    () => Array.from(new Set(templates.map((t) => t.language).filter(Boolean))).sort(),
    [templates],
  );

  const filteredTemplates = useMemo(() => {
    return templates.filter((tpl) => {
      if (statusTab !== "all" && tpl.status?.toUpperCase() !== statusTab.toUpperCase()) {
        return false;
      }
      if (categoryFilter !== "all" && tpl.category?.toUpperCase() !== categoryFilter) {
        return false;
      }
      if (languageFilter !== "all" && tpl.language !== languageFilter) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const bodyText =
          tpl.components?.find((c) => c.type?.toUpperCase() === "BODY")?.text || "";
        return (
          tpl.name.toLowerCase().includes(q) ||
          bodyText.toLowerCase().includes(q) ||
          tpl.language.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [templates, statusTab, categoryFilter, languageFilter, searchQuery]);

  const counts = useMemo(() => {
    return {
      all: templates.length,
      approved: templates.filter((t) => t.status?.toUpperCase() === "APPROVED").length,
      pending: templates.filter((t) => t.status?.toUpperCase() === "PENDING").length,
      rejected: templates.filter((t) => t.status?.toUpperCase() === "REJECTED").length,
    };
  }, [templates]);

  const accountByWaba = useMemo(() => {
    const map = new Map<string, WhatsAppAccountSummary>();
    for (const acc of accounts) {
      if (acc.wabaId && !map.has(acc.wabaId)) map.set(acc.wabaId, acc);
    }
    return map;
  }, [accounts]);

  const hasMetaCreateSupport = useMemo(() => {
    if (wabaFilter !== "all") {
      const selected = accountByWaba.get(wabaFilter);
      return selected ? (selected.provider || "meta") === "meta" : true;
    }
    return accounts.some((a) => (a.provider || "meta") === "meta");
  }, [accounts, wabaFilter, accountByWaba]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Message Templates
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Create, preview, sync, and manage Meta-approved WhatsApp templates for{" "}
            <span className="font-medium text-[#0F172A]">
              {activeWorkspace?.name || "your workspace"}
            </span>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canAdmin && accounts.length > 0 && (
            <>
              <Button
                type="button"
                variant="outline"
                disabled={syncing}
                onClick={() => void handleSync()}
              >
                <RefreshCw className={`mr-1.5 h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
                {syncing ? "Syncing..." : "Sync from Meta"}
              </Button>
              {hasMetaCreateSupport && (
                <Button
                  type="button"
                  onClick={() => {
                    setEditingTemplate(null);
                    setModalOpen(true);
                  }}
                  className="bg-[#00875A] text-white hover:bg-[#064E3B]"
                >
                  <Plus className="mr-1.5 h-4 w-4" />
                  New Template
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Connected Account / WABA Context Bar */}
      {!loading && accounts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-white p-8 text-center">
          <Phone className="mx-auto h-8 w-8 text-[#00875A]" />
          <h2 className="mt-3 text-base font-semibold text-[#0F172A]">
            No WhatsApp Business Account connected
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-[#64748B]">
            Connect a Meta WhatsApp Business Account via Embedded Signup to create, submit, and
            sync message templates.
          </p>
          <div className="mt-4">
            <Link
              href="/settings/workspace"
              className="inline-flex items-center rounded-lg bg-[#00875A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#064E3B]"
            >
              Connect WhatsApp Account
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* Filters */}
          <div className="flex flex-col gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Tabs value={statusTab} onValueChange={setStatusTab}>
                <TabsList>
                  <TabsTrigger value="all">All ({counts.all})</TabsTrigger>
                  <TabsTrigger value="APPROVED">Approved ({counts.approved})</TabsTrigger>
                  <TabsTrigger value="PENDING">Pending ({counts.pending})</TabsTrigger>
                  <TabsTrigger value="REJECTED">Rejected ({counts.rejected})</TabsTrigger>
                </TabsList>
              </Tabs>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-56">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[#94A3B8]" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search templates..."
                    className="pl-8"
                  />
                </div>

                <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                  <SelectTrigger className="w-36">
                    <SelectValue placeholder="Category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    <SelectItem value="UTILITY">Utility</SelectItem>
                    <SelectItem value="MARKETING">Marketing</SelectItem>
                    <SelectItem value="AUTHENTICATION">Authentication</SelectItem>
                  </SelectContent>
                </Select>

                <Select value={languageFilter} onValueChange={setLanguageFilter}>
                  <SelectTrigger className="w-32">
                    <SelectValue placeholder="Language" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Languages</SelectItem>
                    {availableLanguages.map((lang) => (
                      <SelectItem key={lang} value={lang}>
                        {lang}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {accounts.length > 1 && (
                  <Select value={wabaFilter} onValueChange={setWabaFilter}>
                    <SelectTrigger className="w-44">
                      <SelectValue placeholder="All WABAs" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All WABAs</SelectItem>
                      {Array.from(accountByWaba.values()).map((acc) => (
                        <SelectItem key={acc.wabaId} value={acc.wabaId}>
                          {acc.verifiedName || acc.displayPhoneNumber || acc.wabaId}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            </div>
          </div>

          {loadError && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
              <span className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {loadError}
              </span>
              <Button size="sm" variant="outline" onClick={() => void loadTemplates()}>
                Retry
              </Button>
            </div>
          )}

          {loading ? (
            <div className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white p-8 text-sm text-[#64748B]">
              <Loader2 className="h-4 w-4 animate-spin text-[#00875A]" />
              Loading workspace templates...
            </div>
          ) : filteredTemplates.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center">
              <FileText className="mx-auto h-8 w-8 text-[#94A3B8]" />
              <p className="mt-2 text-sm font-medium text-[#0F172A]">
                No templates match your current filters
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                Sync existing templates from Meta or create a new template for approval.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredTemplates.map((tpl) => {
                const bodyText =
                  tpl.components?.find((c) => c.type?.toUpperCase() === "BODY")?.text || "";
                const canEdit =
                  canAdmin &&
                  ["APPROVED", "REJECTED", "PAUSED"].includes((tpl.status || "").toUpperCase());
                const wabaAcc = accountByWaba.get(tpl.wabaId);

                return (
                  <div
                    key={tpl._id}
                    className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="truncate font-mono text-sm font-semibold text-[#0F172A]">
                            {tpl.name}
                          </h3>
                          <p className="mt-0.5 text-xs text-[#64748B]">
                            {tpl.category} · {tpl.language}
                            {wabaAcc?.displayPhoneNumber ? ` · ${wabaAcc.displayPhoneNumber}` : ""}
                          </p>
                        </div>
                        {statusBadge(tpl.status)}
                      </div>

                      <p className="line-clamp-3 whitespace-pre-wrap rounded-lg bg-[#F8FAFC] p-2.5 text-xs leading-relaxed text-[#334155]">
                        {bodyText || "No body preview"}
                      </p>

                      {tpl.status?.toUpperCase() === "REJECTED" && tpl.rejectedReason && (
                        <div className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 text-[11px] text-rose-700">
                          <span className="font-semibold">Rejection reason:</span>{" "}
                          {tpl.rejectedReason}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#64748B]">
                        {tpl.qualityScore && (
                          <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-medium">
                            Quality: {tpl.qualityScore}
                          </span>
                        )}
                        <span className="font-mono">WABA: {tpl.wabaId}</span>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[#F1F5F9] pt-3">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setPreviewTemplate(tpl)}
                        className="h-8 text-xs text-[#0F172A]"
                      >
                        <Eye className="mr-1.5 h-3.5 w-3.5" />
                        Preview
                      </Button>

                      {canAdmin && (
                        <div className="flex items-center gap-1">
                          {(wabaAcc?.provider || "meta") === "meta" ? (
                            <>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={!canEdit}
                                title={
                                  canEdit
                                    ? "Edit and resubmit template"
                                    : "Pending templates cannot be edited until Meta review completes"
                                }
                                onClick={() => {
                                  setEditingTemplate(tpl);
                                  setModalOpen(true);
                                }}
                                className="h-8 text-xs"
                              >
                                <Edit className="mr-1 h-3.5 w-3.5" />
                                Edit
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => setDeleteTarget(tpl)}
                                className="h-8 text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                              >
                                <Trash2 className="mr-1 h-3.5 w-3.5" />
                                Delete
                              </Button>
                            </>
                          ) : (
                            <span className="text-[11px] text-[#64748B]">Managed in Twilio</span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      <CreateTemplateModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        accounts={accounts}
        initialTemplate={editingTemplate}
        onSaved={loadTemplates}
      />

      {/* Preview Dialog */}
      <Dialog
        open={Boolean(previewTemplate)}
        onOpenChange={(open) => {
          if (!open) setPreviewTemplate(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-mono text-base">
              {previewTemplate?.name}
            </DialogTitle>
            <DialogDescription>
              Interactive WhatsApp message preview
            </DialogDescription>
          </DialogHeader>
          {previewTemplate && (
            <WhatsAppTemplatePreview
              name={previewTemplate.name}
              category={previewTemplate.category}
              language={previewTemplate.language}
              status={previewTemplate.status}
              components={previewTemplate.components || []}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete WhatsApp template?</AlertDialogTitle>
            <AlertDialogDescription>
              Deleting <span className="font-mono font-semibold">{deleteTarget?.name}</span> removes
              it from both your Meta WhatsApp Business Account and this workspace. Campaigns using
              this template will no longer be able to send it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              onClick={() => void handleDelete()}
              className="bg-rose-600 text-white hover:bg-rose-700"
            >
              {deleting ? "Deleting..." : "Delete Template"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
