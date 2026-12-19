"use client";

import React from "react";
import { Badge } from "@/components/ui/badge";
import type { CampaignRecipientStatus, CampaignStatus } from "@/lib/campaigns-api";

const CAMPAIGN_STATUS_STYLES: Record<CampaignStatus, { label: string; className: string }> = {
  draft: {
    label: "Draft",
    className: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  },
  scheduled: {
    label: "Scheduled",
    className: "bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300",
  },
  queued: {
    label: "Queued",
    className: "bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300",
  },
  running: {
    label: "Running",
    className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
  paused: {
    label: "Paused",
    className: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  },
  completed: {
    label: "Completed",
    className: "bg-[#D1FAE5] text-[#064E3B] dark:bg-emerald-900/50 dark:text-emerald-200",
  },
  cancelled: {
    label: "Cancelled",
    className: "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-400",
  },
  failed: {
    label: "Failed",
    className: "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300",
  },
};

const RECIPIENT_STATUS_STYLES: Record<
  CampaignRecipientStatus,
  { label: string; className: string }
> = {
  queued: {
    label: "Queued",
    className: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  },
  processing: {
    label: "Processing",
    className: "bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300",
  },
  submitted: {
    label: "Submitted",
    className: "bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300",
  },
  sent: {
    label: "Sent",
    className: "bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300",
  },
  delivered: {
    label: "Delivered",
    className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
  read: {
    label: "Read",
    className: "bg-[#D1FAE5] text-[#064E3B] dark:bg-emerald-900/60 dark:text-emerald-200",
  },
  failed: {
    label: "Failed",
    className: "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300",
  },
  skipped: {
    label: "Skipped",
    className: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  },
  cancelled: {
    label: "Cancelled",
    className: "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400",
  },
};

export function CampaignStatusBadge({ status }: { status: CampaignStatus }) {
  const cfg = CAMPAIGN_STATUS_STYLES[status] || CAMPAIGN_STATUS_STYLES.draft;
  return <Badge className={`${cfg.className} font-medium hover:${cfg.className}`}>{cfg.label}</Badge>;
}

export function RecipientStatusBadge({ status }: { status: CampaignRecipientStatus }) {
  const cfg = RECIPIENT_STATUS_STYLES[status] || RECIPIENT_STATUS_STYLES.queued;
  return <Badge className={`${cfg.className} font-medium hover:${cfg.className}`}>{cfg.label}</Badge>;
}
