"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Info } from "lucide-react";

export function PricingAndDemo() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [teamSize, setTeamSize] = useState("1-10");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!name.trim() || !email.trim()) {
      setError("Please enter your name and work email.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter a valid work email address.");
      return;
    }

    setSubmitted(true);
  };

  return (
    <section id="pricing" className="bg-white py-16 sm:py-20 lg:py-24 border-t border-[#E2E8F0]">
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          {/* Left: Transparent Pricing & Meta Charges Explanation */}
          <div className="lg:col-span-6 space-y-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#00875A]">
                Workspace Access &amp; Enterprise Sales
              </p>
              <h2 className="mt-2 font-heading text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A]">
                Transparent WhatsApp onboarding
              </h2>
              <p className="mt-3 text-base leading-relaxed text-[#475569]">
                Start with your BizWapp workspace and connect your own Meta WhatsApp Business
                account. Official Meta conversation fees are billed directly by Meta with zero
                hidden markups.
              </p>
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 space-y-4">
              <div className="flex items-start gap-3">
                <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#00875A]" />
                <div className="space-y-1">
                  <h3 className="font-heading text-base font-bold text-[#0F172A]">
                    How WhatsApp Cloud API charges work
                  </h3>
                  <p className="text-sm text-[#475569]">
                    Meta bills WhatsApp Business API conversations by category (Marketing, Utility,
                    Authentication, and Service) based on your recipient&apos;s country code.
                  </p>
                </div>
              </div>

              <ul className="space-y-2.5 pt-2 text-sm text-[#0F172A]">
                {[
                  "Shared Team Inbox & real-time Socket.IO messaging",
                  "Excel/CSV contact import & tag segmentation",
                  "Meta & Twilio approved template dispatch",
                  "Google Sheets scheduled workflow automation",
                ].map((feature) => (
                  <li key={feature} className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#00875A]" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-2">
                <Link
                  href="/signup"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#00875A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#064E3B] transition-colors"
                >
                  <span>Create your workspace</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>

          {/* Right: Functional Demo / Early Access Inquiry Form */}
          <div className="lg:col-span-6 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 sm:p-8 shadow-sm">
            <h3 className="font-heading text-2xl font-bold text-[#0F172A]">
              Book an enterprise demo
            </h3>
            <p className="mt-1.5 text-sm text-[#475569]">
              Tell us about your team and messaging volume. We&apos;ll schedule a live walkthrough
              and help configure your WhatsApp Cloud API onboarding.
            </p>

            {submitted ? (
              <div
                role="status"
                className="mt-6 rounded-xl border border-[#10B981]/30 bg-[#D1FAE5]/60 p-6 space-y-2"
              >
                <p className="font-heading text-lg font-bold text-[#064E3B]">
                  Demo request prepared
                </p>
                <p className="text-sm text-[#064E3B]">
                  Thank you, <span className="font-semibold">{name}</span>. Your workspace inquiry
                  for <span className="font-semibold">{company || "your team"}</span> ({teamSize}{" "}
                  members) is ready. You can also create your account right away to explore the
                  dashboard.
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
              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block space-y-1.5 text-sm font-medium text-[#0F172A]">
                    <span>Full Name</span>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Priya Sharma"
                      className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#00875A]"
                    />
                  </label>
                  <label className="block space-y-1.5 text-sm font-medium text-[#0F172A]">
                    <span>Work Email</span>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="priya@company.com"
                      className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#00875A]"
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
                      className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#00875A]"
                    />
                  </label>
                  <label className="block space-y-1.5 text-sm font-medium text-[#0F172A]">
                    <span>Team Size</span>
                    <select
                      value={teamSize}
                      onChange={(e) => setTeamSize(e.target.value)}
                      className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#00875A]"
                    >
                      <option value="1-10">1–10 agents</option>
                      <option value="11-50">11–50 agents</option>
                      <option value="51-200">51–200 agents</option>
                      <option value="200+">200+ agents</option>
                    </select>
                  </label>
                </div>

                {error && (
                  <p role="alert" className="text-sm font-medium text-rose-600">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#00875A] px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#064E3B] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00875A]"
                >
                  Request Demo &amp; Onboarding Call
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
