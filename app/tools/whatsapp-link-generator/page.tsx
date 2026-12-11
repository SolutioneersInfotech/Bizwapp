import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { MarketingNavbar } from "@/components/marketing/MarketingNavbar";
import { WhatsAppLinkTool } from "@/components/marketing/WhatsAppLinkTool";
import { FaqAndFooter } from "@/components/marketing/FaqAndFooter";

export const metadata: Metadata = {
  title: "Free WhatsApp Link Generator (wa.me)",
  description:
    "Create instant WhatsApp click-to-chat wa.me links with custom pre-filled messages for your website, bio, or support campaigns.",
  alternates: { canonical: "/tools/whatsapp-link-generator" },
};

export default function WhatsAppLinkGeneratorPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      <MarketingNavbar />
      <main className="flex-1 py-12 sm:py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#00875A]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to BizWapp</span>
          </Link>

          <div className="space-y-2">
            <h1 className="font-heading text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0F172A]">
              WhatsApp Link Generator
            </h1>
            <p className="text-base text-[#475569]">
              Build a shareable click-to-chat URL for customer support, lead capture, or social bios
              in seconds.
            </p>
          </div>

          <WhatsAppLinkTool />
        </div>
      </main>
      <FaqAndFooter />
    </div>
  );
}
