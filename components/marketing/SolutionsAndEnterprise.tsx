import {
  Briefcase,
  Building2,
  CheckCircle2,
  GraduationCap,
  HeartPulse,
  Plane,
  ShoppingCart,
} from "lucide-react";
import { SOLUTIONS_MENU_ITEMS } from "@/lib/marketing-data";
import { ProductPreviewMockup } from "./ProductPreviewMockup";

const INDUSTRY_ICONS: Record<string, typeof ShoppingCart> = {
  ecommerce: ShoppingCart,
  "real-estate": Building2,
  education: GraduationCap,
  healthcare: HeartPulse,
  travel: Plane,
  agencies: Briefcase,
};

export function SolutionsAndEnterprise() {
  return (
    <>
      {/* Industry Solutions */}
      <section id="solutions" className="bg-[#F8FAFC] py-16 sm:py-20 border-t border-[#E2E8F0]">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-[#10B981]/20 bg-[#D1FAE5]/45 p-6 sm:p-10">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-4 space-y-2">
                <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[#0F172A]">
                  Built for your industry
                </h2>
                <p className="text-sm sm:text-base text-[#475569]">
                  Flexible, reliable WhatsApp workflows tailored for customer-facing teams across
                  six core industries.
                </p>
              </div>

              <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                {SOLUTIONS_MENU_ITEMS.map((item) => {
                  const Icon = INDUSTRY_ICONS[item.id] ?? Briefcase;
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm"
                    >
                      <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#D1FAE5] text-[#00875A]">
                        <Icon className="h-4 w-4" />
                      </div>
                      <h3 className="mt-3 font-heading text-sm font-bold text-[#0F172A]">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                        {item.summary}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Enterprise & Team Collaboration */}
      <section id="enterprise" className="bg-white py-16 sm:py-20 lg:py-24">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-7">
              <ProductPreviewMockup mode="inbox" compact />
            </div>

            <div className="lg:col-span-5 space-y-5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#00875A]">
                Enterprise Workspace
              </p>
              <h2 className="font-heading text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A]">
                Deliver faster, more personal support.
              </h2>
              <p className="text-base leading-relaxed text-[#475569]">
                Collaborate across your customer operations team with real-time Socket.IO updates,
                tenant-isolated contacts, and verified Meta Cloud API webhook handling.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {[
                  "Real-time team inbox",
                  "Approved template dispatch",
                  "HMAC-verified webhooks",
                  "Dedicated onboarding support",
                ].map((point) => (
                  <div key={point} className="flex items-center gap-2 text-sm font-medium text-[#0F172A]">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#00875A]" />
                    <span>{point}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
