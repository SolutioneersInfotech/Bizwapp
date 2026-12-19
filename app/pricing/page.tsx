"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Check,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { MarketingNavbar } from "@/components/marketing/MarketingNavbar";
import { FaqAndFooter } from "@/components/marketing/FaqAndFooter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  type BillingCycle,
  type PublicCatalog,
  type PublicPlan,
  fetchPublicPricingCatalog,
} from "@/lib/subscription-api";

function formatInrFromMinor(minor: number): string {
  const rupees = Math.round(minor / 100);
  return `₹${rupees.toLocaleString("en-IN")}`;
}

function formatLimitValue(val: number): string {
  if (val >= 100000) return `${(val / 100000).toFixed(val % 100000 === 0 ? 0 : 1)}L`;
  return val.toLocaleString("en-IN");
}

const PRICING_FAQS = [
  {
    q: "Are WhatsApp conversation or template fees included in BizWapp plans?",
    a: "No. BizWapp charges zero message markup and does not force a prepaid messaging wallet. You connect your Meta Cloud API or Twilio account directly and pay Meta/Twilio standard conversation charges.",
  },
  {
    q: "What is the difference between platform outbound message quotas and Meta/Twilio credits?",
    a: "Platform quotas govern how many outbound messages BizWapp processes and tracks through campaigns, inbox, and workflows each month. Meta or Twilio bills you separately for carrier/WhatsApp delivery.",
  },
  {
    q: "What happens after the 14-day Growth trial ends?",
    a: "No card or mandate is required to start your 14-day Growth trial. If you do not upgrade, your workspace automatically moves to the Free plan—preserving all contacts, conversations, and exports.",
  },
  {
    q: "How is GST applied?",
    a: "All listed prices exclude applicable GST (18% standard). Intra-state customers receive CGST + SGST; inter-state customers receive IGST with valid GSTIN tax invoices.",
  },
];

