"use client";

import { useState } from "react";
import { ListPlus, MessageSquareQuote, Plus, Trash2 } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import {
  type CustomFieldDefinitionSummary,
  type CustomFieldType,
  type SavedReplySummary,
  createCustomField,
  createSavedReply,
  deleteCustomField,
  deleteSavedReply,
} from "@/lib/enterprise-api";

interface CustomFieldsTabProps {
  workspaceId: string;
  customFields: CustomFieldDefinitionSummary[];
  savedReplies: SavedReplySummary[];
  canWriteContacts: boolean;
  canReplyInbox: boolean;
  onRefresh: () => Promise<void>;
}

export function CustomFieldsTab({
  workspaceId,
  customFields,
  savedReplies,
  canWriteContacts,
  canReplyInbox,
  onRefresh,
}: CustomFieldsTabProps) {
  const { toast } = useToast();
  const [fieldOpen, setFieldOpen] = useState(false);
  const [fieldLabel, setFieldLabel] = useState("");
  const [fieldKey, setFieldKey] = useState("");
  const [fieldType, setFieldType] = useState<CustomFieldType>("text");
  const [fieldOptions, setFieldOptions] = useState("");
  const [savingField, setSavingField] = useState(false);

  const [replyOpen, setReplyOpen] = useState(false);
  const [replyTitle, setReplyTitle] = useState("");
  const [replyShortcut, setReplyShortcut] = useState("");
  const [replyBody, setReplyBody] = useState("");
  const [replyVisibility, setReplyVisibility] = useState<"team" | "personal">("team");
  const [savingReply, setSavingReply] = useState(false);

  const handleCreateField = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fieldLabel.trim() || !fieldKey.trim()) return;
    setSavingField(true);
    try {
      await createCustomField(workspaceId, {
        label: fieldLabel.trim(),
        key: fieldKey.trim().toLowerCase().replace(/[^a-z0-9_]/g, "_"),
        fieldType,
        options:
          fieldType === "select"
            ? fieldOptions
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean)
            : [],
      });
      toast({ title: "Custom field created" });
      setFieldOpen(false);
      setFieldLabel("");
      setFieldKey("");
      setFieldOptions("");
      await onRefresh();
    } catch (err: unknown) {
      toast({
        title: "Create failed",
        description: err instanceof Error ? err.message : "Could not create custom field.",
        variant: "destructive",
      });
    } finally {
      setSavingField(false);
    }
  };

  const handleCreateReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyTitle.trim() || !replyShortcut.trim() || !replyBody.trim()) return;
    setSavingReply(true);
    try {
      await createSavedReply(workspaceId, {
        title: replyTitle.trim(),
        shortcut: replyShortcut.trim().toLowerCase().replace(/\s+/g, "-"),
        body: replyBody.trim(),
        visibility: replyVisibility,
      });
      toast({ title: "Saved reply created" });
      setReplyOpen(false);
      setReplyTitle("");
      setReplyShortcut("");
      setReplyBody("");
      await onRefresh();
    } catch (err: unknown) {
      toast({
        title: "Create failed",
        description: err instanceof Error ? err.message : "Could not create saved reply.",
        variant: "destructive",
      });
    } finally {
      setSavingReply(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
          <div>
            <CardTitle className="text-base font-semibold">Custom contact fields</CardTitle>
            <CardDescription>
              Define typed attributes displayed on contact profiles and available in filters.
            </CardDescription>
          </div>
          {canWriteContacts && (
            <Button size="sm" onClick={() => setFieldOpen(true)} className="bg-[#00875A] text-white hover:bg-[#064E3B]">
              <Plus className="mr-1.5 h-4 w-4" />
              Add field
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-2">
          {customFields.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              No custom contact fields defined.
            </div>
          ) : (
            customFields.map((f) => (
              <div
                key={f._id}
                className="flex items-center justify-between gap-3 rounded-lg border border-border px-3.5 py-2.5"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <ListPlus className="h-4 w-4 text-[#00875A]" />
                    <span className="text-sm font-medium">{f.label}</span>
                    <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{f.key}</code>
                    <Badge variant="outline" className="capitalize text-[11px]">
                      {f.fieldType}
                    </Badge>
                  </div>
                  {f.options?.length > 0 && (
                    <p className="mt-0.5 text-xs text-muted-foreground">Options: {f.options.join(", ")}</p>
                  )}
                </div>
                {canWriteContacts && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    onClick={async () => {
                      await deleteCustomField(workspaceId, f._id);
                      toast({ title: "Custom field deleted" });
                      await onRefresh();
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
          <div>
            <CardTitle className="text-base font-semibold">Saved replies</CardTitle>
            <CardDescription>
              Reusable canned responses available inside the Team Inbox composer.
            </CardDescription>
          </div>
          {canReplyInbox && (
            <Button size="sm" variant="outline" onClick={() => setReplyOpen(true)}>
              <Plus className="mr-1.5 h-4 w-4" />
              New saved reply
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-2">
          {savedReplies.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              No saved replies created yet.
            </div>
          ) : (
            savedReplies.map((r) => (
              <div
                key={r._id}
                className="flex items-start justify-between gap-3 rounded-lg border border-border px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <MessageSquareQuote className="h-4 w-4 text-[#00875A]" />
                    <span className="text-sm font-medium">{r.title}</span>
                    <code className="rounded bg-muted px-1.5 py-0.5 text-xs">/{r.shortcut}</code>
                    <Badge variant="secondary" className="capitalize text-[11px]">
                      {r.visibility}
                    </Badge>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{r.body}</p>
                </div>
                {canReplyInbox && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    onClick={async () => {
                      await deleteSavedReply(workspaceId, r._id);
                      toast({ title: "Saved reply deleted" });
                      await onRefresh();
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Dialog open={fieldOpen} onOpenChange={setFieldOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add custom contact field</DialogTitle>
            <DialogDescription>Create a workspace-scoped field for contacts.</DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleCreateField(e)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="cf-label">Display label</Label>
              <Input
                id="cf-label"
                required
                placeholder="e.g. Account Tier"
                value={fieldLabel}
                onChange={(e) => {
                  setFieldLabel(e.target.value);
                  if (!fieldKey) {
                    setFieldKey(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""));
                  }
                }}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="cf-key">Field key</Label>
                <Input
                  id="cf-key"
                  required
                  placeholder="account_tier"
                  value={fieldKey}
                  onChange={(e) => setFieldKey(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cf-type">Type</Label>
                <Select value={fieldType} onValueChange={(v) => setFieldType(v as CustomFieldType)}>
                  <SelectTrigger id="cf-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="text">Text</SelectItem>
                    <SelectItem value="number">Number</SelectItem>
                    <SelectItem value="date">Date</SelectItem>
                    <SelectItem value="boolean">Yes / No</SelectItem>
                    <SelectItem value="select">Select options</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            {fieldType === "select" && (
              <div className="space-y-1.5">
                <Label htmlFor="cf-options">Options (comma-separated)</Label>
                <Input
                  id="cf-options"
                  placeholder="Starter, Growth, Enterprise"
                  value={fieldOptions}
                  onChange={(e) => setFieldOptions(e.target.value)}
                />
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFieldOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingField} className="bg-[#00875A] text-white hover:bg-[#064E3B]">
                {savingField ? "Saving..." : "Create field"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={replyOpen} onOpenChange={setReplyOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create saved reply</DialogTitle>
            <DialogDescription>Add a quick reply snippet for your inbox.</DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleCreateReply(e)} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="sr-title">Title</Label>
                <Input
                  id="sr-title"
                  required
                  placeholder="Greeting"
                  value={replyTitle}
                  onChange={(e) => setReplyTitle(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sr-shortcut">Shortcut</Label>
                <Input
                  id="sr-shortcut"
                  required
                  placeholder="hi"
                  value={replyShortcut}
                  onChange={(e) => setReplyShortcut(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sr-visibility">Visibility</Label>
              <Select value={replyVisibility} onValueChange={(v) => setReplyVisibility(v as "team" | "personal")}>
                <SelectTrigger id="sr-visibility">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="team">Team-wide</SelectItem>
                  <SelectItem value="personal">Personal only</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sr-body">Message</Label>
              <Textarea
                id="sr-body"
                required
                rows={4}
                placeholder="Hi! How can we help you today?"
                value={replyBody}
                onChange={(e) => setReplyBody(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setReplyOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingReply} className="bg-[#00875A] text-white hover:bg-[#064E3B]">
                {savingReply ? "Saving..." : "Save reply"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
