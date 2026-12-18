"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  MessageSquare,
  Phone,
  ShieldAlert,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { useToast } from "@/hooks/use-toast";
import { apiFetch } from "@/lib/api";
import {
  connectTwilioByocAccount,
  startWhatsAppEmbeddedSignup,
} from "@/lib/whatsapp-accounts";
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
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const DISMISS_PREFIX = "bw_onboarding_dismissed_";

function getDismissKey(workspaceId: string) {
  return `${DISMISS_PREFIX}${workspaceId}`;
}

export function WorkspaceOnboardingModal() {
  const pathname = usePathname() || "/";
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const {
    activeWorkspace,
    activeWorkspaceId,
    whatsappAccounts,
    whatsappAccountsLoaded,
    whatsappAccountsLoading,
    whatsappAccountsError,
    canAdmin,
    refreshWhatsAppAccounts,
    onboardingModalOpen,
    setOnboardingModalOpen,
  } = useWorkspace();
  const { toast } = useToast();

  const [connectingMeta, setConnectingMeta] = useState(false);
  const [twilioSid, setTwilioSid] = useState("");
  const [twilioToken, setTwilioToken] = useState("");
  const [twilioSender, setTwilioSender] = useState("");
  const [twilioSandbox, setTwilioSandbox] = useState(false);
  const [connectingTwilio, setConnectingTwilio] = useState(false);

  // Auto-open once per workspace if authenticated, loaded cleanly (no error), and 0 accounts connected
  useEffect(() => {
    if (
      authLoading ||
      !isAuthenticated ||
      !activeWorkspaceId ||
      whatsappAccountsLoading ||
      !whatsappAccountsLoaded ||
      Boolean(whatsappAccountsError) ||
      whatsappAccounts.length > 0 ||
      activeWorkspace?.onboardingDismissed
    ) {
      return;
    }

    if (pathname.startsWith("/whatsapp/callback") || pathname.startsWith("/settings/workspace")) {
      return;
    }

    try {
      if (localStorage.getItem(getDismissKey(activeWorkspaceId)) === "1") {
        return;
      }
    } catch {
      // ignore storage errors
    }

    setOnboardingModalOpen(true);
  }, [
    authLoading,
    isAuthenticated,
    activeWorkspaceId,
    whatsappAccountsLoading,
    whatsappAccountsLoaded,
    whatsappAccountsError,
    whatsappAccounts.length,
    activeWorkspace?.onboardingDismissed,
    pathname,
    setOnboardingModalOpen,
  ]);

  const handleDismiss = async () => {
    setOnboardingModalOpen(false);
    if (!activeWorkspaceId) return;
    try {
      localStorage.setItem(getDismissKey(activeWorkspaceId), "1");
    } catch {
      // ignore
    }
    if (canAdmin) {
      await apiFetch(`/api/auth/workspaces/${activeWorkspaceId}`, {
        method: "PATCH",
        body: JSON.stringify({ onboardingDismissed: true }),
      }).catch(() => {});
    }
  };

  const handleMetaConnect = async () => {
    setConnectingMeta(true);
    try {
      const redirectUri = `${window.location.origin}/whatsapp/callback`;
      const { authUrl } = await startWhatsAppEmbeddedSignup(redirectUri);
      window.location.href = authUrl;
    } catch (err: any) {
      toast({
        title: "Meta Embedded Signup unavailable",
        description: err?.message || "Could not start Meta Embedded Signup.",
        variant: "destructive",
      });
      setConnectingMeta(false);
    }
  };

  const handleTwilioConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setConnectingTwilio(true);
    try {
      await connectTwilioByocAccount({
        accountSid: twilioSid.trim(),
        authToken: twilioToken.trim(),
        senderNumber: twilioSandbox
          ? twilioSender.trim() || "+14155238886"
          : twilioSender.trim() || undefined,
        isSandbox: twilioSandbox,
      });
      await refreshWhatsAppAccounts();
      setOnboardingModalOpen(false);
      setTwilioSid("");
      setTwilioToken("");
      setTwilioSender("");
      toast({
        title: twilioSandbox ? "Twilio Sandbox connected" : "Twilio BYOC connected",
        description: "Your workspace is ready to send and receive WhatsApp messages.",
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

  return (
    <Dialog
      open={onboardingModalOpen}
      onOpenChange={(next) => {
        if (!next) void handleDismiss();
        else setOnboardingModalOpen(true);
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <MessageSquare className="h-5 w-5 text-[#00875A]" />
            Connect WhatsApp to {activeWorkspace?.name || "your workspace"}
          </DialogTitle>
          <DialogDescription>
            Choose a messaging provider to enable inbox conversations, templates, and automations.
          </DialogDescription>
        </DialogHeader>

        {!canAdmin ? (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Only workspace owners or admins can connect a WhatsApp Business number. Ask an
                admin to complete setup in Workspace Settings.
              </span>
            </div>
            <div className="flex justify-end">
              <Button type="button" variant="outline" onClick={() => void handleDismiss()}>
                Got it
              </Button>
            </div>
          </div>
        ) : (
          <Tabs defaultValue="meta" className="space-y-4">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="meta">Meta Cloud API (Primary)</TabsTrigger>
              <TabsTrigger value="twilio">Twilio BYOC / Sandbox</TabsTrigger>
            </TabsList>

            <TabsContent value="meta" className="space-y-4">
              <div className="space-y-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs text-[#475569]">
                <p className="flex items-center gap-2 font-semibold text-[#0F172A]">
                  <CheckCircle2 className="h-4 w-4 text-[#00875A]" />
                  Official Meta Embedded Signup
                </p>
                <p>
                  Connect your Meta Business Portfolio, WABA, and verified WhatsApp number. Supports
                  full template creation, editing, approval sync, and Cloud API webhooks.
                </p>
              </div>
              <div className="flex items-center justify-between gap-3">
                <Button type="button" variant="ghost" onClick={() => void handleDismiss()}>
                  Remind me later
                </Button>
                <Button
                  type="button"
                  disabled={connectingMeta}
                  onClick={() => void handleMetaConnect()}
                  className="bg-[#00875A] text-white hover:bg-[#064E3B]"
                >
                  {connectingMeta ? (
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  ) : (
                    <ExternalLink className="mr-1.5 h-4 w-4" />
                  )}
                  {connectingMeta ? "Redirecting..." : "Start Embedded Signup"}
                </Button>
              </div>
            </TabsContent>

            <TabsContent value="twilio">
              <form onSubmit={(e) => void handleTwilioConnect(e)} className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="onb-twilio-sid">Account SID</Label>
                  <Input
                    id="onb-twilio-sid"
                    required
                    value={twilioSid}
                    onChange={(e) => setTwilioSid(e.target.value)}
                    placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="onb-twilio-token">Auth Token</Label>
                  <Input
                    id="onb-twilio-token"
                    type="password"
                    required
                    value={twilioToken}
                    onChange={(e) => setTwilioToken(e.target.value)}
                    placeholder="Twilio Auth Token"
                  />
                </div>
                <div className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50/70 p-2.5">
                  <div>
                    <Label htmlFor="onb-sandbox" className="text-xs font-semibold text-amber-900">
                      Test-Only Twilio Sandbox
                    </Label>
                    <p className="text-[11px] text-amber-800">
                      Restricted to joined sandbox test numbers only.
                    </p>
                  </div>
                  <Switch
                    id="onb-sandbox"
                    checked={twilioSandbox}
                    onCheckedChange={(checked) => {
                      setTwilioSandbox(checked);
                      if (checked && !twilioSender) setTwilioSender("+14155238886");
                    }}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="onb-twilio-sender">Sender Number (Optional)</Label>
                  <Input
                    id="onb-twilio-sender"
                    value={twilioSender}
                    onChange={(e) => setTwilioSender(e.target.value)}
                    placeholder={twilioSandbox ? "+14155238886" : "+15551234567"}
                  />
                </div>
                <div className="flex items-center justify-between gap-3 pt-2">
                  <Button type="button" variant="ghost" onClick={() => void handleDismiss()}>
                    Skip for now
                  </Button>
                  <Button
                    type="submit"
                    disabled={connectingTwilio}
                    className="bg-[#00875A] text-white hover:bg-[#064E3B]"
                  >
                    <Phone className="mr-1.5 h-4 w-4" />
                    {connectingTwilio ? "Connecting..." : "Connect Twilio"}
                  </Button>
                </div>
              </form>
            </TabsContent>
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  );
}
