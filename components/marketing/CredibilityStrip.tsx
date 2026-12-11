import { Layers, MessageCircle, ShieldCheck, Users } from "lucide-react";

const CREDIBILITY_ITEMS = [
  {
    icon: MessageCircle,
    label: "Works with WhatsApp Cloud API",
  },
  {
    icon: Users,
    label: "Team collaboration",
  },
  {
    icon: ShieldCheck,
    label: "Tenant-isolated & HMAC verified",
  },
  {
    icon: Layers,
    label: "Built for batch scale",
  },
];

export function CredibilityStrip() {
  return (
    <section className="border-y border-[#E2E8F0] bg-white py-5">
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {CREDIBILITY_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="flex items-center justify-center gap-2.5 text-xs sm:text-sm font-medium text-[#475569]"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#D1FAE5]/70 text-[#00875A]">
                  <Icon className="h-4 w-4" />
                </span>
                <span>{item.label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
