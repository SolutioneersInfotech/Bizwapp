"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Download,
  Loader2,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Tag,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  type BillingCycle,
  type BillingInvoice,
  type BillingProfile,
  type CheckoutMode,
  type CheckoutSessionPayload,
  type EffectiveSubscriptionState,
  type PlanCode,
  type PublicCatalog,
  INDIAN_STATES_AND_UTS,
  cancelBillingSubscription,
  createBillingCheckout,
  fetchBillingInvoices,
  fetchBillingProfile,
  fetchInvoiceDocument,
  fetchPublicPricingCatalog,
  fetchWorkspaceSubscription,
  manageWorkspaceAddon,
  reconcileBillingSubscription,
  redeemWorkspacePromotion,
  updateBillingProfile,
  verifyBillingCheckout,
} from "@/lib/subscription-api";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function formatInr(minor: number): string {
  const val = minor / 100;
  return `₹${val.toLocaleString("en-IN", { minimumFractionDigits: minor % 100 === 0 ? 0 : 2, maximumFractionDigits: 2 })}`;
}

function formatDate(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function daysRemaining(iso?: string | null): number | null {
  if (!iso) return null;
  const diff = new Date(iso).getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / 86400000));
}

export function BillingSubscriptionTab() {
  const { activeWorkspaceId, hasPermission, refreshWorkspaces } = useWorkspace();
  const { toast } = useToast();
  const canManageBilling = hasPermission("workspace:manage");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [subState, setSubState] = useState<EffectiveSubscriptionState | null>(null);
  const [catalog, setCatalog] = useState<PublicCatalog | null>(null);
  const [profile, setProfile] = useState<Partial<BillingProfile>>({
    legalName: "",
    billingEmail: "",
    gstin: "",
    address: { line1: "", city: "", state: "KA", postalCode: "", country: "IN" },
  });
  const [invoices, setInvoices] = useState<BillingInvoice[]>([]);

  const [cycle, setCycle] = useState<BillingCycle>("monthly");
  const [checkoutMode, setCheckoutMode] = useState<CheckoutMode>("subscription");
  const [pendingCheckout, setPendingCheckout] = useState<CheckoutSessionPayload | null>(null);
  const [checkoutState, setCheckoutState] = useState<
    "idle" | "creating" | "pending_verification" | "verifying" | "failed" | "cancelled"
  >("idle");
  const [checkoutError, setCheckoutError] = useState("");

  const [promoCode, setPromoCode] = useState("");
  const [redeemingPromo, setRedeemingPromo] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [reconciling, setReconciling] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [busyAddon, setBusyAddon] = useState<string | null>(null);

  const epochRef = useRef(0);

  const loadAll = useCallback(async () => {
    if (!activeWorkspaceId) return;
    const reqEpoch = ++epochRef.current;
    setLoading(true);
    setError("");
    setPendingCheckout(null);
    setCheckoutState("idle");
    try {
      const [sub, cat, prof, invs] = await Promise.all([
        fetchWorkspaceSubscription(activeWorkspaceId),
        fetchPublicPricingCatalog(),
        fetchBillingProfile(activeWorkspaceId).catch(() => null),
        fetchBillingInvoices(activeWorkspaceId).catch(() => []),
      ]);
      if (reqEpoch !== epochRef.current) return; // Discard stale workspace response
      setSubState(sub);
      setCatalog(cat);
      if (prof) {
        setProfile({
          legalName: prof.legalName || "",
          billingEmail: prof.billingEmail || "",
          gstin: prof.gstin || "",
          address: {
            line1: prof.address?.line1 || "",
            city: prof.address?.city || "",
            state: prof.address?.state || "KA",
            postalCode: prof.address?.postalCode || "",
            country: prof.address?.country || "IN",
          },
        });
      } else {
        setProfile({
          legalName: "",
          billingEmail: "",
          gstin: "",
          address: { line1: "", city: "", state: "KA", postalCode: "", country: "IN" },
        });
      }
      setInvoices(invs);
    } catch (err) {
      if (reqEpoch !== epochRef.current) return;
      setError(err instanceof Error ? err.message : "Failed to load billing details");
    } finally {
      if (reqEpoch === epochRef.current) setLoading(false);
    }
  }, [activeWorkspaceId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspaceId || !canManageBilling) return;
    setSavingProfile(true);
    try {
      const saved = await updateBillingProfile(activeWorkspaceId, profile);
      setProfile(saved);
      toast({ title: "Billing profile saved", description: "GST and billing details updated." });
    } catch (err) {
      toast({
        title: "Unable to save billing profile",
        description: err instanceof Error ? err.message : "Validation failed",
        variant: "destructive",
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleStartCheckout = async (planCode: PlanCode) => {
    if (!activeWorkspaceId || !canManageBilling) return;
    setCheckoutState("creating");
    setCheckoutError("");
    try {
      const session = await createBillingCheckout(activeWorkspaceId, {
        planCode,
        billingCycle: cycle,
        provider: "razorpay",
        checkoutMode,
      });
      setPendingCheckout(session);

      if (typeof window !== "undefined" && !window.Razorpay && session.provider === "razorpay" && session.keyId) {
        await new Promise<void>((resolve) => {
          const script = document.createElement("script");
          script.src = "https://checkout.razorpay.com/v1/checkout.js";
          script.async = true;
          script.onload = () => resolve();
          script.onerror = () => resolve();
          document.body.appendChild(script);
        });
      }

      if (typeof window !== "undefined" && window.Razorpay && session.keyId) {
        setCheckoutState("pending_verification");
        const rzp = new window.Razorpay({
          key: session.keyId,
          order_id: session.providerOrderId || undefined,
          subscription_id: session.providerSubscriptionId || undefined,
          name: "BizWapp",
          description: `${planCode.toUpperCase()} (${cycle})`,
          handler: async (resp: Record<string, string>) => {
            setCheckoutState("verifying");
            try {
              await verifyBillingCheckout(activeWorkspaceId, {
                transactionId: session.transactionId,
                providerOrderId: resp.razorpay_order_id || session.providerOrderId || undefined,
                providerSubscriptionId:
                  resp.razorpay_subscription_id || session.providerSubscriptionId || undefined,
                providerPaymentId: resp.razorpay_payment_id,
                signature: resp.razorpay_signature,
              });
              toast({ title: "Subscription activated", description: "Payment verified on server." });
              await loadAll();
              await refreshWorkspaces();
            } catch (verErr) {
              setCheckoutState("failed");
              setCheckoutError(
                verErr instanceof Error ? verErr.message : "Payment verification failed",
              );
            }
          },
          modal: {
            ondismiss: () => {
              setCheckoutState("cancelled");
            },
          },
        });
        rzp.open();
      } else {
        setCheckoutState("pending_verification");
      }
    } catch (err) {
      setCheckoutState("failed");
      setCheckoutError(err instanceof Error ? err.message : "Checkout creation failed");
    }
  };

  const handleRedeemPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspaceId || !canManageBilling || !promoCode.trim()) return;
    setRedeemingPromo(true);
    try {
      await redeemWorkspacePromotion(activeWorkspaceId, promoCode.trim(), subState?.subscription.planCode);
      setPromoCode("");
      toast({ title: "Promotion redeemed", description: "Price protection applied to workspace." });
      await loadAll();
    } catch (err) {
      toast({
        title: "Promotion unavailable",
        description: err instanceof Error ? err.message : "Could not redeem promotion",
        variant: "destructive",
      });
    } finally {
      setRedeemingPromo(false);
    }
  };

  const handleCancelSubscription = async () => {
    if (!activeWorkspaceId || !canManageBilling) return;
    setCancelling(true);
    try {
      await cancelBillingSubscription(activeWorkspaceId, false);
      toast({
        title: "Cancellation scheduled",
        description: "Your plan remains active until the end of the current period.",
      });
      await loadAll();
    } catch (err) {
      toast({
        title: "Cancellation failed",
        description: err instanceof Error ? err.message : "Unable to cancel",
        variant: "destructive",
      });
    } finally {
      setCancelling(false);
    }
  };

  const handleReconcile = async () => {
    if (!activeWorkspaceId || !canManageBilling) return;
    setReconciling(true);
    try {
      await reconcileBillingSubscription(activeWorkspaceId);
      toast({ title: "Subscription synced", description: "Status reconciled with billing state." });
      await loadAll();
    } catch (err) {
      toast({
        title: "Reconciliation failed",
        description: err instanceof Error ? err.message : "Unable to reconcile",
        variant: "destructive",
      });
    } finally {
      setReconciling(false);
    }
  };

  const handleAddonAction = async (addonCode: string, action: "attach" | "cancel") => {
    if (!activeWorkspaceId || !canManageBilling) return;
    setBusyAddon(addonCode);
    try {
      await manageWorkspaceAddon(activeWorkspaceId, { addonCode, quantity: 1, action });
      toast({ title: "Add-on updated" });
      await loadAll();
    } catch (err) {
      toast({
        title: "Add-on update unavailable",
        description: err instanceof Error ? err.message : "Could not update add-on",
        variant: "destructive",
      });
    } finally {
      setBusyAddon(null);
    }
  };

  const handleDownloadInvoice = async (invoiceId: string) => {
    if (!activeWorkspaceId) return;
    try {
      const doc = await fetchInvoiceDocument(activeWorkspaceId, invoiceId);
      const html = `<!doctype html><html><head><meta charset="utf-8"><title>${doc.invoiceNumber}</title><style>body{font-family:sans-serif;padding:32px;color:#0f172a}table{width:100%;border-collapse:collapse;margin-top:16px}td,th{border:1px solid #e2e8f0;padding:8px;text-align:left}</style></head><body><h1>BizWapp Tax ${doc.type === "credit_note" ? "Credit Note" : "Invoice"}</h1><p><strong>Number:</strong> ${doc.invoiceNumber}</p><p><strong>Customer:</strong> ${doc.legalName || "Workspace"} ${doc.gstin ? `(GSTIN: ${doc.gstin})` : ""}</p><p><strong>Place of Supply:</strong> ${doc.placeOfSupply || "IN"}</p><p><strong>Issued:</strong> ${formatDate(doc.issuedAt)}</p><table><tr><th>Plan</th><th>Cycle</th><th>Subtotal</th><th>CGST</th><th>SGST</th><th>IGST</th><th>Total</th></tr><tr><td>${doc.planCode} v${doc.planVersion}</td><td>${doc.billingCycle}</td><td>${formatInr(doc.subtotalMinor)}</td><td>${formatInr(doc.cgstMinor || 0)}</td><td>${formatInr(doc.sgstMinor || 0)}</td><td>${formatInr(doc.igstMinor || 0)}</td><td><strong>${formatInr(doc.totalMinor)}</strong></td></tr></table></body></html>`;
      const blob = new Blob([html], { type: "text/html" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${doc.invoiceNumber}.html`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast({
        title: "Download failed",
        description: err instanceof Error ? err.message : "Could not load invoice",
        variant: "destructive",
      });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-12 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading workspace billing &amp; subscription…
      </div>
    );
  }

  if (error || !subState) {
    return (
      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="text-base">Unable to load billing</CardTitle>
          <CardDescription>{error || "Subscription state unavailable."}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" size="sm" onClick={loadAll}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  const { subscription, plan, limits, usage } = subState;
  const trialDaysLeft = subscription.status === "trialing" ? daysRemaining(subscription.trialEndsAt) : null;
  const usageRows = [
    { label: "Team Members", used: usage.resources.teamMembers, max: limits.maxTeamMembers },
    { label: "Contacts", used: usage.resources.contacts, max: limits.maxContacts },
    { label: "Messaging Accounts", used: usage.resources.messagingAccounts, max: limits.maxMessagingAccounts },
    { label: "Active Workflows", used: usage.resources.activeWorkflows ?? 0, max: limits.maxActiveWorkflows },
    { label: "Monthly Outbound Messages", used: usage.metrics.messages_sent, max: limits.maxMonthlyMessages },
  ];

  return (
    <div className="space-y-6">
      {/* Current Plan & Trial Status */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <CardTitle className="text-base">
                Current Plan: {plan.name} (v{subscription.planVersion})
              </CardTitle>
              <Badge
                variant={subscription.status === "active" || subscription.status === "trialing" ? "default" : "destructive"}
                className={subscription.status === "active" ? "bg-[#00875A] text-white" : ""}
              >
                {subscription.status}
              </Badge>
              {subscription.promotion?.code && (
                <Badge variant="outline" className="border-[#00875A] text-[#00875A]">
                  {subscription.promotion.code} locked
                </Badge>
              )}
            </div>
            <CardDescription className="mt-1">
              {trialDaysLeft !== null
                ? `14-day Growth trial: ${trialDaysLeft} day${trialDaysLeft === 1 ? "" : "s"} remaining (ends ${formatDate(subscription.trialEndsAt)}). Auto-moves to Free if not upgraded.`
                : `Current billing period: ${formatDate(subscription.currentPeriodStart)} – ${formatDate(subscription.currentPeriodEnd)}`}
            </CardDescription>
          </div>
          {canManageBilling && (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={handleReconcile} disabled={reconciling}>
                {reconciling ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="mr-1.5 h-3.5 w-3.5" />}
                Sync status
              </Button>
              {subscription.status === "active" && subscription.planCode !== "free" && !subscription.cancelAtPeriodEnd && (
                <Button variant="outline" size="sm" onClick={handleCancelSubscription} disabled={cancelling}>
                  Cancel renewal
                </Button>
              )}
            </div>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {subscription.status === "past_due" && (
            <div className="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              Payment past due. Complete checkout or sync status to avoid suspension.
            </div>
          )}

          {/* Usage Meters */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {usageRows.map((row) => {
              const pct = row.max > 0 ? Math.min(100, Math.round((row.used / row.max) * 100)) : 0;
              return (
                <div key={row.label} className="rounded-lg border p-3">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span>{row.label}</span>
                    <span className="text-muted-foreground">
                      {row.used.toLocaleString("en-IN")} / {row.max.toLocaleString("en-IN")}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full rounded-full ${pct >= 90 ? "bg-amber-500" : "bg-[#00875A]"}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Plan Selection & Checkout */}
      {catalog && (
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base">Plans &amp; Checkout</CardTitle>
              <CardDescription>
                Server-calculated INR totals + 18% GST. Zero BizWapp message markup.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select value={cycle} onValueChange={(v) => setCycle(v as BillingCycle)}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="annual">Annual (2 mo free)</SelectItem>
                </SelectContent>
              </Select>
              <Select value={checkoutMode} onValueChange={(v) => setCheckoutMode(v as CheckoutMode)}>
                <SelectTrigger className="w-[170px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="subscription">Recurring (Auto-renew)</SelectItem>
                  <SelectItem value="prepaid">One-time Prepaid</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {catalog.plans
                .filter((p) => p.code !== "free")
                .map((p) => {
                  const minor =
                    cycle === "annual" ? p.pricing.annualAmountMinor : p.pricing.monthlyAmountMinor;
                  const isCurrent = subscription.planCode === p.code && subscription.status === "active";
                  return (
                    <div key={p.code} className="flex flex-col justify-between rounded-lg border p-4">
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="font-semibold">{p.name}</span>
                          {p.recommended && <Badge className="bg-[#00875A] text-white">Popular</Badge>}
                        </div>
                        <p className="mt-1 text-lg font-bold">
                          {p.isCustom ? "Custom" : formatInr(minor)}
                          {!p.isCustom && (
                            <span className="text-xs font-normal text-muted-foreground">
                              /{cycle === "annual" ? "yr" : "mo"}
                            </span>
                          )}
                        </p>
                      </div>
                      <div className="mt-4">
                        {p.isCustom ? (
                          <Button asChild variant="outline" size="sm" className="w-full">
                            <Link href="/#demo">Contact sales</Link>
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            className="w-full text-xs bg-[#00875A] text-white hover:bg-[#064E3B]"
                            disabled={!canManageBilling || isCurrent || checkoutState === "creating"}
                            onClick={() => handleStartCheckout(p.code)}
                          >
                            <CreditCard className="mr-1.5 h-3.5 w-3.5 shrink-0" />
                            {isCurrent ? "Active plan" : `Select ${p.name}`}
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>

            {pendingCheckout && (
              <div className="rounded-lg border border-[#00875A]/40 bg-[#D1FAE5]/20 p-4 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">
                    Checkout Order Summary ({pendingCheckout.planCode.toUpperCase()} • {pendingCheckout.checkoutMode})
                  </span>
                  <Badge variant="outline">{checkoutState}</Badge>
                </div>
                <div className="mt-2 grid gap-1 text-xs text-muted-foreground sm:grid-cols-3">
                  <span>Subtotal: {formatInr(pendingCheckout.subtotalMinor)}</span>
                  <span>GST (18%): {formatInr(pendingCheckout.taxMinor)}</span>
                  <span className="font-semibold text-foreground">
                    Total Payable: {formatInr(pendingCheckout.totalMinor)}
                  </span>
                </div>
                {checkoutError && <p className="mt-2 text-xs text-destructive">{checkoutError}</p>}
              </div>
            )}

            {/* Promotion Code */}
            {canManageBilling && (
              <form onSubmit={handleRedeemPromo} className="flex flex-wrap items-end gap-2 pt-2">
                <div className="space-y-1">
                  <Label htmlFor="promo-code" className="text-xs">
                    Promotion Code
                  </Label>
                  <Input
                    id="promo-code"
                    placeholder="e.g. FOUNDING100"
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                    className="h-8 w-48 text-xs"
                  />
                </div>
                <Button type="submit" size="sm" variant="outline" disabled={redeemingPromo || !promoCode.trim()}>
                  <Tag className="mr-1.5 h-3.5 w-3.5" />
                  Apply promotion
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      )}

      {/* Add-ons */}
      {catalog && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Workspace Add-ons</CardTitle>
            <CardDescription>
              Extend users, contacts, messaging accounts, or active workflows.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {catalog.addons.map((addon) => {
              const attached = subscription.addons?.find(
                (a) => a.addonCode === addon.code && a.status === "active",
              );
              return (
                <div key={addon.code} className="flex flex-col justify-between rounded-lg border p-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium">{addon.name}</span>
                      <Badge variant="secondary" className="text-[11px]">
                        {addon.fromPrice ? "From " : ""}
                        {formatInr(addon.unitAmountMinor)}
                        {addon.billingType === "recurring_monthly" ? "/mo" : ""}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{addon.description}</p>
                  </div>
                  <div className="mt-3">
                    {addon.billingType === "sales_inquiry" ? (
                      <Button asChild size="sm" variant="outline" className="w-full">
                        <Link href="/#demo">Enquire with sales</Link>
                      </Button>
                    ) : attached ? (
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full"
                        disabled={!canManageBilling || busyAddon === addon.code}
                        onClick={() => handleAddonAction(addon.code, "cancel")}
                      >
                        Active (×{attached.quantity}) — Remove
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full"
                        disabled={!canManageBilling || !addon.purchasable || busyAddon === addon.code}
                        onClick={() => handleAddonAction(addon.code, "attach")}
                      >
                        {addon.purchasable ? "Add to workspace" : "Available soon"}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* GST Billing Profile */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4 text-[#00875A]" />
            Billing Profile &amp; GST Details
          </CardTitle>
          <CardDescription>
            Used for GST place-of-supply calculation (CGST/SGST vs IGST) and tax invoices.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveProfile} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="legalName">Legal Entity Name</Label>
              <Input
                id="legalName"
                value={profile.legalName || ""}
                disabled={!canManageBilling}
                onChange={(e) => setProfile((p) => ({ ...p, legalName: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="billingEmail">Billing Email</Label>
              <Input
                id="billingEmail"
                type="email"
                value={profile.billingEmail || ""}
                disabled={!canManageBilling}
                onChange={(e) => setProfile((p) => ({ ...p, billingEmail: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="gstin">GSTIN (Optional, 15 characters)</Label>
              <Input
                id="gstin"
                placeholder="29ABCDE1234F1Z5"
                value={profile.gstin || ""}
                disabled={!canManageBilling}
                onChange={(e) => setProfile((p) => ({ ...p, gstin: e.target.value.toUpperCase() }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>State / Union Territory (Place of Supply)</Label>
              <Select
                value={profile.address?.state || "KA"}
                disabled={!canManageBilling}
                onValueChange={(val) =>
                  setProfile((p) => ({ ...p, address: { ...(p.address || {}), state: val } }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select state/UT" />
                </SelectTrigger>
                <SelectContent>
                  {INDIAN_STATES_AND_UTS.map((s) => (
                    <SelectItem key={s.code} value={s.code}>
                      {s.name} ({s.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="line1">Address Line 1</Label>
              <Input
                id="line1"
                value={profile.address?.line1 || ""}
                disabled={!canManageBilling}
                onChange={(e) =>
                  setProfile((p) => ({ ...p, address: { ...(p.address || {}), line1: e.target.value } }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="postalCode">Postal Code</Label>
              <Input
                id="postalCode"
                value={profile.address?.postalCode || ""}
                disabled={!canManageBilling}
                onChange={(e) =>
                  setProfile((p) => ({
                    ...p,
                    address: { ...(p.address || {}), postalCode: e.target.value },
                  }))
                }
              />
            </div>
            {canManageBilling && (
              <div className="sm:col-span-2">
                <Button type="submit" size="sm" disabled={savingProfile} className="bg-[#00875A] text-white hover:bg-[#064E3B]">
                  {savingProfile ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />}
                  Save billing profile
                </Button>
              </div>
            )}
          </form>
        </CardContent>
      </Card>

      {/* Invoices & Credit Notes */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Receipt className="h-4 w-4 text-[#00875A]" />
            Invoices &amp; Credit Notes
          </CardTitle>
        </CardHeader>
        <CardContent>
          {invoices.length === 0 ? (
            <p className="text-sm text-muted-foreground">No invoices issued yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b text-xs text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-4">Number</th>
                    <th className="py-2 pr-4">Type</th>
                    <th className="py-2 pr-4">Plan</th>
                    <th className="py-2 pr-4">Date</th>
                    <th className="py-2 pr-4">Total</th>
                    <th className="py-2 text-right">Document</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {invoices.map((inv) => (
                    <tr key={inv._id}>
                      <td className="py-2.5 pr-4 font-medium">{inv.invoiceNumber}</td>
                      <td className="py-2.5 pr-4 capitalize">{inv.type.replace("_", " ")}</td>
                      <td className="py-2.5 pr-4 capitalize">{inv.planCode}</td>
                      <td className="py-2.5 pr-4">{formatDate(inv.issuedAt)}</td>
                      <td className="py-2.5 pr-4">{formatInr(inv.totalMinor)}</td>
                      <td className="py-2.5 text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDownloadInvoice(inv._id)}
                        >
                          <Download className="mr-1 h-3.5 w-3.5" />
                          Download
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
