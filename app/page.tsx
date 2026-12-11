import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Wrench } from "lucide-react";
import { MarketingNavbar } from "@/components/marketing/MarketingNavbar";
import { HeroSection } from "@/components/marketing/HeroSection";
import { CredibilityStrip } from "@/components/marketing/CredibilityStrip";
import { CapabilityBento } from "@/components/marketing/CapabilityBento";
import { InteractiveWalkthrough } from "@/components/marketing/InteractiveWalkthrough";
import { SolutionsAndEnterprise } from "@/components/marketing/SolutionsAndEnterprise";
import { OnboardingSteps } from "@/components/marketing/OnboardingSteps";
import { PricingAndDemo } from "@/components/marketing/PricingAndDemo";
import { FaqAndFooter } from "@/components/marketing/FaqAndFooter";

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.bizwapp.com").replace(/\/+$/, "");

export const metadata: Metadata = {
  title: "BizWapp — Turn Conversations Into Business Growth",
  description:
    "Enterprise WhatsApp Business messaging platform for shared team inbox, approved template campaigns, Google Sheet automation, CRM, and delivery analytics.",
  alternates: { canonical: `${siteUrl}/` },
};

const SOFTWARE_LD = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "BizWapp",
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  url: siteUrl,
  description:
    "Unified WhatsApp Business messaging platform for shared team inbox, campaigns, templates, automation, and analytics.",
  publisher: {
    "@type": "Organization",
    name: "Solutioneers Infotech Private Limited",
  },
};

const ORG_LD = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "BizWapp by Solutioneers Infotech Private Limited",
  url: siteUrl,
  logo: `${siteUrl}/BIZWAPP.png`,
};

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(SOFTWARE_LD) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(ORG_LD) }}
      />

      <MarketingNavbar />

      <main className="flex-1">
        <HeroSection />
        <CredibilityStrip />
        <CapabilityBento />
        <InteractiveWalkthrough />
        <SolutionsAndEnterprise />
        <OnboardingSteps />
        <PricingAndDemo />

        {/* Free Tools Strip */}
        <section id="tools" className="bg-white py-12 border-t border-[#E2E8F0]">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6">
              <div className="flex items-start sm:items-center gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#D1FAE5] text-[#00875A]">
                  <Wrench className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-heading text-lg font-bold text-[#0F172A]">
                    Free WhatsApp Link Generator
                  </h2>
                  <p className="text-sm text-[#475569]">
                    Create instant <code className="text-xs font-mono">wa.me</code> click-to-chat
                    links with pre-filled messages — no login required.
                  </p>
                </div>
              </div>
              <Link
                href="/tools/whatsapp-link-generator"
                className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-semibold text-[#0F172A] hover:border-[#00875A] hover:text-[#00875A] transition-colors"
              >
                <span>Open Link Generator</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>

        <FaqAndFooter />
      </main>
    </div>
  );
}
