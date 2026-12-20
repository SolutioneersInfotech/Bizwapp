"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, ChevronDown, Info, Loader2, Mail, ShieldCheck } from "lucide-react";
import { apiFetch } from "@/lib/api";

export function PricingAndDemo() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [teamSize, setTeamSize] = useState("1-10");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError("");

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName || !trimmedEmail) {
      setError("Please enter your name and work email.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Please enter a valid work email address.");
      return;
    }

    setIsSubmitting(true);
    try {
      await apiFetch("/api/auth/demo-request", {
        method: "POST",
        body: JSON.stringify({
          name: trimmedName,
          email: trimmedEmail,
          company: company.trim(),
          teamSize,
        }),
      });
      setSubmitted(true);
    } catch (err: any) {
      setError(
        err?.message ||
          "Unable to reach the demo service right now. Please contact support@solutioneers.in directly.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const mailtoFallback = `mailto:support@solutioneers.in?subject=${encodeURIComponent(
    `BizWapp Enterprise Demo Request — ${company.trim() || name.trim() || "New Inquiry"}`,
  )}&body=${encodeURIComponent(
    `Name: ${name}\nWork Email: ${email}\nCompany: ${company}\nTeam Size: ${teamSize}`,
  )}`;

  return (
    <section id="pricing" className="bg-white py-16 sm:py-20 lg:py-24 border-t border-[#E2E8F0]">
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-wider text-[#00875A]">
            Workspace Access &amp; Meta Pricing
          </p>
          <h2 className="mt-2 font-heading text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A]">
            Transparent WhatsApp onboarding
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#475569]">
            Connect your Meta WhatsApp Business account to BizWapp with direct Meta Cloud API
            per-message billing—no hidden markups or surprise fees.
          </p>
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-12 lg:items-stretch">
          {/* Left: Meta Per-Message Pricing & Workspace Capabilities */}
          <div className="lg:col-span-6 flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 sm:p-8">
            <div className="space-y-6">
              <div className="flex items-start gap-3.5 rounded-xl border border-[#E2E8F0] bg-white p-4 sm:p-5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#D1FAE5] text-[#00875A]">
                  <Info className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-heading text-base font-bold text-[#0F172A]">
                    How Meta per-message charges work
                  </h3>
                  <p className="text-sm leading-relaxed text-[#475569]">
                    Under Meta&apos;s per-message pricing model (effective July 1, 2025), Meta bills
                    per delivered Marketing, Utility, or Authentication template message based on
                    recipient market. User-initiated inbound chats and non-template service replies
                    within a 24-hour customer service window remain free.
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                  Included in your BizWapp workspace
                </p>
                <ul className="space-y-3 text-sm text-[#0F172A]">
                  {[
                    "Shared team inbox with real-time conversation updates",
                    "Excel/CSV contact import & tag segmentation",
                    "Approved WhatsApp template broadcasts & campaigns",
                    "Google Sheets scheduled workflow automation",
                  ].map((feature) => (
                    <li key={feature} className="flex items-center gap-2.5">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#00875A]" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-4">
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 rounded-xl bg-[#00875A] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#064E3B] transition-colors"
              >
                <span>Create your workspace</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <span className="text-xs text-[#475569]">Self-serve setup in minutes</span>
            </div>
          </div>

          {/* Right: Durable Demo / Early Access Inquiry Form */}
          <div className="lg:col-span-6 flex flex-col rounded-2xl border border-[#E2E8F0] bg-white p-6 sm:p-8 shadow-sm">
            <div className="flex-1 flex flex-col">
              <h3 className="font-heading text-2xl font-bold text-[#0F172A]">
                Book an enterprise demo
              </h3>
              <p className="mt-2 text-base leading-relaxed text-[#475569]">
                Share your team details and messaging volume. Our onboarding team will schedule a
                walkthrough and help configure your WhatsApp Cloud API workspace.
              </p>

              {submitted ? (
                <div
                  role="status"
                  className="mt-6 rounded-xl border border-[#10B981]/30 bg-[#D1FAE5]/60 p-6 space-y-2"
                >
                  <p className="font-heading text-lg font-bold text-[#064E3B]">
                    Demo request received
                  </p>
                  <p className="text-sm text-[#064E3B]">
                    Thank you, <span className="font-semibold">{name}</span>. Your inquiry for{" "}
                    <span className="font-semibold">{company || "your team"}</span> ({teamSize}{" "}
                    seats) has been saved. Our team will reach out to{" "}
                    <span className="font-semibold">{email}</span> shortly.
                  </p>
                  <div className="pt-3 flex flex-wrap gap-3">
                    <Link
                      href="/signup"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#00875A] px-4 py-2 text-xs font-semibold text-white"
                    >
                      <span>Start Workspace Setup</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setSubmitted(false);
                        setName("");
                        setEmail("");
                        setCompany("");
                      }}
                      className="rounded-lg border border-[#064E3B]/20 bg-white px-4 py-2 text-xs font-semibold text-[#064E3B]"
                    >
                      Submit another inquiry
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-6 flex-1 flex flex-col justify-between gap-5">
                  <div className="space-y-5">
                    <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block space-y-1.5 text-sm font-medium text-[#0F172A]">
                      <span>Full Name</span>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Priya Sharma"
                        className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00875A]"
                      />
                    </label>
                    <label className="block space-y-1.5 text-sm font-medium text-[#0F172A]">
                      <span>Work Email</span>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="priya@company.com"
                        className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00875A]"
                      />
                    </label>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block space-y-1.5 text-sm font-medium text-[#0F172A]">
                      <span>Company Name</span>
                      <input
                        type="text"
                        value={company}
                        onChange={(e) => setCompany(e.target.value)}
                        placeholder="Acme Retail Pvt. Ltd."
                        className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00875A]"
                      />
                    </label>
                    <label className="block space-y-1.5 text-sm font-medium text-[#0F172A]">
                      <span>Team Size</span>
                      <div className="relative">
                        <select
                          value={teamSize}
                          onChange={(e) => setTeamSize(e.target.value)}
                          className="w-full appearance-none rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 pr-9 text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00875A]"
                        >
                          <option value="1-10">1–10 seats</option>
                          <option value="11-50">11–50 seats</option>
                          <option value="51-200">51–200 seats</option>
                          <option value="200+">200+ seats</option>
                        </select>
                        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]" />
                      </div>
                    </label>
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 space-y-2"
                    >
                      <p className="font-medium">{error}</p>
                      <a
                        href={mailtoFallback}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#064E3B] underline"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        <span>Send inquiry via email to support@solutioneers.in</span>
                      </a>
                    </div>
                  )}
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#00875A] px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#064E3B] disabled:opacity-60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00875A]"
                  >
                    {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>
                      {isSubmitting ? "Submitting request..." : "Request Demo & Onboarding Call"}
                    </span>
                  </button>
                </form>
              )}
            </div>

            <div className="mt-6 pt-5 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-x-5 gap-y-2 text-xs text-[#475569]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#00875A]" />
                <span>Guided Meta Cloud API onboarding</span>
              </span>
              <span>Response within 1 business day</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
