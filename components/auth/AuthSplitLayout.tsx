import type React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, CheckCircle2, MessageSquare } from "lucide-react";

export function AuthSplitLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
      <div className="mx-auto flex w-full max-w-[1320px] flex-1 items-center px-4 py-6 sm:px-6 lg:px-8">
        <div className="grid w-full overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white shadow-[0_24px_60px_-20px_rgba(6,78,59,0.14)] lg:grid-cols-12">
          {/* Left Enterprise Storytelling Column */}
          <div className="hidden lg:flex lg:col-span-5 flex-col justify-between bg-gradient-to-br from-[#064E3B] via-[#064E3B] to-[#00875A] p-8 xl:p-10 text-white">
            <div className="space-y-8">
              <Link href="/" className="inline-flex items-center gap-2.5">
                <Image
                  src="/BIZWAPP.png"
                  alt="BizWapp Logo"
                  width={36}
                  height={36}
                  className="rounded-lg bg-white p-0.5"
                />
                <span className="font-heading text-xl font-bold tracking-tight">bizwapp</span>
              </Link>

              <div className="space-y-3">
                <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-emerald-100">
                  WhatsApp Business Platform
                </p>
                <h2 className="font-heading text-3xl font-extrabold leading-tight">
                  Turn customer conversations into measurable growth.
                </h2>
                <p className="text-sm leading-relaxed text-emerald-100/90">
                  Manage your shared Team Inbox, dispatch Meta-approved templates, and automate
                  Google Sheet follow-ups from one secure workspace.
                </p>
              </div>

              <ul className="space-y-2.5 text-sm text-emerald-50">
                {[
                  "Real-time WhatsApp Cloud API inbox",
                  "Approved template & bulk campaign dispatch",
                  "Tenant-isolated contacts & delivery analytics",
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#10B981]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Sanitized Demo Preview Card */}
            <div className="mt-8 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm space-y-2.5">
              <div className="flex items-center justify-between text-[11px] text-emerald-100">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <MessageSquare className="h-3.5 w-3.5 text-[#10B981]" />
                  <span>Workspace Preview</span>
                </span>
                <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px]">
                  Sample Data
                </span>
              </div>
              <div className="rounded-xl bg-white/95 p-3 text-[#0F172A] text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">Priya Sharma</span>
                  <span className="text-[10px] font-semibold text-[#00875A]">Online</span>
                </div>
                <p className="text-[#475569]">
                  &ldquo;Hi! Can we connect our WhatsApp Business number today?&rdquo;
                </p>
              </div>
            </div>
          </div>

          {/* Right Authentication Form Column */}
          <div className="lg:col-span-7 flex flex-col justify-between p-6 sm:p-10 xl:p-12">
            <div className="flex items-center justify-between">
              <Link href="/" className="lg:hidden inline-flex items-center gap-2">
                <Image src="/BIZWAPP.png" alt="BizWapp Logo" width={32} height={32} className="rounded-lg" />
                <span className="font-heading text-lg font-bold text-[#0F172A]">bizwapp</span>
              </Link>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] hover:text-[#00875A]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to home</span>
              </Link>
            </div>

            <div className="mx-auto my-6 w-full max-w-md space-y-5">
              <div className="space-y-1.5">
                <h1 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F172A]">
                  {title}
                </h1>
                <p className="text-sm text-[#475569]">{subtitle}</p>
              </div>

              {children}
            </div>

            <div className="mx-auto w-full max-w-md pt-2 text-center text-xs text-[#475569]">
              {footer}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
