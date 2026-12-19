"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Play,
  Save,
  ShieldAlert,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { useToast } from "@/hooks/use-toast";
import {
  extractTemplateVariables,
  fetchWorkspaceTemplates,
  type WhatsAppAccountSummary,
  type WhatsAppTemplateRecord,
} from "@/lib/whatsapp-accounts";
import {
  fetchContacts,
  fetchSegments,
  type ContactRecord,
  type SegmentRecord,
} from "@/lib/contacts-api";
import {
  createCampaign,
  launchCampaign,
  previewCampaign,
  scheduleCampaign,
  updateCampaign,
  type CampaignAudienceMode,
  type CampaignPayload,
  type CampaignPreviewResult,
  type CampaignRecord,
  type CampaignVariableMapping,
  type VariableMappingSource,
} from "@/lib/campaigns-api";
import { WhatsAppTemplatePreview } from "@/components/templates/WhatsAppTemplatePreview";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

interface CampaignWizardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingCampaign?: CampaignRecord | null;
  onSaved: (campaign: CampaignRecord) => void;
}

const STEPS = [
  { id: 1, title: "Details & Sender" },
  { id: 2, title: "Audience" },
  { id: 3, title: "Template & Variables" },
  { id: 4, title: "Validate & Schedule" },
] as const;

