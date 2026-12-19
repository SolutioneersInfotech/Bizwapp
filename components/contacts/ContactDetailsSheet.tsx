"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Edit,
  Loader2,
  Mail,
  MessageSquare,
  Phone,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import {
  type ConsentStatus,
  type ContactMessageRecord,
  type ContactRecord,
  fetchContactDetail,
  updateContactConsent,
} from "@/lib/contacts-api";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { fetchCustomFields, type CustomFieldDefinitionSummary } from "@/lib/enterprise-api";

interface ContactDetailsSheetProps {
  contactId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canWrite: boolean;
  onEdit: (contact: ContactRecord) => void;
  onDelete: (contact: ContactRecord) => void;
  onUpdated: () => void;
}

export function ContactDetailsSheet({
  contactId,
  open,
  onOpenChange,
  canWrite,
  onEdit,
  onDelete,
  onUpdated,
}: ContactDetailsSheetProps) {
  const { toast } = useToast();
  const { activeWorkspaceId } = useWorkspace();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [contact, setContact] = useState<ContactRecord | null>(null);
  const [messages, setMessages] = useState<ContactMessageRecord[]>([]);
  const [customFieldDefs, setCustomFieldDefs] = useState<CustomFieldDefinitionSummary[]>([]);
  const [savingConsent, setSavingConsent] = useState(false);

  useEffect(() => {
    if (!open || !activeWorkspaceId) return;
    fetchCustomFields(activeWorkspaceId)
      .then((defs) => setCustomFieldDefs(defs))
      .catch(() => {});
  }, [open, activeWorkspaceId]);

  useEffect(() => {
    if (!open || !contactId) return;
    let active = true;
    setLoading(true);
    setError(null);
    fetchContactDetail(contactId)
      .then((res) => {
        if (!active) return;
        setContact(res.contact);
        setMessages(Array.isArray(res.recentMessages) ? res.recentMessages : []);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load contact details");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, contactId]);

  const handleConsentChange = async (nextStatus: ConsentStatus) => {
    if (!contact || !canWrite || savingConsent) return;
    setSavingConsent(true);
    try {
      const res = await updateContactConsent(contact._id, {
        status: nextStatus,
        source: "crm_profile",
      });
      setContact(res.contact);
      onUpdated();
      toast({
        title: "Consent updated",
        description: `WhatsApp consent set to ${nextStatus.replace("_", " ")}.`,
      });
    } catch (err: unknown) {
      toast({
        title: "Update failed",
        description: err instanceof Error ? err.message : "Could not update consent",
        variant: "destructive",
      });
    } finally {
      setSavingConsent(false);
    }
  };

  const consentStatus = contact?.whatsappOptIn?.status || "unknown";
  const customEntries = contact?.customFields
    ? Object.entries(contact.customFields).filter(([, v]) => v !== undefined && v !== "")
    : [];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Contact Profile</SheetTitle>
          <SheetDescription>
            Customer details, WhatsApp consent, and recent conversation history.
          </SheetDescription>
        </SheetHeader>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-[#00875A]" />
          </div>
        ) : error ? (
          <div className="mt-6 rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
            {error}
          </div>
        ) : contact ? (
          <div className="mt-6 space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar className="h-12 w-12">
                  <AvatarImage src={contact.avatar} />
                  <AvatarFallback className="bg-[#00875A]/10 text-[#00875A] font-semibold">
                    {contact.initials || contact.name.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <h3 className="text-base font-semibold truncate">{contact.name}</h3>
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <Badge
                      variant={contact.status === "Active" ? "default" : "secondary"}
                      className={
                        contact.status === "Blocked"
                          ? "bg-destructive text-destructive-foreground"
                          : contact.status === "Active"
                            ? "bg-[#00875A]"
                            : ""
                      }
                    >
                      {contact.status}
                    </Badge>
                    <Badge variant="outline" className="text-xs">
                      {consentStatus === "opted_in" ? (
                        <span className="flex items-center gap-1 text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" /> Opted In
                        </span>
                      ) : consentStatus === "opted_out" ? (
                        <span className="flex items-center gap-1 text-rose-700">
                          <ShieldAlert className="h-3 w-3" /> Opted Out
                        </span>
                      ) : (
                        "Consent Unknown"
                      )}
                    </Badge>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm" className="bg-[#00875A] hover:bg-[#064E3B]">
                <Link
                  href={`/conversations?phone=${encodeURIComponent(
                    contact.normalizedPhone || contact.phone
                  )}`}
                >
                  <MessageSquare className="mr-1.5 h-3.5 w-3.5" />
                  Message in Inbox
                </Link>
              </Button>
              {canWrite && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      onOpenChange(false);
                      onEdit(contact);
                    }}
                  >
                    <Edit className="mr-1.5 h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-destructive border-destructive/40"
                    onClick={() => {
                      onOpenChange(false);
                      onDelete(contact);
                    }}
                  >
                    <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                    Delete
                  </Button>
                </>
              )}
            </div>

            <Separator />

            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Phone className="h-4 w-4 shrink-0" />
                <span className="text-foreground font-medium">
                  {contact.normalizedPhone || contact.phone}
                </span>
              </div>
              {contact.email && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Mail className="h-4 w-4 shrink-0" />
                  <span className="text-foreground">{contact.email}</span>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                WhatsApp Messaging Consent
              </label>
              <Select
                value={consentStatus}
                disabled={!canWrite || savingConsent}
                onValueChange={(v) => void handleConsentChange(v as ConsentStatus)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="opted_in">Opted In (Approved for campaigns)</SelectItem>
                  <SelectItem value="unknown">Unknown (Service replies only)</SelectItem>
                  <SelectItem value="opted_out">Opted Out (Do not message)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Tags
              </p>
              {contact.tags && contact.tags.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {contact.tags.map((tag) => (
                    <Badge key={tag} variant="outline">
                      {tag}
                    </Badge>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">No tags assigned</p>
              )}
            </div>

            {customEntries.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Custom Fields
                </p>
                <div className="rounded-lg border divide-y text-sm">
                  {customEntries.map(([k, v]) => {
                    const def = customFieldDefs.find((d) => d.key === k);
                    return (
                      <div key={k} className="flex items-center justify-between px-3 py-2">
                        <span className="text-muted-foreground">{def?.label || k}</span>
                        <span className="font-medium">{String(v)}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {contact.notes && (
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Notes
                </p>
                <p className="rounded-lg border bg-muted/30 p-3 text-sm">{contact.notes}</p>
              </div>
            )}

            <Separator />

            <div className="space-y-3">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Recent Messages ({messages.length})
              </p>
              {messages.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No WhatsApp messages recorded with this contact in this workspace yet.
                </p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {messages.map((m) => (
                    <div
                      key={m._id}
                      className="rounded-lg border p-2.5 text-xs space-y-1 bg-background"
                    >
                      <div className="flex items-center justify-between">
                        <Badge variant="outline" className="text-[10px] capitalize">
                          {m.direction}
                        </Badge>
                        <span className="text-muted-foreground">
                          {new Date(m.timestamp).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-sm text-foreground">{m.message || "(Media / Template)"}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