export default function PricingPage() {
  const [catalog, setCatalog] = useState<PublicCatalog | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cycle, setCycle] = useState<BillingCycle>("monthly");

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchPublicPricingCatalog();
      setCatalog(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load pricing catalog right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const plans = catalog?.plans || [];
  const addons = catalog?.addons || [];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <MarketingNavbar />

      <main className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        {/* Hero Header */}
        <section className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#10B981]/30 bg-[#D1FAE5]/70 px-3.5 py-1 text-xs font-semibold text-[#064E3B]">
            <Sparkles className="h-3.5 w-3.5 text-[#00875A]" />
            14-day Growth trial • No credit card required
          </div>
          <h1 className="mt-4 font-heading text-3xl font-bold tracking-tight text-[#0F172A] sm:text-5xl">
            Predictable WhatsApp CRM pricing with zero message markup
          </h1>
          <p className="mt-4 text-base text-[#475569] sm:text-lg">
            Connect Meta Cloud API or Twilio directly. Pay only for your BizWapp workspace tier—never
            per-message markups or locked messaging wallets.
          </p>

          {/* Monthly / Annual Toggle */}
          <div className="mt-8 inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-white p-1 shadow-sm">
            <button
              type="button"
              onClick={() => setCycle("monthly")}
              className={`rounded-full px-5 py-2 text-sm font-medium transition ${
                cycle === "monthly"
                  ? "bg-[#00875A] text-white"
                  : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              Monthly billing
            </button>
            <button
              type="button"
              onClick={() => setCycle("annual")}
              className={`flex items-center gap-2 rounded-full px-5 py-2 text-sm font-medium transition ${
                cycle === "annual"
                  ? "bg-[#00875A] text-white"
                  : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              Annual billing
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  cycle === "annual"
                    ? "bg-white/20 text-white"
                    : "bg-[#D1FAE5] text-[#064E3B]"
                }`}
              >
                2 months free
              </span>
            </button>
          </div>
        </section>

        {/* Catalog State */}
        {loading ? (
          <div className="mt-16 flex flex-col items-center justify-center gap-3 py-16 text-[#475569]">
            <Loader2 className="h-7 w-7 animate-spin text-[#00875A]" />
            <p className="text-sm">Loading live subscription catalog…</p>
          </div>
        ) : error ? (
          <Card className="mx-auto mt-12 max-w-lg border-red-200 bg-white">
            <CardHeader>
              <CardTitle className="text-base text-red-700">Pricing catalog unavailable</CardTitle>
              <CardDescription>{error}</CardDescription>
            </CardHeader>
            <CardContent>
              <Button onClick={loadCatalog} variant="outline" size="sm" className="gap-2">
                <RefreshCw className="h-4 w-4" />
                Retry
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Plan Cards */}
            <section className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-5">
              {plans.map((plan: PublicPlan) => {
                const minor =
                  cycle === "annual"
                    ? plan.pricing.annualAmountMinor
                    : plan.pricing.monthlyAmountMinor;
                const standardMinor =
                  cycle === "annual"
                    ? plan.pricing.standardAnnualAmountMinor || 0
                    : plan.pricing.standardMonthlyAmountMinor || 0;
                const hasStrike =
                  Boolean(catalog?.activePromotions?.length) &&
                  standardMinor > minor &&
                  minor > 0;
                const isFree = plan.code === "free";
                const isEnterprise = plan.isCustom || plan.code === "enterprise";

                return (
                  <Card
                    key={`${plan.code}-${plan.version}`}
                    className={`relative flex flex-col justify-between bg-white ${
                      plan.recommended
                        ? "border-2 border-[#00875A] shadow-lg"
                        : "border border-[#E2E8F0]"
                    }`}
                  >
                    {plan.recommended && (
                      <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                        <Badge className="bg-[#00875A] px-3 py-0.5 text-xs font-semibold text-white">
                          Recommended
                        </Badge>
                      </div>
                    )}
                    <CardHeader className="pb-4">
                      <CardTitle className="text-lg font-semibold text-[#0F172A]">
                        {plan.name}
                      </CardTitle>
                      <CardDescription className="min-h-[40px] text-xs text-[#475569]">
                        {plan.description}
                      </CardDescription>
                      <div className="pt-3">
                        {isEnterprise ? (
                          <div className="text-2xl font-bold text-[#0F172A]">Custom</div>
                        ) : (
                          <div className="flex items-baseline gap-2">
                            <span className="text-2xl font-bold text-[#0F172A]">
                              {isFree ? "₹0" : formatInrFromMinor(minor)}
                            </span>
                            {!isFree && (
                              <span className="text-xs text-[#64748B]">
                                /{cycle === "annual" ? "year" : "mo"}
                              </span>
                            )}
                          </div>
                        )}
                        {hasStrike && (
                          <p className="mt-0.5 text-xs text-[#64748B]">
                            Standard{" "}
                            <span className="line-through">
                              {formatInrFromMinor(standardMinor)}
                            </span>
                          </p>
                        )}
                        {!isFree && !isEnterprise && (
                          <p className="mt-1 text-[11px] text-[#64748B]">+ 18% GST applicable</p>
                        )}
                      </div>
                    </CardHeader>

                    <CardContent className="flex flex-1 flex-col justify-between gap-5 pt-0">
                      <ul className="space-y-2 text-xs text-[#334155]">
                        <li className="flex items-center gap-2">
                          <Check className="h-3.5 w-3.5 shrink-0 text-[#00875A]" />
                          {isEnterprise
                            ? "Configurable users"
                            : `${formatLimitValue(plan.limits.maxTeamMembers)} user${
                                plan.limits.maxTeamMembers === 1 ? "" : "s"
                              }`}
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="h-3.5 w-3.5 shrink-0 text-[#00875A]" />
                          {isEnterprise
                            ? "Configurable contacts"
                            : `${formatLimitValue(plan.limits.maxContacts)} contacts`}
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="h-3.5 w-3.5 shrink-0 text-[#00875A]" />
                          {isEnterprise
                            ? "Configurable messaging accounts"
                            : `${plan.limits.maxMessagingAccounts} messaging account${
                                plan.limits.maxMessagingAccounts === 1 ? "" : "s"
                              }`}
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="h-3.5 w-3.5 shrink-0 text-[#00875A]" />
                          {isEnterprise
                            ? "Configurable monthly quota"
                            : `${formatLimitValue(plan.limits.maxMonthlyMessages)} msgs/mo`}
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="h-3.5 w-3.5 shrink-0 text-[#00875A]" />
                          {isEnterprise
                            ? "Configurable workflows"
                            : `${plan.limits.maxActiveWorkflows} active workflows`}
                        </li>
                      </ul>

                      {isEnterprise ? (
                        <Button asChild variant="outline" className="w-full border-[#00875A] text-[#00875A] hover:bg-[#D1FAE5]/40">
                          <Link href="/#demo">
                            Contact sales
                            <Building2 className="ml-2 h-4 w-4" />
                          </Link>
                        </Button>
                      ) : (
                        <Button
                          asChild
                          size="sm"
                          className={`w-full text-xs ${
                            plan.recommended
                              ? "bg-[#00875A] text-white hover:bg-[#064E3B]"
                              : "bg-[#0F172A] text-white hover:bg-[#1E293B]"
                          }`}
                        >
                          <Link href={`/signup?plan=${plan.code}&cycle=${cycle}`}>
                            {isFree ? "Start free" : "Start 14-day trial"}
                            <ArrowRight className="ml-1 h-3.5 w-3.5 shrink-0" />
                          </Link>
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </section>

            {/* Messaging Transparency Banner */}
            <section className="mt-10 rounded-xl border border-[#10B981]/30 bg-[#D1FAE5]/40 p-6">
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-[#00875A]" />
                  <div>
                    <h2 className="text-base font-semibold text-[#064E3B]">
                      Transparent Direct Provider Billing — Zero Markup
                    </h2>
                    <p className="mt-1 text-sm text-[#064E3B]/90">
                      BizWapp never marks up Meta Cloud API or Twilio WhatsApp conversation fees, and
                      never locks your funds in a compulsory messaging wallet. Platform quotas track
                      CRM throughput; Meta/Twilio bills message delivery directly.
                    </p>
                  </div>
                </div>
                <Badge variant="outline" className="w-fit border-[#00875A] bg-white text-[#00875A]">
                  18% GST • Direct Meta/Twilio
                </Badge>
              </div>
            </section>

            {/* Feature Comparison Matrix */}
            <section className="mt-14">
              <h2 className="text-center font-heading text-2xl font-bold text-[#0F172A]">
                Plan Feature Comparison
              </h2>
              <div className="mt-6 overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white shadow-sm">
                <table className="w-full min-w-[680px] text-left text-sm">
                  <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold uppercase text-[#475569]">
                    <tr>
                      <th className="px-4 py-3">Capability</th>
                      {plans.map((p) => (
                        <th key={p.code} className="px-4 py-3 text-center">
                          {p.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] text-[#334155]">
                    {[
                      { label: "Team Inbox, Contacts & Templates", key: null },
                      { label: "Bulk Campaigns", key: "campaigns" as const },
                      { label: "Workflow Automation & Google Sheets", key: "automation" as const },
                      { label: "Advanced Automation & Team Routing", key: "teamRouting" as const },
                      { label: "API Access & Reports", key: "apiKeys" as const },
                      { label: "Advanced RBAC, SLA, Audit Logs & Custom Fields", key: "advancedRbac" as const },
                    ].map((row) => (
                      <tr key={row.label}>
                        <td className="px-4 py-3 font-medium">{row.label}</td>
                        {plans.map((p) => {
                          const enabled = row.key ? Boolean(p.features[row.key]) : true;
                          return (
                            <td key={`${row.label}-${p.code}`} className="px-4 py-3 text-center">
                              {enabled ? (
                                <Check className="mx-auto h-4 w-4 text-[#00875A]" />
                              ) : (
                                <X className="mx-auto h-4 w-4 text-[#CBD5E1]" />
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Add-ons Catalog */}
            <section className="mt-14">
              <div className="text-center">
                <h2 className="font-heading text-2xl font-bold text-[#0F172A]">
                  Optional Add-ons &amp; Onboarding Services
                </h2>
                <p className="mt-2 text-sm text-[#475569]">
                  Scale seats, contacts, senders, or workflows without upgrading your entire tier.
                </p>
              </div>
              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {addons.map((addon) => (
                  <Card key={addon.code} className="border-[#E2E8F0] bg-white">
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between gap-2">
                        <CardTitle className="text-base">{addon.name}</CardTitle>
                        <Badge variant="secondary" className="text-xs">
                          {addon.billingType === "recurring_monthly"
                            ? `${formatInrFromMinor(addon.unitAmountMinor)}/mo`
                            : addon.fromPrice
                              ? `From ${formatInrFromMinor(addon.unitAmountMinor)}`
                              : `${formatInrFromMinor(addon.unitAmountMinor)} one-time`}
                        </Badge>
                      </div>
                      <CardDescription className="text-xs">{addon.description}</CardDescription>
                    </CardHeader>
                    <CardContent className="pt-2">
                      {addon.billingType === "sales_inquiry" ? (
                        <Button asChild size="sm" variant="outline" className="w-full">
                          <Link href="/#demo">Request sales quote</Link>
                        </Button>
                      ) : (
                        <p className="text-xs text-[#64748B]">
                          {addon.purchasable
                            ? "Available in Settings → Billing & Subscription"
                            : "Available soon via Settings → Billing & Subscription"}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>

            {/* Pricing FAQs */}
            <section className="mx-auto mt-16 max-w-4xl">
              <h2 className="text-center font-heading text-2xl font-bold text-[#0F172A]">
                Billing &amp; Pricing FAQs
              </h2>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                {PRICING_FAQS.map((item) => (
                  <Card key={item.q} className="border-[#E2E8F0] bg-white">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-semibold">{item.q}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-xs leading-relaxed text-[#475569]">{item.a}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>
          </>
        )}
      </main>

      <FaqAndFooter />
    </div>
  );
}