export function CampaignWizardDialog({
  open,
  onOpenChange,
  editingCampaign,
  onSaved,
}: CampaignWizardDialogProps) {
  const { user } = useAuth();
  const { activeWorkspaceId, whatsappAccounts } = useWorkspace();
  const { toast } = useToast();

  const activeAccounts = useMemo(
    () => whatsappAccounts.filter((a) => a.status === "active"),
    [whatsappAccounts],
  );

  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [phoneNumberId, setPhoneNumberId] = useState("");
  const [rateLimitPerMinute, setRateLimitPerMinute] = useState(60);
  const [concurrency, setConcurrency] = useState(3);

  const [audienceMode, setAudienceMode] = useState<CampaignAudienceMode>("all_contacts");
  const [selectedContactIds, setSelectedContactIds] = useState<string[]>([]);
  const [tagsInput, setTagsInput] = useState("");
  const [segmentId, setSegmentId] = useState("");
  const [manualText, setManualText] = useState("");

  const [templateName, setTemplateName] = useState("");
  const [templateLanguage, setTemplateLanguage] = useState("en_US");
  const [variableMappings, setVariableMappings] = useState<CampaignVariableMapping[]>([]);

  const [scheduleType, setScheduleType] = useState<"immediate" | "scheduled">("immediate");
  const [scheduledAt, setScheduledAt] = useState("");
  const [timezone, setTimezone] = useState(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    } catch {
      return "UTC";
    }
  });

  const [templates, setTemplates] = useState<WhatsAppTemplateRecord[]>([]);
  const [segments, setSegments] = useState<SegmentRecord[]>([]);
  const [contacts, setContacts] = useState<ContactRecord[]>([]);
  const [loadingDeps, setLoadingDeps] = useState(false);

  const [draftId, setDraftId] = useState<string | null>(null);
  const [preview, setPreview] = useState<CampaignPreviewResult | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const selectedAccount: WhatsAppAccountSummary | undefined = useMemo(
    () => activeAccounts.find((a) => a.phoneNumberId === phoneNumberId) || activeAccounts[0],
    [activeAccounts, phoneNumberId],
  );

  const selectedProvider: "meta" | "twilio" =
    selectedAccount?.provider === "twilio" ? "twilio" : "meta";

  const approvedTemplatesForSender = useMemo(() => {
    if (!selectedAccount) return [];
    return templates.filter(
      (t) =>
        t.wabaId === selectedAccount.wabaId &&
        (t.status || "").toUpperCase() === "APPROVED",
    );
  }, [templates, selectedAccount]);

  const selectedTemplateObj = useMemo(
    () => approvedTemplatesForSender.find((t) => t.name === templateName) || null,
    [approvedTemplatesForSender, templateName],
  );

  const templateBodyText = useMemo(() => {
    const body = selectedTemplateObj?.components?.find(
      (c) => c.type?.toUpperCase() === "BODY",
    );
    return body?.text || "";
  }, [selectedTemplateObj]);

  const detectedVariables = useMemo(
    () => extractTemplateVariables(templateBodyText),
    [templateBodyText],
  );

  // Sync variableMappings array when detected template variables change
  useEffect(() => {
    if (detectedVariables.length === 0) return;
    setVariableMappings((prev) =>
      detectedVariables.map((idx) => {
        const existing = prev.find((m) => m.index === idx);
        return (
          existing || {
            index: idx,
            source: "contact_name",
            value: "",
            fallback: "Customer",
          }
        );
      }),
    );
  }, [detectedVariables]);

  // Populate initial state when dialog opens
  useEffect(() => {
    if (!open) return;
    setStep(1);
    setPreview(null);

    if (editingCampaign) {
      setDraftId(editingCampaign._id);
      setName(editingCampaign.name);
      setDescription(editingCampaign.description || "");
      setPhoneNumberId(editingCampaign.phoneNumberId);
      setRateLimitPerMinute(editingCampaign.rateLimitPerMinute || 60);
      setConcurrency(editingCampaign.concurrency || 3);
      setAudienceMode(editingCampaign.audience?.mode || "all_contacts");
      setSelectedContactIds(editingCampaign.audience?.contactIds || []);
      setTagsInput((editingCampaign.audience?.tags || []).join(", "));
      setSegmentId(editingCampaign.audience?.segmentId || "");
      setManualText(
        (editingCampaign.audience?.manualRecipients || [])
          .map((r) => (r.name ? `${r.phone}, ${r.name}` : r.phone))
          .join("\n"),
      );
      setTemplateName(editingCampaign.templateName || "");
      setTemplateLanguage(editingCampaign.templateLanguage || "en_US");
      setVariableMappings(editingCampaign.variableMappings || []);
      setScheduleType(editingCampaign.schedule?.type || "immediate");
      setScheduledAt(
        editingCampaign.schedule?.scheduledAt
          ? new Date(editingCampaign.schedule.scheduledAt).toISOString().slice(0, 16)
          : "",
      );
      setTimezone((prev) => editingCampaign.schedule?.timezone || prev);
    } else {
      setDraftId(null);
      setName("");
      setDescription("");
      setPhoneNumberId(activeAccounts[0]?.phoneNumberId || "");
      setRateLimitPerMinute(60);
      setConcurrency(3);
      setAudienceMode("all_contacts");
      setSelectedContactIds([]);
      setTagsInput("");
      setSegmentId("");
      setManualText("");
      setTemplateName("");
      setTemplateLanguage("en_US");
      setVariableMappings([]);
      setScheduleType("immediate");
      setScheduledAt("");
    }
  }, [open, editingCampaign, activeAccounts]);

  // Load templates, segments, and contacts when opened
  useEffect(() => {
    if (!open || !activeWorkspaceId) return;
    let cancelled = false;
    setLoadingDeps(true);
    Promise.all([
      fetchWorkspaceTemplates().catch(() => ({ data: [], accounts: [] })),
      fetchSegments().catch(() => ({ success: false, segments: [] })),
      user?.id
        ? fetchContacts({ userId: user.id, limit: 100 }).catch(() => ({ contacts: [] }))
        : Promise.resolve({ contacts: [] }),
    ])
      .then(([tplRes, segsRes, contactsRes]) => {
        if (cancelled) return;
        setTemplates(tplRes.data || []);
        setSegments(segsRes.segments || []);
        setContacts(contactsRes.contacts || []);
      })
      .finally(() => {
        if (!cancelled) setLoadingDeps(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, activeWorkspaceId, user?.id]);

  const buildPayload = (): CampaignPayload => {
    const manualRecipients = manualText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [phonePart, ...rest] = line.split(",");
        return {
          phone: phonePart.trim(),
          name: rest.join(",").trim() || "Unknown",
        };
      });

    return {
      name: name.trim(),
      description: description.trim(),
      provider: selectedProvider,
      phoneNumberId: selectedAccount?.phoneNumberId || phoneNumberId,
      templateName: templateName.trim(),
      templateLanguage: selectedTemplateObj?.language || templateLanguage || "en_US",
      variableMappings,
      audience: {
        mode: audienceMode,
        contactIds: audienceMode === "contacts" ? selectedContactIds : [],
        tags:
          audienceMode === "tags"
            ? tagsInput
                .split(",")
                .map((t) => t.trim())
                .filter(Boolean)
            : [],
        segmentId: audienceMode === "segment" ? segmentId || null : null,
        manualRecipients: audienceMode === "manual" ? manualRecipients : [],
      },
      rateLimitPerMinute,
      concurrency,
    };
  };

  const persistDraft = async (): Promise<CampaignRecord> => {
    const payload = buildPayload();
    if (draftId) {
      const updated = await updateCampaign(draftId, payload);
      return updated;
    }
    const created = await createCampaign(payload);
    setDraftId(created._id);
    return created;
  };

  const runPreflight = async () => {
    setPreviewLoading(true);
    try {
      const saved = await persistDraft();
      const res = await previewCampaign(saved._id);
      setPreview(res);
    } catch (err: any) {
      toast({
        title: "Validation failed",
        description: err?.message || "Could not validate campaign.",
        variant: "destructive",
      });
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!name.trim() || !templateName.trim() || !(selectedAccount?.phoneNumberId || phoneNumberId)) {
      toast({
        title: "Missing required fields",
        description: "Provide a campaign name, sender, and template before saving.",
        variant: "destructive",
      });
      return;
    }
    setSubmitting(true);
    try {
      const saved = await persistDraft();
      toast({ title: "Draft saved", description: `${saved.name} saved as draft.` });
      onSaved(saved);
      onOpenChange(false);
    } catch (err: any) {
      toast({
        title: "Failed to save draft",
        description: err?.message || "Could not save campaign draft.",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmLaunchOrSchedule = async () => {
    setSubmitting(true);
    try {
      const saved = await persistDraft();
      let finalCampaign: CampaignRecord;
      if (scheduleType === "scheduled") {
        if (!scheduledAt) {
          throw new Error("Please select a scheduled date and time.");
        }
        finalCampaign = await scheduleCampaign(saved._id, {
          immediate: false,
          scheduledAt: new Date(scheduledAt).toISOString(),
          timezone,
        });
        toast({
          title: "Campaign scheduled",
          description: `${finalCampaign.name} scheduled for delivery.`,
        });
      } else {
        finalCampaign = await launchCampaign(saved._id);
        toast({
          title: "Campaign queued",
          description: `${finalCampaign.name} queued for background dispatch.`,
        });
      }
      onSaved(finalCampaign);
      onOpenChange(false);
    } catch (err: any) {
      toast({
        title: "Campaign launch failed",
        description: err?.message || "Could not schedule or launch campaign.",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const canAdvanceStep1 =
    name.trim().length > 0 && Boolean(selectedAccount?.phoneNumberId || phoneNumberId);
  const canAdvanceStep3 = templateName.trim().length > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">
            {editingCampaign ? `Edit Campaign: ${editingCampaign.name}` : "Create WhatsApp Campaign"}
          </DialogTitle>
          <DialogDescription>
            Configure sender, audience, approved template, and schedule with preflight validation.
          </DialogDescription>
        </DialogHeader>

        {/* Stepper */}
        <div className="grid grid-cols-4 gap-2 border-b border-border pb-3">
          {STEPS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStep(s.id)}
              className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                step === s.id
                  ? "bg-[#00875A]/10 text-[#00875A] dark:bg-[#10B981]/15 dark:text-[#10B981]"
                  : "text-muted-foreground hover:bg-muted"
              }`}
            >
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                  step === s.id
                    ? "bg-[#00875A] text-white"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {s.id}
              </span>
              <span className="truncate">{s.title}</span>
            </button>
          ))}
        </div>

        {/* Step 1: Details & Sender */}
        {step === 1 && (
          <div className="space-y-4">
            {activeAccounts.length === 0 && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  No active WhatsApp sender is connected to this workspace. Connect Meta or Twilio
                  in Workspace Settings before launching a campaign.
                </span>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="cmp-name">Campaign Name</Label>
              <Input
                id="cmp-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Q4 Product Launch Offer"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cmp-desc">Description (Optional)</Label>
              <Textarea
                id="cmp-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Internal notes about this campaign audience or goal..."
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cmp-sender">WhatsApp Sender (No Cross-Provider Failover)</Label>
              <Select value={selectedAccount?.phoneNumberId || ""} onValueChange={setPhoneNumberId}>
                <SelectTrigger id="cmp-sender">
                  <SelectValue placeholder="Select an active Meta or Twilio sender" />
                </SelectTrigger>
                <SelectContent>
                  {activeAccounts.map((acc) => (
                    <SelectItem key={acc.phoneNumberId} value={acc.phoneNumberId}>
                      {acc.verifiedName || acc.displayPhoneNumber || acc.phoneNumberId} (
                      {acc.provider === "twilio"
                        ? acc.isSandbox
                          ? "Twilio Sandbox"
                          : "Twilio BYOC"
                        : "Meta Cloud API"}
                      )
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedAccount && (
                <p className="text-xs text-muted-foreground">
                  Selected provider:{" "}
                  <span className="font-medium text-foreground uppercase">
                    {selectedProvider}
                  </span>{" "}
                  · Number: {selectedAccount.displayPhoneNumber || selectedAccount.phoneNumberId}
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="cmp-rate">Rate Limit (msgs/min)</Label>
                <Input
                  id="cmp-rate"
                  type="number"
                  min={1}
                  max={600}
                  value={rateLimitPerMinute}
                  onChange={(e) => setRateLimitPerMinute(Number(e.target.value) || 60)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cmp-conc">Worker Concurrency (1–10)</Label>
                <Input
                  id="cmp-conc"
                  type="number"
                  min={1}
                  max={10}
                  value={concurrency}
                  onChange={(e) => setConcurrency(Number(e.target.value) || 3)}
                />
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Audience */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Audience Source</Label>
              <Select
                value={audienceMode}
                onValueChange={(v) => setAudienceMode(v as CampaignAudienceMode)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all_contacts">All Workspace Contacts</SelectItem>
                  <SelectItem value="segment">Saved Segment</SelectItem>
                  <SelectItem value="tags">Contacts Matching Tags</SelectItem>
                  <SelectItem value="contacts">Specific Contacts</SelectItem>
                  <SelectItem value="manual">Manual Recipient List</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Duplicate phone numbers, opted-out contacts, and blocked contacts are automatically
                suppressed during preflight.
              </p>
            </div>

            {audienceMode === "segment" && (
              <div className="space-y-1.5">
                <Label>Select Segment</Label>
                <Select value={segmentId} onValueChange={setSegmentId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a saved segment" />
                  </SelectTrigger>
                  <SelectContent>
                    {segments.map((seg) => (
                      <SelectItem key={seg._id} value={seg._id}>
                        {seg.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {audienceMode === "tags" && (
              <div className="space-y-1.5">
                <Label htmlFor="cmp-tags">Tags (comma-separated)</Label>
                <Input
                  id="cmp-tags"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="vip, newsletter, trial"
                />
              </div>
            )}

            {audienceMode === "contacts" && (
              <div className="space-y-1.5">
                <Label>Select Contacts ({selectedContactIds.length} selected)</Label>
                <div className="max-h-52 overflow-y-auto rounded-lg border border-border p-2 space-y-1">
                  {loadingDeps ? (
                    <p className="p-2 text-xs text-muted-foreground">Loading contacts...</p>
                  ) : contacts.length === 0 ? (
                    <p className="p-2 text-xs text-muted-foreground">No contacts found.</p>
                  ) : (
                    contacts.map((c) => {
                      const checked = selectedContactIds.includes(c._id);
                      return (
                        <label
                          key={c._id}
                          className="flex items-center justify-between rounded-md px-2 py-1.5 text-xs hover:bg-muted cursor-pointer"
                        >
                          <span className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                setSelectedContactIds((prev) =>
                                  e.target.checked
                                    ? [...prev, c._id]
                                    : prev.filter((id) => id !== c._id),
                                );
                              }}
                            />
                            <span className="font-medium text-foreground">{c.name}</span>
                            <span className="text-muted-foreground">{c.phone}</span>
                          </span>
                          {c.whatsappOptIn?.status === "opted_out" && (
                            <Badge variant="outline" className="text-[10px] text-amber-600">
                              Opted out
                            </Badge>
                          )}
                        </label>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {audienceMode === "manual" && (
              <div className="space-y-1.5">
                <Label htmlFor="cmp-manual">Recipients (one per line: +E164, Name)</Label>
                <Textarea
                  id="cmp-manual"
                  rows={5}
                  value={manualText}
                  onChange={(e) => setManualText(e.target.value)}
                  placeholder={"+15550001001, Alice\n+15550001002, Bob"}
                />
              </div>
            )}
          </div>
        )}

        {/* Step 3: Template & Variable Mapping */}
        {step === 3 && (
          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label>Approved Template</Label>
                {approvedTemplatesForSender.length > 0 ? (
                  <Select
                    value={templateName}
                    onValueChange={(val) => {
                      setTemplateName(val);
                      const found = approvedTemplatesForSender.find((t) => t.name === val);
                      if (found?.language) setTemplateLanguage(found.language);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Choose an approved template" />
                    </SelectTrigger>
                    <SelectContent>
                      {approvedTemplatesForSender.map((tpl) => (
                        <SelectItem key={tpl._id} value={tpl.name}>
                          {tpl.name} ({tpl.language})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    value={templateName}
                    onChange={(e) => setTemplateName(e.target.value)}
                    placeholder="Enter approved template name (e.g. order_update)"
                  />
                )}
              </div>

              {detectedVariables.length > 0 && (
                <div className="space-y-3 rounded-lg border border-border p-3">
                  <p className="text-xs font-semibold text-foreground">
                    Template Variable Mapping
                  </p>
                  {detectedVariables.map((idx) => {
                    const mapping = variableMappings.find((m) => m.index === idx) || {
                      index: idx,
                      source: "contact_name" as VariableMappingSource,
                      value: "",
                      fallback: "",
                    };
                    const updateMapping = (patch: Partial<CampaignVariableMapping>) => {
                      setVariableMappings((prev) => {
                        const without = prev.filter((m) => m.index !== idx);
                        return [...without, { ...mapping, ...patch }].sort(
                          (a, b) => a.index - b.index,
                        );
                      });
                    };
                    return (
                      <div key={idx} className="space-y-1.5 border-t border-border pt-2 first:border-t-0 first:pt-0">
                        <Label className="text-xs">Variable {`{{${idx}}}`}</Label>
                        <div className="grid grid-cols-2 gap-2">
                          <Select
                            value={mapping.source}
                            onValueChange={(v) =>
                              updateMapping({ source: v as VariableMappingSource })
                            }
                          >
                            <SelectTrigger className="h-8 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="contact_name">Contact Name</SelectItem>
                              <SelectItem value="contact_phone">Contact Phone</SelectItem>
                              <SelectItem value="contact_email">Contact Email</SelectItem>
                              <SelectItem value="custom_field">Custom Field</SelectItem>
                              <SelectItem value="static">Static Value</SelectItem>
                            </SelectContent>
                          </Select>
                          <Input
                            className="h-8 text-xs"
                            value={
                              mapping.source === "static" || mapping.source === "custom_field"
                                ? mapping.value
                                : mapping.fallback
                            }
                            onChange={(e) =>
                              mapping.source === "static" || mapping.source === "custom_field"
                                ? updateMapping({ value: e.target.value })
                                : updateMapping({ fallback: e.target.value })
                            }
                            placeholder={
                              mapping.source === "static"
                                ? "Static text"
                                : mapping.source === "custom_field"
                                  ? "Field key (e.g. coupon)"
                                  : "Fallback value"
                            }
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label>Message Preview</Label>
              <WhatsAppTemplatePreview
                name={templateName || "template_preview"}
                language={selectedTemplateObj?.language || templateLanguage}
                status={selectedTemplateObj?.status}
                components={
                  selectedTemplateObj?.components || [
                    {
                      type: "BODY",
                      text: templateBodyText || "Select an approved template to preview its body.",
                    },
                  ]
                }
                bodySamples={variableMappings.map(
                  (m) => m.value || m.fallback || `Sample ${m.index}`,
                )}
              />
            </div>
          </div>
        )}

        {/* Step 4: Preflight Validation & Schedule */}
        {step === 4 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-border bg-muted/40 p-3">
              <div>
                <p className="text-sm font-semibold text-foreground">Preflight Audience &amp; Provider Check</p>
                <p className="text-xs text-muted-foreground">
                  Validates sender status, template approval, deduplication, and opt-out suppression.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={previewLoading}
                onClick={() => void runPreflight()}
              >
                {previewLoading ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : null}
                Run Validation
              </Button>
            </div>

            {preview && (
              <div className="space-y-3 rounded-xl border border-border bg-card p-4">
                <div className="flex items-center gap-2">
                  {preview.valid ? (
                    <CheckCircle2 className="h-4 w-4 text-[#00875A]" />
                  ) : (
                    <AlertCircle className="h-4 w-4 text-destructive" />
                  )}
                  <span className="text-sm font-semibold text-foreground">
                    {preview.valid ? "Ready to launch" : "Preflight validation blocked launch"}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
                  <div className="rounded-lg border border-border p-2">
                    <div className="text-muted-foreground">Eligible</div>
                    <div className="text-base font-semibold text-[#00875A]">
                      {preview.counts.eligible}
                    </div>
                  </div>
                  <div className="rounded-lg border border-border p-2">
                    <div className="text-muted-foreground">Opted Out</div>
                    <div className="text-base font-semibold text-amber-600">
                      {preview.counts.optedOut}
                    </div>
                  </div>
                  <div className="rounded-lg border border-border p-2">
                    <div className="text-muted-foreground">Blocked</div>
                    <div className="text-base font-semibold text-rose-600">
                      {preview.counts.blocked}
                    </div>
                  </div>
                  <div className="rounded-lg border border-border p-2">
                    <div className="text-muted-foreground">Duplicates</div>
                    <div className="text-base font-semibold">{preview.counts.duplicates}</div>
                  </div>
                  <div className="rounded-lg border border-border p-2">
                    <div className="text-muted-foreground">Invalid Phone</div>
                    <div className="text-base font-semibold">{preview.counts.invalidPhone}</div>
                  </div>
                </div>

                {preview.errors.length > 0 && (
                  <ul className="list-disc pl-5 text-xs text-destructive space-y-1">
                    {preview.errors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                )}

                {preview.warnings.length > 0 && (
                  <ul className="list-disc pl-5 text-xs text-amber-700 dark:text-amber-300 space-y-1">
                    {preview.warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="space-y-3 rounded-xl border border-border p-4">
              <Label className="text-sm font-semibold">Dispatch Schedule</Label>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant={scheduleType === "immediate" ? "default" : "outline"}
                  className={
                    scheduleType === "immediate" ? "bg-[#00875A] text-white hover:bg-[#064E3B]" : ""
                  }
                  onClick={() => setScheduleType("immediate")}
                >
                  <Play className="mr-1.5 h-3.5 w-3.5" />
                  Launch Immediately
                </Button>
                <Button
                  type="button"
                  variant={scheduleType === "scheduled" ? "default" : "outline"}
                  className={
                    scheduleType === "scheduled" ? "bg-[#00875A] text-white hover:bg-[#064E3B]" : ""
                  }
                  onClick={() => setScheduleType("scheduled")}
                >
                  <CalendarClock className="mr-1.5 h-3.5 w-3.5" />
                  Schedule for Later
                </Button>
              </div>

              {scheduleType === "scheduled" && (
                <div className="grid gap-3 sm:grid-cols-2 pt-2">
                  <div className="space-y-1">
                    <Label htmlFor="cmp-sched-at" className="text-xs">
                      Date &amp; Time
                    </Label>
                    <Input
                      id="cmp-sched-at"
                      type="datetime-local"
                      value={scheduledAt}
                      onChange={(e) => setScheduledAt(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="cmp-tz" className="text-xs">
                      IANA Timezone
                    </Label>
                    <Input
                      id="cmp-tz"
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                      placeholder="Asia/Kolkata"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Footer Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <div className="flex items-center gap-2">
            {step > 1 && (
              <Button type="button" variant="outline" onClick={() => setStep((s) => s - 1)}>
                <ChevronLeft className="mr-1 h-4 w-4" />
                Back
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              disabled={submitting}
              onClick={() => void handleSaveDraft()}
            >
              <Save className="mr-1.5 h-4 w-4" />
              Save Draft
            </Button>
          </div>

          <div className="flex items-center gap-2">
            {step < 4 ? (
              <Button
                type="button"
                disabled={(step === 1 && !canAdvanceStep1) || (step === 3 && !canAdvanceStep3)}
                onClick={() => {
                  const next = step + 1;
                  setStep(next);
                  if (next === 4) {
                    void runPreflight();
                  }
                }}
                className="bg-[#00875A] text-white hover:bg-[#064E3B]"
              >
                Next
                <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            ) : (
              <Button
                type="button"
                disabled={submitting || previewLoading || (preview ? !preview.valid : false)}
                onClick={() => void handleConfirmLaunchOrSchedule()}
                className="bg-[#00875A] text-white hover:bg-[#064E3B]"
              >
                {submitting ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : scheduleType === "scheduled" ? (
                  <CalendarClock className="mr-1.5 h-4 w-4" />
                ) : (
                  <Play className="mr-1.5 h-4 w-4" />
                )}
                {scheduleType === "scheduled" ? "Schedule Campaign" : "Launch Campaign"}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
