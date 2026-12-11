import Link from "next/link";
import { ArrowRight, Calendar, Check } from "lucide-react";
import { ProductPreviewMockup } from "./ProductPreviewMockup";

const HERO_CAPABILITIES = [
  "Multi-agent",
  "Automation",
  "Campaigns",
  "Analytics",
];

export function HeroSection() {
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-[#F8FAFC] via-[#F8FAFC] to-white pt-10 pb-16 sm:pt-14 sm:pb-20 lg:pt-16 lg:pb-24">
      {/* Subtle emerald glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 right-0 h-[480px] w-[480px] rounded-full bg-[#D1FAE5]/60 blur-3xl"
      />

      <div className="relative mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Column */}
          <div className="lg:col-span-5 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#10B981]/30 bg-[#D1FAE5]/60 px-3.5 py-1.5 text-xs font-semibold text-[#064E3B]">
              <span className="h-2 w-2 rounded-full bg-[#00875A]" />
              <span>WhatsApp Business Platform for Enterprises</span>
            </div>

            <h1 className="font-heading text-[clamp(2.25rem,4.2vw,3.5rem)] font-extrabold leading-[1.08] tracking-tight text-[#0F172A]">
              Turn conversations into{" "}
              <span className="text-[#00875A]">business growth.</span>
            </h1>

            <p className="text-base sm:text-lg leading-relaxed text-[#475569] max-w-xl">
              A unified platform to manage customer chats, run approved template campaigns,
              automate Google Sheet follow-ups, and track performance on WhatsApp — built for
              growing and enterprise teams.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <Link
                href="/signup"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00875A] px-6 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-[#064E3B] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00875A]"
              >
                <span>Get started</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#pricing"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-6 py-3.5 text-sm font-semibold text-[#0F172A] shadow-sm hover:bg-slate-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00875A]"
              >
                <Calendar className="h-4 w-4 text-[#00875A]" />
                <span>Book a demo</span>
              </a>
            </div>

            <ul className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs sm:text-sm font-medium text-[#475569]">
              {HERO_CAPABILITIES.map((item) => (
                <li key={item} className="flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-[#00875A]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Right Column */}
          <div className="lg:col-span-7">
            <ProductPreviewMockup mode="inbox" />
          </div>
        </div>
      </div>
    </section>
  );
}
