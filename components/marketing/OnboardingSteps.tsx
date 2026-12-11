import { ArrowRight, Link2, Rocket, Settings2 } from "lucide-react";
import { ONBOARDING_STEPS } from "@/lib/marketing-data";

const STEP_ICONS = [Link2, Settings2, Rocket];

export function OnboardingSteps() {
  return (
    <section id="onboarding" className="bg-[#F8FAFC] py-16 sm:py-20 border-t border-[#E2E8F0]">
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="font-heading text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A]">
            Get started in 3 simple steps
          </h2>
          <p className="mt-3 text-base text-[#475569]">
            Go from account creation to your first live WhatsApp customer conversation in minutes.
          </p>
        </div>

        {/* Desktop horizontal connected layout / Mobile vertical timeline */}
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {ONBOARDING_STEPS.map((item, idx) => {
            const Icon = STEP_ICONS[idx] ?? Link2;
            const isLast = idx === ONBOARDING_STEPS.length - 1;
            return (
              <div key={item.step} className="relative flex flex-col items-center text-center md:px-4">
                <div className="relative flex items-center justify-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#10B981]/30 bg-[#D1FAE5] text-[#00875A] shadow-sm">
                    <Icon className="h-6 w-6" />
                  </div>
                  {!isLast && (
                    <ArrowRight
                      aria-hidden="true"
                      className="hidden md:block absolute -right-16 h-5 w-5 text-[#10B981]"
                    />
                  )}
                </div>

                <h3 className="mt-5 font-heading text-lg font-bold text-[#0F172A]">
                  {item.step}. {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#475569] max-w-xs">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
