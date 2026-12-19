"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Loader2,
  Lock,
  Mail,
  Phone,
  Send,
  ShieldAlert,
  Tag,
  UserCheck,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import {
  type InboxNote,
  type InboxThreadSummary,
  type WorkspaceMemberItem,
  addThreadNote,
  updateInboxThread,
} from "@/lib/inbox-api";
import type { AgentPresenceSummary } from "@/lib/enterprise-api";

interface CustomerDetailsPaneProps {
  phoneNumber: string;
  contact: (InboxThreadSummary["contact"] & { notes?: string; phone?: string }) | null;
  threadStatus: "open" | "resolved";
  assignedTo: string | null;
  sla?: InboxThreadSummary["sla"];
  internalNotes: InboxNote[];
  members: WorkspaceMemberItem[];
  presence?: AgentPresenceSummary[];
  canWrite: boolean;
  onThreadUpdated: () => void;
}

export function CustomerDetailsPane({
  phoneNumber,
  contact,
  threadStatus,
  assignedTo,
  sla,
  internalNotes,
  members,
  presence = [],
  canWrite,
  onThreadUpdated,
}: CustomerDetailsPaneProps) {
  const { toast } = useToast();
  const [noteInput, setNoteInput] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [updatingMeta, setUpdatingMeta] = useState(false);

  const displayName = contact?.name || phoneNumber;
  const initials =
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || "")
      .join("") || "#";
  const consent = contact?.whatsappOptIn?.status || "unknown";

  const handleStatusChange = async (next: "open" | "resolved") => {
    if (!canWrite || updatingMeta) return;
    setUpdatingMeta(true);
    try {
      await updateInboxThread(phoneNumber, { status: next });
      onThreadUpdated();
      toast({ title: `Conversation marked ${next}` });
    } catch (err: unknown) {
      toast({
        title: "Update failed",
        description: err instanceof Error ? err.message : "Could not update status",
        variant: "destructive",
      });
    } finally {
      setUpdatingMeta(false);
    }
  };

  const handleAssignChange = async (nextAssignee: string) => {
    if (!canWrite || updatingMeta) return;
    setUpdatingMeta(true);
    try {
      await updateInboxThread(phoneNumber, {
        assignedTo: nextAssignee === "__unassigned__" ? null : nextAssignee,
      });
      onThreadUpdated();
      toast({ title: "Assignment updated" });
    } catch (err: unknown) {
      toast({
        title: "Assignment failed",
        description: err instanceof Error ? err.message : "Could not assign conversation",
        variant: "destructive",
      });
    } finally {
      setUpdatingMeta(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = noteInput.trim();
    if (!trimmed || !canWrite || savingNote) return;
    setSavingNote(true);
    try {
      await addThreadNote(phoneNumber, trimmed);
      setNoteInput("");
      onThreadUpdated();
      toast({ title: "Internal note added" });
    } catch (err: unknown) {
      toast({
        title: "Failed to add note",
        description: err instanceof Error ? err.message : "Could not save internal note",
        variant: "destructive",
      });
    } finally {
      setSavingNote(false);
    }
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto p-4 space-y-5 bg-background">
      <div className="flex items-center gap-3">
        <Avatar className="h-11 w-11">
          <AvatarFallback className="bg-[#00875A]/10 text-[#00875A] font-semibold">
            {initials}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold truncate">{displayName}</h3>
          <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
            <Phone className="h-3 w-3" /> {phoneNumber}
          </p>
          {contact?.email && (
            <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5 truncate">
              <Mail className="h-3 w-3" /> {contact.email}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <Badge
          variant="outline"
          className={
            consent === "opted_in"
              ? "border-emerald-300 text-emerald-700"
              : consent === "opted_out"
                ? "border-rose-300 text-rose-700"
                : ""
          }
        >
          {consent === "opted_in" ? (
            <span className="flex items-center gap-1">
              <CheckCircle2 className="h-3 w-3" /> Opted In
            </span>
          ) : consent === "opted_out" ? (
            <span className="flex items-center gap-1">
              <ShieldAlert className="h-3 w-3" /> Opted Out
            </span>
          ) : (
            "Consent Unknown"
          )}
        </Badge>
        <Button asChild size="sm" variant="ghost" className="h-7 text-xs">
          <Link href="/contacts">Manage Contact</Link>
        </Button>
      </div>

      <Separator />

      <div className="space-y-3">
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Conversation Status</Label>
          <Select
            value={threadStatus}
            disabled={!canWrite || updatingMeta}
            onValueChange={(v) => void handleStatusChange(v as "open" | "resolved")}
          >
            <SelectTrigger className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="open">Open</SelectItem>
              <SelectItem value="resolved">Resolved</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground flex items-center gap-1">
            <UserCheck className="h-3 w-3" /> Assigned Agent
          </Label>
          <Select
            value={assignedTo || "__unassigned__"}
            disabled={!canWrite || updatingMeta}
            onValueChange={(v) => void handleAssignChange(v)}
          >
            <SelectTrigger className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__unassigned__">Unassigned</SelectItem>
              {members.map((m) => {
                const label =
                  [m.firstName, m.lastName].filter(Boolean).join(" ").trim() || m.email;
                const p = presence.find((item) => String(item.userId) === String(m.userId));
                const statusTag = p
                  ? `${p.availability} · ${p.activeChatCount}/${p.maxConcurrentChats}`
                  : m.role;
                return (
                  <SelectItem key={m.userId} value={m.userId}>
                    {label} ({statusTag})
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        </div>

        {(sla?.firstResponseDueAt || sla?.resolutionDueAt) && (
          <div className="rounded-lg border border-border bg-muted/30 p-2.5 space-y-1 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-medium flex items-center gap-1 text-muted-foreground">
                <Clock className="h-3 w-3" /> SLA Targets
              </span>
              {(sla.firstResponseBreached || sla.resolutionBreached) && (
                <Badge variant="destructive" className="text-[10px] h-4 px-1.5">
                  Breached
                </Badge>
              )}
            </div>
            {sla.firstResponseDueAt && (
              <p className="text-[11px] text-muted-foreground">
                First response:{" "}
                {sla.firstResponseBreached
                  ? "Breached"
                  : new Date(sla.firstResponseDueAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
              </p>
            )}
            {sla.resolutionDueAt && (
              <p className="text-[11px] text-muted-foreground">
                Resolution:{" "}
                {sla.resolutionBreached
                  ? "Breached"
                  : new Date(sla.resolutionDueAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
              </p>
            )}
          </div>
        )}
      </div>

      <Separator />

      <div className="space-y-2">
        <Label className="text-xs text-muted-foreground flex items-center gap-1">
          <Tag className="h-3 w-3" /> Contact Tags
        </Label>
        {contact?.tags && contact.tags.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {contact.tags.map((tag) => (
              <Badge key={tag} variant="outline" className="text-xs">
                {tag}
              </Badge>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">No tags assigned</p>
        )}
      </div>

      <Separator />

      <div className="space-y-3 flex-1">
        <div className="flex items-center justify-between">
          <Label className="text-xs text-muted-foreground flex items-center gap-1">
            <Lock className="h-3 w-3" /> Internal Team Notes
          </Label>
          <span className="text-[10px] text-muted-foreground">Private to workspace</span>
        </div>

        <div className="space-y-2 max-h-48 overflow-y-auto">
          {internalNotes.length === 0 ? (
            <p className="text-xs text-muted-foreground">No internal notes yet.</p>
          ) : (
            internalNotes.map((n) => (
              <div
                key={n._id}
                className="rounded-lg border border-amber-200 bg-amber-50/70 p-2.5 text-xs space-y-1"
              >
                <div className="flex items-center justify-between text-[10px] text-amber-900/80">
                  <span className="font-semibold">{n.authorName}</span>
                  <span>{new Date(n.createdAt).toLocaleString()}</span>
                </div>
                <p className="text-[#0F172A]">{n.body}</p>
              </div>
            ))
          )}
        </div>

        {canWrite && (
          <form onSubmit={(e) => void handleAddNote(e)} className="space-y-2">
            <Textarea
              rows={2}
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Add an internal note for your team..."
              className="text-xs"
            />
            <Button
              type="submit"
              size="sm"
              variant="outline"
              disabled={savingNote || !noteInput.trim()}
              className="w-full h-8 text-xs"
            >
              {savingNote ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="mr-1.5 h-3.5 w-3.5" />
              )}
              Save Internal Note
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
