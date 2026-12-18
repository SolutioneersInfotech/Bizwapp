"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Phone,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { useToast } from "@/hooks/use-toast";
import {
  checkWhatsAppAccountHealth,
  connectTwilioByocAccount,
  disconnectWhatsAppAccount,
  fetchWhatsAppAccounts,
  setDefaultWhatsAppAccount,
  startWhatsAppEmbeddedSignup,
  syncAllWhatsAppAccounts,
  syncWorkspaceTemplates,
  type WhatsAppAccountSummary,
} from "@/lib/whatsapp-accounts";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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

function qualityBadgeClass(rating?: string) {
  const r = (rating || "").toUpperCase();
  if (r === "GREEN") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (r === "YELLOW") return "border-amber-200 bg-amber-50 text-amber-700";
  if (r === "RED") return "border-rose-200 bg-rose-50 text-rose-700";
  return "border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]";
}

export function WhatsAppAccountsManager({ compact = false }: { compact?: boolean }) {
  const { activeWorkspace, canAdmin, refreshWhatsAppAccounts } = useWorkspace();
  const { toast } = useToast();

  const [accounts, setAccounts] = useState<WhatsAppAccountSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDisconnected, setShowDisconnected] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [syncingAll, setSyncingAll] = useState(false);
  const [syncingTemplates, setSyncingTemplates] = useState(false);
  const [busyAccountId, setBusyAccountId] = useState<string | null>(null);
  const [disconnectTarget, setDisconnectTarget] = useState<WhatsAppAccountSummary | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [twilioOpen, setTwilioOpen] = useState(false);
  const [twilioSid, setTwilioSid] = useState("");
  const [twilioToken, setTwilioToken] = useState("");
  const [twilioSender, setTwilioSender] = useState("");
  const [twilioName, setTwilioName] = useState("");
  const [twilioSandbox, setTwilioSandbox] = useState(false);
  const [connectingTwilio, setConnectingTwilio] = useState(false);

  const loadAccounts = useCallback(async () => {
    if (!activeWorkspace) return;
    setLoading(true);
    setLoadError(null);
    try {
      const list = await fetchWhatsAppAccounts(showDisconnected);
      setAccounts(list);
    } catch (err: any) {
      setLoadError(err?.message || "Failed to load WhatsApp Business accounts.");
    } finally {
      setLoading(false);
    }
  }, [activeWorkspace, showDisconnected]);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  const handleConnectWhatsApp = async () => {
    setConnecting(true);
    try {
      const redirectUri = `${window.location.origin}/whatsapp/callback`;
      const { authUrl } = await startWhatsAppEmbeddedSignup(redirectUri);
      window.location.href = authUrl;
    } catch (err: any) {
      toast({
        title: "Embedded Signup unavailable",
        description: err?.message || "Could not start Meta Embedded Signup.",
        variant: "destructive",
      });
      setConnecting(false);
    }
  };

  const handleSyncAll = async () => {
    setSyncingAll(true);
    try {
      await syncAllWhatsAppAccounts();
      await Promise.all([loadAccounts(), refreshWhatsAppAccounts()]);
      toast({
        title: "Accounts synchronized",
        description: "Latest phone numbers, quality ratings, and messaging tiers fetched from Meta.",
      });
    } catch (err: any) {
      toast({
        title: "Account sync failed",
        description: err?.message || "Could not synchronize WhatsApp accounts.",
        variant: "destructive",
      });
    } finally {
      setSyncingAll(false);
    }
  };

  const handleHealthCheck = async (accountId: string) => {
    setBusyAccountId(accountId);
    try {
      const res = await checkWhatsAppAccountHealth(accountId);
      await Promise.all([loadAccounts(), refreshWhatsAppAccounts()]);
      toast({
        title: "Health check complete",
        description: `Status: ${res.account.healthStatus}${res.account.qualityRating ? ` · Quality: ${res.account.qualityRating}` : ""}`,
      });
    } catch (err: any) {
      toast({
        title: "Health check failed",
        description: err?.message || "Unable to verify WhatsApp connection.",
        variant: "destructive",
      });
    } finally {
      setBusyAccountId(null);
    }
  };

  const handleSetDefault = async (accountId: string) => {
    setBusyAccountId(accountId);
    try {
      await setDefaultWhatsAppAccount(accountId);
      await Promise.all([loadAccounts(), refreshWhatsAppAccounts()]);
      toast({ title: "Default WhatsApp number updated" });
    } catch (err: any) {
      toast({
        title: "Failed to set default",
        description: err?.message || "Could not update default number.",
        variant: "destructive",
      });
    } finally {
      setBusyAccountId(null);
    }
  };

  const handleConfirmDisconnect = async () => {
    if (!disconnectTarget) return;
    const target = disconnectTarget;
    setDisconnectTarget(null);
    setBusyAccountId(target.id);
    try {
      await disconnectWhatsAppAccount(target.id);
      await Promise.all([loadAccounts(), refreshWhatsAppAccounts()]);
      toast({
        title: "WhatsApp number disconnected",
        description: `${target.displayPhoneNumber || target.phoneNumberId} has been safely disconnected.`,
      });
    } catch (err: any) {
      toast({
        title: "Disconnect failed",
        description: err?.message || "Could not disconnect number.",
        variant: "destructive",
      });
    } finally {
      setBusyAccountId(null);
    }
  };

  const handleSyncTemplates = async (wabaId?: string) => {
    setSyncingTemplates(true);
    try {
      const res = await syncWorkspaceTemplates(wabaId);
      toast({
        title: "Templates synchronized",
        description: `${res.count} template(s) synced from Meta.`,
      });
    } catch (err: any) {
      toast({
        title: "Template sync failed",
        description: err?.message || "Could not sync WhatsApp templates.",
        variant: "destructive",
      });
    } finally {
      setSyncingTemplates(false);
    }
  };

  const handleConnectTwilio = async (e: React.FormEvent) => {
    e.preventDefault();
    setConnectingTwilio(true);
    try {
      await connectTwilioByocAccount({
        accountSid: twilioSid.trim(),
        authToken: twilioToken.trim(),
        senderNumber: twilioSandbox ? (twilioSender.trim() || "+14155238886") : twilioSender.trim() || undefined,
        friendlyName: twilioName.trim() || undefined,
        isSandbox: twilioSandbox,
      });
      await Promise.all([loadAccounts(), refreshWhatsAppAccounts()]);
      setTwilioOpen(false);
      setTwilioSid("");
      setTwilioToken("");
      setTwilioSender("");
      setTwilioName("");
      setTwilioSandbox(false);
      toast({
        title: twilioSandbox ? "Twilio Sandbox connected (Test Only)" : "Twilio BYOC connected",
        description: "Credentials validated and encrypted on the server.",
      });
    } catch (err: any) {
      toast({
        title: "Twilio connection failed",
        description: err?.message || "Could not validate Twilio credentials.",
        variant: "destructive",
      });
    } finally {
      setConnectingTwilio(false);
    }
  };

  const activeAccounts = accounts.filter((a) => a.status === "active");
  const disconnectedAccounts = accounts.filter((a) => a.status === "disconnected");

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-[#0F172A]">
              <Phone className="h-4 w-4 text-[#00875A]" />
              WhatsApp Business Accounts ({activeAccounts.length} active)
            </h2>
            <p className="mt-1 text-xs text-[#64748B]">
              Connect Meta WhatsApp Business Accounts and phone numbers for{" "}
              <span className="font-medium text-[#0F172A]">
                {activeWorkspace?.name || "this workspace"}
              </span>{" "}
              via Embedded Signup. Credentials are encrypted at rest on the server.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeAccounts.length > 0 && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={syncingTemplates}
                  onClick={() => void handleSyncTemplates()}
                >
                  <RefreshCw
                    className={`mr-1.5 h-3.5 w-3.5 ${syncingTemplates ? "animate-spin" : ""}`}
                  />
                  {syncingTemplates ? "Syncing..." : "Sync Templates"}
                </Button>
                {canAdmin && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={syncingAll}
                    onClick={() => void handleSyncAll()}
                  >
                    <RefreshCw
                      className={`mr-1.5 h-3.5 w-3.5 ${syncingAll ? "animate-spin" : ""}`}
                    />
                    {syncingAll ? "Syncing..." : "Sync Accounts"}
                  </Button>
                )}
              </>
            )}

            {canAdmin && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setTwilioOpen(true)}
                >
                  Connect Twilio (BYOC)
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={connecting}
                  onClick={() => void handleConnectWhatsApp()}
                  className="bg-[#00875A] text-white hover:bg-[#064E3B]"
                >
                  {connecting ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="mr-1.5 h-3.5 w-3.5" />
                  )}
                  {connecting ? "Redirecting..." : "Connect Meta WhatsApp"}
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Guided 3-step onboarding card when empty or non-compact */}
        {(!compact && activeAccounts.length === 0 && !loading) && (
          <div className="mt-5 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
              <Sparkles className="h-4 w-4 text-[#00875A]" />
              Guided WhatsApp Business Onboarding
            </div>
            <p className="mt-1 text-xs text-[#64748B]">
              {canAdmin
                ? "Complete Meta Embedded Signup in three steps to enable messaging, templates, and real-time webhooks."
                : "Ask a workspace owner or admin to connect a WhatsApp Business Account."}
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {[
                {
                  step: "1. Authorize with Meta",
                  desc: "Sign in with your Facebook Business account and grant WhatsApp permissions.",
                },
                {
                  step: "2. Select WABA & Number",
                  desc: "Choose your Business Portfolio, WABA, and verified WhatsApp phone number.",
                },
                {
                  step: "3. Sync & Message",
                  desc: "BizWapp encrypts your workspace token and syncs approved templates automatically.",
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="rounded-lg border border-[#E2E8F0] bg-white p-3"
                >
                  <p className="text-xs font-semibold text-[#064E3B]">{item.step}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#64748B]">{item.desc}</p>
                </div>
              ))}
            </div>
            {canAdmin && (
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Button
                  type="button"
                  size="sm"
                  disabled={connecting}
                  onClick={() => void handleConnectWhatsApp()}
                  className="bg-[#00875A] text-white hover:bg-[#064E3B]"
                >
                  Start Embedded Signup
                  <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
                </Button>
                <Link
                  href="/templates"
                  className="text-xs font-medium text-[#00875A] hover:underline"
                >
                  View Template Directory →
                </Link>
              </div>
            )}
          </div>
        )}

        {loadError && (
          <div className="mt-4 flex items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
            <span className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {loadError}
            </span>
            <Button size="sm" variant="outline" onClick={() => void loadAccounts()}>
              Retry
            </Button>
          </div>
        )}

        {loading ? (
          <div className="mt-4 flex items-center gap-2 py-6 text-xs text-[#64748B]">
            <Loader2 className="h-4 w-4 animate-spin text-[#00875A]" />
            Loading connected WhatsApp Business numbers...
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {activeAccounts.map((acc) => {
              const isBusy = busyAccountId === acc.id;
              return (
                <div
                  key={acc.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] p-4"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[#0F172A]">
                        {acc.verifiedName || acc.displayPhoneNumber || acc.phoneNumberId}
                      </span>
                      <Badge variant="outline" className="border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]">
                        {acc.provider === "twilio" ? "Twilio BYOC" : "Meta Cloud API"}
                      </Badge>
                      {acc.isSandbox && (
                        <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100">
                          Sandbox (Test Only)
                        </Badge>
                      )}
                      {acc.isDefault && (
                        <Badge className="bg-[#D1FAE5] text-[#064E3B] hover:bg-[#D1FAE5]">
                          Default
                        </Badge>
                      )}
                      <Badge
                        variant="outline"
                        className={
                          acc.healthStatus === "healthy"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : acc.healthStatus === "invalid_token"
                              ? "border-rose-200 bg-rose-50 text-rose-700"
                              : "border-amber-200 bg-amber-50 text-amber-700"
                        }
                      >
                        <ShieldCheck className="mr-1 h-3 w-3" />
                        {acc.healthStatus}
                      </Badge>
                      {acc.qualityRating && (
                        <Badge variant="outline" className={qualityBadgeClass(acc.qualityRating)}>
                          Quality: {acc.qualityRating}
                        </Badge>
                      )}
                      {acc.messagingLimitTier && (
                        <Badge variant="outline" className="border-[#E2E8F0] text-[#475569]">
                          {acc.messagingLimitTier}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-[#64748B]">
                      {acc.displayPhoneNumber || "No display number"} · Phone ID:{" "}
                      <span className="font-mono">{acc.phoneNumberId}</span> · WABA:{" "}
                      <span className="font-mono">{acc.wabaId}</span>
                      {acc.nameStatus ? ` · Name: ${acc.nameStatus}` : ""}
                    </p>
                    {acc.lastError && (
                      <p className="text-xs text-rose-600">{acc.lastError}</p>
                    )}
                  </div>

                  {canAdmin && (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => void handleHealthCheck(acc.id)}
                      >
                        {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Check Health"}
                      </Button>
                      {!acc.isDefault && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => void handleSetDefault(acc.id)}
                        >
                          Set Default
                        </Button>
                      )}
                      {acc.healthStatus === "invalid_token" && (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => void handleConnectWhatsApp()}
                          className="bg-[#00875A] text-white hover:bg-[#064E3B]"
                        >
                          Reconnect
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => setDisconnectTarget(acc)}
                        className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                      >
                        <Trash2 className="mr-1 h-3.5 w-3.5" />
                        Disconnect
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}

            {disconnectedAccounts.length > 0 && (
              <div className="pt-2">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-medium text-[#64748B]">
                    Disconnected Numbers ({disconnectedAccounts.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowDisconnected((v) => !v)}
                    className="text-xs font-medium text-[#00875A] hover:underline"
                  >
                    {showDisconnected ? "Hide" : "Show"}
                  </button>
                </div>
                <div className="space-y-2">
                  {disconnectedAccounts.map((acc) => (
                    <div
                      key={acc.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5"
                    >
                      <div className="text-xs text-[#64748B]">
                        <span className="font-semibold text-[#0F172A]">
                          {acc.verifiedName || acc.displayPhoneNumber || acc.phoneNumberId}
                        </span>{" "}
                        · Phone ID: <span className="font-mono">{acc.phoneNumberId}</span> ·{" "}
                        <span className="text-rose-600">Disconnected</span>
                      </div>
                      {canAdmin && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => void handleConnectWhatsApp()}
                        >
                          <CheckCircle2 className="mr-1.5 h-3.5 w-3.5 text-[#00875A]" />
                          Reconnect via Meta
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <AlertDialog
        open={Boolean(disconnectTarget)}
        onOpenChange={(open) => {
          if (!open) setDisconnectTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Disconnect WhatsApp number?</AlertDialogTitle>
            <AlertDialogDescription>
              Disconnecting{" "}
              <span className="font-semibold text-[#0F172A]">
                {disconnectTarget?.displayPhoneNumber || disconnectTarget?.phoneNumberId}
              </span>{" "}
              revokes its workspace token and pauses outbound messaging from this number until
              reconnected. Existing conversation history is preserved.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void handleConfirmDisconnect()}
              className="bg-rose-600 text-white hover:bg-rose-700"
            >
              Disconnect Number
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={twilioOpen} onOpenChange={setTwilioOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Connect Twilio WhatsApp (BYOC)</DialogTitle>
            <DialogDescription>
              Bring your own Twilio Account SID and Auth Token. Credentials are validated and
              encrypted at rest on the server. Twilio billing remains on your Twilio account.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleConnectTwilio(e)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="twilio-sid">Twilio Account SID</Label>
              <Input
                id="twilio-sid"
                required
                value={twilioSid}
                onChange={(e) => setTwilioSid(e.target.value)}
                placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="twilio-token">Twilio Auth Token</Label>
              <Input
                id="twilio-token"
                type="password"
                required
                value={twilioToken}
                onChange={(e) => setTwilioToken(e.target.value)}
                placeholder="Enter Twilio Auth Token"
              />
            </div>
            <div className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50/70 p-3">
              <div>
                <Label htmlFor="twilio-sandbox" className="text-xs font-semibold text-amber-900">
                  Test-Only Twilio Sandbox
                </Label>
                <p className="text-[11px] text-amber-800">
                  Restricted to joined sandbox participants only. Not for production traffic.
                </p>
              </div>
              <Switch
                id="twilio-sandbox"
                checked={twilioSandbox}
                onCheckedChange={(checked) => {
                  setTwilioSandbox(checked);
                  if (checked && !twilioSender) setTwilioSender("+14155238886");
                }}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="twilio-sender">
                WhatsApp Sender Number {twilioSandbox ? "(Sandbox)" : "(Optional if auto-discovered)"}
              </Label>
              <Input
                id="twilio-sender"
                value={twilioSender}
                onChange={(e) => setTwilioSender(e.target.value)}
                placeholder={twilioSandbox ? "+14155238886" : "+15551234567"}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="twilio-name">Display Label (Optional)</Label>
              <Input
                id="twilio-name"
                value={twilioName}
                onChange={(e) => setTwilioName(e.target.value)}
                placeholder="Support Twilio Sender"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setTwilioOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={connectingTwilio}
                className="bg-[#00875A] text-white hover:bg-[#064E3B]"
              >
                {connectingTwilio ? "Validating..." : "Validate & Connect"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
