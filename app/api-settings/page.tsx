"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { WhatsAppAccountsManager } from "@/components/whatsapp/WhatsAppAccountsManager";

export default function ApiSettingsPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            WhatsApp Business & API Connection
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            WhatsApp Cloud API credentials are managed securely per workspace via Meta Embedded
            Signup.
          </p>
        </div>
        <Link
          href="/settings/workspace"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
        >
          Workspace Settings
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <WhatsAppAccountsManager />
    </div>
  );
}
