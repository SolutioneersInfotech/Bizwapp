"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Loader2, PlusCircle, Trash2, AlertCircle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { useToast } from "@/hooks/use-toast";
import {
  createWorkspaceTemplate,
  extractTemplateVariables,
  updateWorkspaceTemplate,
  validateTemplateDraft,
  type WhatsAppAccountSummary,
  type WhatsAppTemplateButton,
  type WhatsAppTemplateComponent,
  type WhatsAppTemplateRecord,
} from "@/lib/whatsapp-accounts";
import { WhatsAppTemplatePreview } from "@/components/templates/WhatsAppTemplatePreview";

interface CreateTemplateModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accounts?: WhatsAppAccountSummary[];
  initialTemplate?: WhatsAppTemplateRecord | null;
  onSaved?: () => Promise<void> | void;
  onSubmit?: () => Promise<void> | void;
}

const LANGUAGES = [
  { value: "en_US", label: "English (US)" },
  { value: "en", label: "English" },
  { value: "hi", label: "Hindi" },
  { value: "es", label: "Spanish" },
  { value: "pt_BR", label: "Portuguese (BR)" },
  { value: "ar", label: "Arabic" },
];

export default function CreateTemplateModal({
  open,
  onOpenChange,
  accounts: propAccounts,
  initialTemplate,
  onSaved,
  onSubmit,
}: CreateTemplateModalProps) {
  const { toast } = useToast();
  const { whatsappAccounts } = useWorkspace();
  const accounts = propAccounts ?? whatsappAccounts;
  const isEdit = Boolean(initialTemplate);

  const uniqueWabas = useMemo(() => {
    const map = new Map<string, WhatsAppAccountSummary>();
    for (const acc of accounts) {
      if (acc.wabaId && !map.has(acc.wabaId)) {
        map.set(acc.wabaId, acc);
      }
    }
    return Array.from(map.values());
  }, [accounts]);

  const [wabaId, setWabaId] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState("UTILITY");
  const [language, setLanguage] = useState("en_US");
  const [headerFormat, setHeaderFormat] = useState<string>("NONE");
  const [headerText, setHeaderText] = useState("");
  const [headerSamples, setHeaderSamples] = useState<string[]>([]);
  const [bodyText, setBodyText] = useState("");
  const [bodySamples, setBodySamples] = useState<string[]>([]);
  const [footerText, setFooterText] = useState("");
  const [buttons, setButtons] = useState<WhatsAppTemplateButton[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setValidationError(null);
    if (initialTemplate) {
      setWabaId(initialTemplate.wabaId);
      setName(initialTemplate.name);
      setCategory((initialTemplate.category || "UTILITY").toUpperCase());
      setLanguage(initialTemplate.language || "en_US");

      const comps = initialTemplate.components || [];
      const h = comps.find((c) => c.type?.toUpperCase() === "HEADER");
      const b = comps.find((c) => c.type?.toUpperCase() === "BODY");
      const f = comps.find((c) => c.type?.toUpperCase() === "FOOTER");
      const btns = comps.find((c) => c.type?.toUpperCase() === "BUTTONS");

      setHeaderFormat(h ? (h.format || "TEXT").toUpperCase() : "NONE");
      setHeaderText(h?.text || "");
      setHeaderSamples(Array.isArray(h?.example?.header_text) ? [...h.example.header_text] : []);
      setBodyText(b?.text || "");
      setBodySamples(
        Array.isArray(b?.example?.body_text?.[0]) ? [...b.example.body_text[0]] : [],
      );
      setFooterText(f?.text || "");
      setButtons(Array.isArray(btns?.buttons) ? btns.buttons.map((x) => ({ ...x })) : []);
    } else {
      setWabaId(uniqueWabas[0]?.wabaId || "");
      setName("");
      setCategory("UTILITY");
      setLanguage("en_US");
      setHeaderFormat("NONE");
      setHeaderText("");
      setHeaderSamples([]);
      setBodyText("");
      setBodySamples([]);
      setFooterText("");
      setButtons([]);
    }
  }, [open, initialTemplate, uniqueWabas]);

  const bodyVarIndices = useMemo(() => extractTemplateVariables(bodyText), [bodyText]);
  const headerVarIndices = useMemo(
    () => (headerFormat === "TEXT" ? extractTemplateVariables(headerText) : []),
    [headerFormat, headerText],
  );

  const builtComponents = useMemo<WhatsAppTemplateComponent[]>(() => {
    const list: WhatsAppTemplateComponent[] = [];
    if (headerFormat !== "NONE") {
      if (headerFormat === "TEXT") {
        list.push({
          type: "HEADER",
          format: "TEXT",
          text: headerText.trim(),
          ...(headerVarIndices.length > 0
            ? {
                example: {
                  header_text: headerVarIndices.map((_, i) => headerSamples[i] || ""),
                },
              }
            : {}),
        });
      } else {
        list.push({
          type: "HEADER",
          format: headerFormat,
        });
      }
    }

    list.push({
      type: "BODY",
      text: bodyText,
      ...(bodyVarIndices.length > 0
        ? {
            example: {
              body_text: [bodyVarIndices.map((_, i) => bodySamples[i] || "")],
            },
          }
        : {}),
    });

    if (footerText.trim()) {
      list.push({
        type: "FOOTER",
        text: footerText.trim(),
      });
    }

    if (buttons.length > 0) {
      list.push({
        type: "BUTTONS",
        buttons: buttons.map((b) => ({
          type: b.type,
          text: b.text.trim(),
          ...(b.type === "URL" && b.url ? { url: b.url.trim() } : {}),
          ...(b.type === "PHONE_NUMBER" && b.phone_number
            ? { phone_number: b.phone_number.trim() }
            : {}),
        })),
      });
    }

    return list;
  }, [
    headerFormat,
    headerText,
    headerVarIndices,
    headerSamples,
    bodyText,
    bodyVarIndices,
    bodySamples,
    footerText,
    buttons,
  ]);

  const handleInsertBodyVar = () => {
    const nextIdx = bodyVarIndices.length > 0 ? Math.max(...bodyVarIndices) + 1 : 1;
    setBodyText((prev) => `${prev}${prev && !prev.endsWith(" ") ? " " : ""}{{${nextIdx}}}`);
  };

  const handleAddButton = () => {
    if (buttons.length >= 3) return;
    setButtons((prev) => [...prev, { type: "QUICK_REPLY", text: "" }]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errMsg = validateTemplateDraft(
      {
        name,
        category,
        language,
        headerFormat,
        headerText,
        headerSamples,
        bodyText,
        bodySamples,
        footerText,
        buttons,
      },
      isEdit,
    );
    if (errMsg) {
      setValidationError(errMsg);
      return;
    }

    setValidationError(null);
    setSubmitting(true);
    try {
      if (isEdit && initialTemplate) {
        await updateWorkspaceTemplate(initialTemplate._id, {
          category,
          components: builtComponents,
        });
        toast({
          title: "Template updated & resubmitted",
          description: `"${initialTemplate.name}" was submitted to Meta for review.`,
        });
      } else {
        await createWorkspaceTemplate({
          wabaId: wabaId || undefined,
          name: name.trim(),
          category,
          language,
          components: builtComponents,
        });
        toast({
          title: "Template submitted to Meta",
          description: `"${name.trim()}" is now queued for Meta review.`,
        });
      }
      if (onSaved) await onSaved();
      if (onSubmit) await onSubmit();
      onOpenChange(false);
    } catch (err: any) {
      const message = err?.message || "Failed to submit template to Meta.";
      setValidationError(message);
      toast({
        title: "Submission failed",
        description: message,
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? `Edit Template: ${initialTemplate?.name}` : "Create WhatsApp Template"}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Editing resubmits the template to Meta for approval. Name and language cannot be changed."
              : "Build and submit a message template directly to your connected Meta WhatsApp Business Account."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void handleSubmit(e)} className="grid gap-6 lg:grid-cols-[1.2fr_0.9fr]">
          <div className="space-y-4">
            {validationError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{validationError}</span>
              </div>
            )}

            {uniqueWabas.length > 1 && !isEdit && (
              <div className="space-y-1.5">
                <Label>WhatsApp Business Account</Label>
                <Select value={wabaId} onValueChange={setWabaId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select WABA" />
                  </SelectTrigger>
                  <SelectContent>
                    {uniqueWabas.map((acc) => (
                      <SelectItem key={acc.wabaId} value={acc.wabaId}>
                        {acc.verifiedName || acc.displayPhoneNumber || acc.wabaId} ({acc.wabaId})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="tpl-name">Template Name</Label>
                <Input
                  id="tpl-name"
                  value={name}
                  disabled={isEdit}
                  onChange={(e) =>
                    setName(
                      e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9_]/g, "_"),
                    )
                  }
                  placeholder="order_shipped_update"
                />
                <p className="text-[11px] text-[#64748B]">Lowercase letters, numbers, underscores only.</p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <Label>Category</Label>
                  <Select value={category} onValueChange={setCategory}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="UTILITY">Utility</SelectItem>
                      <SelectItem value="MARKETING">Marketing</SelectItem>
                      <SelectItem value="AUTHENTICATION">Authentication</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>Language</Label>
                  <Select value={language} onValueChange={setLanguage} disabled={isEdit}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {LANGUAGES.map((l) => (
                        <SelectItem key={l.value} value={l.value}>
                          {l.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            {/* Header */}
            <div className="space-y-2 rounded-lg border border-[#E2E8F0] p-3">
              <div className="flex items-center justify-between gap-2">
                <Label>Header (Optional)</Label>
                <Select value={headerFormat} onValueChange={setHeaderFormat}>
                  <SelectTrigger className="w-36">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">None</SelectItem>
                    <SelectItem value="TEXT">Text</SelectItem>
                    <SelectItem value="IMAGE">Image</SelectItem>
                    <SelectItem value="VIDEO">Video</SelectItem>
                    <SelectItem value="DOCUMENT">Document</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {headerFormat === "TEXT" && (
                <div className="space-y-2">
                  <Input
                    value={headerText}
                    onChange={(e) => setHeaderText(e.target.value)}
                    maxLength={60}
                    placeholder="Order Update for {{1}}"
                  />
                  {headerVarIndices.map((idx, i) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="w-16 text-xs font-mono text-[#64748B]">{`{{${idx}}}`}</span>
                      <Input
                        value={headerSamples[i] || ""}
                        onChange={(e) => {
                          const next = [...headerSamples];
                          next[i] = e.target.value;
                          setHeaderSamples(next);
                        }}
                        placeholder={`Sample value for {{${idx}}}`}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Body */}
            <div className="space-y-2 rounded-lg border border-[#E2E8F0] p-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="tpl-body">Body</Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleInsertBodyVar}
                  className="h-7 text-xs text-[#00875A]"
                >
                  <PlusCircle className="mr-1 h-3.5 w-3.5" />
                  Insert Variable
                </Button>
              </div>
              <Textarea
                id="tpl-body"
                rows={4}
                value={bodyText}
                onChange={(e) => setBodyText(e.target.value)}
                maxLength={1024}
                placeholder="Hi {{1}}, your order {{2}} has shipped and will arrive by {{3}}."
              />
              {bodyVarIndices.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <p className="text-[11px] font-medium text-[#475569]">
                    Variable Sample Values (required by Meta)
                  </p>
                  {bodyVarIndices.map((idx, i) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="w-14 text-xs font-mono text-[#64748B]">{`{{${idx}}}`}</span>
                      <Input
                        value={bodySamples[i] || ""}
                        onChange={(e) => {
                          const next = [...bodySamples];
                          next[i] = e.target.value;
                          setBodySamples(next);
                        }}
                        placeholder={`Sample for {{${idx}}}`}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="space-y-1.5">
              <Label htmlFor="tpl-footer">Footer (Optional)</Label>
              <Input
                id="tpl-footer"
                value={footerText}
                onChange={(e) => setFooterText(e.target.value)}
                maxLength={60}
                placeholder="Reply STOP to opt out"
              />
            </div>

            {/* Buttons */}
            <div className="space-y-2 rounded-lg border border-[#E2E8F0] p-3">
              <div className="flex items-center justify-between">
                <Label>Buttons ({buttons.length}/3)</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={buttons.length >= 3}
                  onClick={handleAddButton}
                  className="h-7 text-xs"
                >
                  <PlusCircle className="mr-1 h-3.5 w-3.5" />
                  Add Button
                </Button>
              </div>
              {buttons.map((btn, idx) => (
                <div key={idx} className="grid gap-2 rounded-lg bg-[#F8FAFC] p-2 sm:grid-cols-[120px_1fr_auto]">
                  <Select
                    value={btn.type}
                    onValueChange={(val) => {
                      const next = [...buttons];
                      next[idx] = { ...next[idx], type: val };
                      setButtons(next);
                    }}
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="QUICK_REPLY">Quick Reply</SelectItem>
                      <SelectItem value="URL">Website URL</SelectItem>
                      <SelectItem value="PHONE_NUMBER">Call Phone</SelectItem>
                    </SelectContent>
                  </Select>
                  <div className="space-y-1.5">
                    <Input
                      className="h-8 text-xs"
                      value={btn.text}
                      onChange={(e) => {
                        const next = [...buttons];
                        next[idx] = { ...next[idx], text: e.target.value };
                        setButtons(next);
                      }}
                      placeholder="Button label"
                    />
                    {btn.type === "URL" && (
                      <Input
                        className="h-8 text-xs"
                        value={btn.url || ""}
                        onChange={(e) => {
                          const next = [...buttons];
                          next[idx] = { ...next[idx], url: e.target.value };
                          setButtons(next);
                        }}
                        placeholder="https://example.com/track"
                      />
                    )}
                    {btn.type === "PHONE_NUMBER" && (
                      <Input
                        className="h-8 text-xs"
                        value={btn.phone_number || ""}
                        onChange={(e) => {
                          const next = [...buttons];
                          next[idx] = { ...next[idx], phone_number: e.target.value };
                          setButtons(next);
                        }}
                        placeholder="+15551234567"
                      />
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-rose-600"
                    onClick={() => setButtons((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          </div>

          {/* Live Preview */}
          <div className="space-y-3">
            <Label>Live WhatsApp Preview</Label>
            <WhatsAppTemplatePreview
              name={name || "new_template"}
              category={category}
              language={language}
              status={isEdit ? initialTemplate?.status : "DRAFT"}
              components={builtComponents}
              headerSamples={headerSamples}
              bodySamples={bodySamples}
            />
          </div>

          <DialogFooter className="lg:col-span-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="bg-[#00875A] text-white hover:bg-[#064E3B]"
            >
              {submitting && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              {isEdit ? "Update & Resubmit" : "Submit to Meta"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
