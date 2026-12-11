"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { WALKTHROUGH_TABS } from "@/lib/marketing-data";
import { ProductPreviewMockup } from "./ProductPreviewMockup";

export function InteractiveWalkthrough() {
  const [activeId, setActiveId] = useState<(typeof WALKTHROUGH_TABS)[number]["id"]>("inbox");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const activeTab = WALKTHROUGH_TABS.find((t) => t.id === activeId) ?? WALKTHROUGH_TABS[0];

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    const count = WALKTHROUGH_TABS.length;
    let nextIdx: number | null = null;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % count;
    else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + count) % count;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = count - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      const target = WALKTHROUGH_TABS[nextIdx];
      if (target) {
        setActiveId(target.id);
        tabRefs.current[nextIdx]?.focus();
      }
    }
  };

  return (
    <section id="walkthrough" className="bg-white py-16 sm:py-20 lg:py-24 border-t border-[#E2E8F0]">
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
          <div className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-wider text-[#00875A]">
              Interactive Product Walkthrough
            </p>
            <h2 className="mt-2 font-heading text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A]">
              See how BizWapp fits your workflow
            </h2>
          </div>

          {/* Accessible Tablist with Arrow/Home/End keyboard navigation */}
          <div
            role="tablist"
            aria-label="BizWapp Product Modules"
            className="flex flex-wrap gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1.5"
          >
            {WALKTHROUGH_TABS.map((tab, idx) => {
              const selected = tab.id === activeTab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  id={`walkthrough-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`walkthrough-panel-${tab.id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActiveId(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00875A] ${
                    selected
                      ? "bg-[#00875A] text-white shadow-sm"
                      : "text-[#475569] hover:bg-white hover:text-[#0F172A]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div
          id={`walkthrough-panel-${activeTab.id}`}
          role="tabpanel"
          aria-labelledby={`walkthrough-tab-${activeTab.id}`}
          className="mt-10 grid items-center gap-8 lg:grid-cols-12 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 sm:p-8"
        >
          <div className="lg:col-span-7">
            <ProductPreviewMockup mode={activeTab.id} compact />
          </div>

          <div className="lg:col-span-5 space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#D1FAE5] px-3 py-1 text-xs font-semibold text-[#064E3B]">
              <span>Demo {activeTab.metricLabel}:</span>
              <span className="font-bold">{activeTab.metricValue}</span>
            </div>

            <h3 className="font-heading text-2xl sm:text-3xl font-bold text-[#0F172A]">
              {activeTab.headline}
            </h3>
            <p className="text-sm sm:text-base leading-relaxed text-[#475569]">
              {activeTab.description}
            </p>

            <ul className="space-y-2.5 pt-1">
              {activeTab.benefits.map((benefit) => (
                <li key={benefit} className="flex items-start gap-2.5 text-sm text-[#0F172A]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#00875A]" />
                  <span>{benefit}</span>
                </li>
              ))}
            </ul>

            <div className="pt-2">
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#00875A] hover:text-[#064E3B]"
              >
                <span>Try {activeTab.label} in your workspace</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
