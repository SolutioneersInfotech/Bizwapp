"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Calendar, ChevronDown } from "lucide-react";
import { FAQ_ITEMS, FOOTER_COLUMNS } from "@/lib/marketing-data";

export function FaqAndFooter() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <>
      {/* FAQ Accordion */}
      <section id="faq" className="bg-[#F8FAFC] py-16 sm:py-20 border-t border-[#E2E8F0]">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="font-heading text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A]">
              Frequently asked questions
            </h2>
            <p className="mt-3 text-base text-[#475569]">
              Everything you need to know about onboarding, WhatsApp Cloud API, and team workflows.
            </p>
          </div>

          <div className="mt-10 space-y-3">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openIndex === idx;
              return (
                <div
                  key={item.question}
                  className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-heading text-sm sm:text-base font-semibold text-[#0F172A] hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00875A]"
                  >
                    <span>{item.question}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#475569] transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-[#E2E8F0] px-5 py-4 text-sm leading-relaxed text-[#475569]">
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Final Emerald CTA Banner */}
      <section className="bg-white py-14 sm:py-16">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#064E3B] via-[#00875A] to-[#059669] px-6 py-12 sm:px-12 sm:py-14 text-center text-white shadow-lg">
            <h2 className="font-heading text-2xl sm:text-4xl font-extrabold tracking-tight">
              Your next customer is one conversation away.
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm sm:text-base text-emerald-50/90">
              Launch your shared WhatsApp inbox, automate follow-ups, and turn every message into
              measurable business growth.
            </p>
            <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-semibold text-[#064E3B] shadow-sm hover:bg-emerald-50 transition-colors"
              >
                <span>Get started</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#pricing"
                className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-6 py-3 text-sm font-semibold text-white hover:bg-white/20 transition-colors"
              >
                <Calendar className="h-4 w-4" />
                <span>Book a demo</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Enterprise Footer */}
      <footer className="border-t border-[#E2E8F0] bg-[#F8FAFC] py-12 sm:py-14">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 md:grid-cols-12">
            <div className="md:col-span-4 space-y-3">
              <Link href="/" className="inline-flex items-center gap-2.5">
                <Image src="/BIZWAPP.png" alt="BizWapp Logo" width={32} height={32} className="rounded-lg" />
                <span className="font-heading text-lg font-bold text-[#0F172A]">bizwapp</span>
              </Link>
              <p className="text-sm leading-relaxed text-[#475569] max-w-xs">
                The WhatsApp Business messaging platform for growing and enterprise teams. Built by
                Solutioneers Infotech Private Limited.
              </p>
            </div>

            <div className="md:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-8">
              {FOOTER_COLUMNS.map((col) => (
                <div key={col.title}>
                  <p className="font-heading text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                    {col.title}
                  </p>
                  <ul className="mt-3 space-y-2 text-sm">
                    {col.links.map((link) => (
                      <li key={link.label}>
                        <Link
                          href={link.href}
                          className="text-[#475569] hover:text-[#00875A] transition-colors"
                        >
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-10 border-t border-[#E2E8F0] pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#475569]">
            <p>
              &copy; {new Date().getFullYear()} BizWapp (Solutioneers Infotech Private Limited). All
              rights reserved.
            </p>
            <p>WhatsApp Cloud API compatible • Tenant-isolated architecture</p>
          </div>
        </div>
      </footer>
    </>
  );
}
