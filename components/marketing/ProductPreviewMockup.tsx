import {
  BarChart3,
  Bell,
  Check,
  CheckCheck,
  FileText,
  LayoutDashboard,
  Megaphone,
  MessageSquare,
  Search,
  Send,
  Settings,
  Users,
  Zap,
} from "lucide-react";

type PreviewMode = "inbox" | "campaigns" | "automation" | "analytics" | "contacts";

const DEMO_CONVERSATIONS = [
  {
    name: "Priya Sharma",
    initials: "PS",
    preview: "Interested in pricing...",
    time: "2m",
    unread: 1,
    active: true,
    color: "bg-emerald-600",
  },
  {
    name: "Rahul Mehta",
    initials: "RM",
    preview: "Can you share the brochure?",
    time: "9m",
    unread: 0,
    active: false,
    color: "bg-teal-600",
  },
  {
    name: "Neha Gupta",
    initials: "NG",
    preview: "Order confirmed, thanks!",
    time: "18m",
    unread: 0,
    active: false,
    color: "bg-sky-600",
  },
  {
    name: "Arjun Das",
    initials: "AD",
    preview: "When will it be delivered?",
    time: "24m",
    unread: 0,
    active: false,
    color: "bg-amber-600",
  },
];

const SIDEBAR_ITEMS: Array<{ label: string; mode?: PreviewMode; icon: typeof LayoutDashboard; badge?: string }> = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Conversations", mode: "inbox", icon: MessageSquare, badge: "12" },
  { label: "Campaigns", mode: "campaigns", icon: Megaphone },
  { label: "Automation", mode: "automation", icon: Zap },
  { label: "Contacts", mode: "contacts", icon: Users },
  { label: "Templates", icon: FileText },
  { label: "Analytics", mode: "analytics", icon: BarChart3 },
  { label: "Settings", icon: Settings },
];

export function ProductPreviewMockup({
  mode = "inbox",
  compact = false,
}: {
  mode?: PreviewMode;
  compact?: boolean;
}) {
  return (
    <div
      className="relative overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_24px_60px_-15px_rgba(6,78,59,0.18)]"
      aria-label={`BizWapp ${mode} workspace preview`}
    >
      {/* Top Window Chrome */}
      <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-white px-4 py-2.5">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-200" />
            <span className="h-2.5 w-2.5 rounded-full bg-slate-200" />
            <span className="h-2.5 w-2.5 rounded-full bg-slate-200" />
          </div>
          <span className="ml-2 text-xs font-medium text-[#475569]">
            Conversations <span className="ml-1 rounded bg-[#D1FAE5] px-1.5 py-0.5 text-[10px] font-semibold text-[#064E3B]">12</span>
          </span>
          <span className="hidden sm:inline-block rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[10px] font-medium text-[#475569]">
            Sample / Demo Data
          </span>
        </div>
        <div className="flex items-center gap-2.5 text-slate-400">
          <Bell className="h-3.5 w-3.5" />
          <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#064E3B] text-[10px] font-semibold text-white">
            S
          </div>
        </div>
      </div>

      {/* App Shell */}
      <div className={`grid ${compact ? "grid-cols-1 sm:grid-cols-12" : "grid-cols-12"} min-h-[340px]`}>
        {/* Dark Emerald Sidebar */}
        <div className="hidden sm:flex sm:col-span-3 flex-col justify-between bg-[#064E3B] p-3 text-white">
          <div className="space-y-3">
            <div className="flex items-center gap-2 px-2 py-1">
              <span className="flex h-5 w-5 items-center justify-center rounded bg-[#10B981] text-[10px] font-bold text-[#064E3B]">
                B
              </span>
              <span className="font-heading text-sm font-bold tracking-tight">bizwapp</span>
            </div>
            <ul className="space-y-0.5">
              {SIDEBAR_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = item.mode === mode;
                return (
                  <li
                    key={item.label}
                    className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[11px] font-medium ${
                      isActive ? "bg-[#00875A] text-white" : "text-emerald-100/75"
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge && (
                      <span className="rounded bg-emerald-900/70 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-200">
                        {item.badge}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="rounded-lg bg-emerald-950/60 p-2 text-[10px] text-emerald-200">
            WhatsApp Cloud API Connected
          </div>
        </div>

        {/* Main Workspace Content */}
        {mode === "inbox" && (
          <>
            {/* Conversation List */}
            <div className="col-span-12 sm:col-span-4 border-r border-[#E2E8F0] bg-[#F8FAFC]/60 p-3 space-y-2.5">
              <div className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-[11px] text-[#475569]">
                <Search className="h-3 w-3 text-slate-400" />
                <span>Search conversations...</span>
              </div>
              <div className="flex gap-1.5 text-[10px] font-medium">
                <span className="rounded-md bg-[#0F172A] px-2 py-0.5 text-white">All</span>
                <span className="rounded-md bg-white px-2 py-0.5 text-[#475569] border border-[#E2E8F0]">Open</span>
                <span className="rounded-md bg-white px-2 py-0.5 text-[#475569] border border-[#E2E8F0]">Unread</span>
              </div>
              <div className="space-y-1.5">
                {DEMO_CONVERSATIONS.map((c) => (
                  <div
                    key={c.name}
                    className={`flex items-center gap-2.5 rounded-xl p-2 ${
                      c.active ? "bg-[#D1FAE5]/60 border border-[#10B981]/30" : "bg-white border border-transparent"
                    }`}
                  >
                    <div
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white ${c.color}`}
                    >
                      {c.initials}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between">
                        <p className="truncate text-[11px] font-semibold text-[#0F172A]">{c.name}</p>
                        <span className="text-[9px] text-[#475569]">{c.time}</span>
                      </div>
                      <p className="truncate text-[10px] text-[#475569]">{c.preview}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Active Chat Thread */}
            <div className="hidden sm:flex sm:col-span-5 flex-col justify-between bg-white p-3">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-bold text-white">
                    PS
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#0F172A]">Priya Sharma</p>
                    <p className="text-[10px] font-medium text-[#00875A]">Online</p>
                  </div>
                </div>
                <span className="rounded-full bg-[#D1FAE5] px-2 py-0.5 text-[10px] font-semibold text-[#064E3B]">
                  Enterprise Lead
                </span>
              </div>

              <div className="my-3 space-y-2.5 text-[11px]">
                <div className="max-w-[85%] rounded-xl rounded-tl-sm bg-[#F8FAFC] border border-[#E2E8F0] p-2.5 text-[#0F172A]">
                  <p>Hi! I&apos;d like to know more about your enterprise WhatsApp workspace.</p>
                  <p className="mt-1 text-right text-[9px] text-[#475569]">11:24 AM</p>
                </div>
                <div className="ml-auto max-w-[85%] rounded-xl rounded-tr-sm bg-[#D1FAE5] p-2.5 text-[#064E3B]">
                  <p>Sure! I can share the onboarding guide and schedule a walkthrough for your team.</p>
                  <p className="mt-1 flex items-center justify-end gap-1 text-[9px] text-[#064E3B]/80">
                    <span>11:26 AM</span>
                    <CheckCheck className="h-3 w-3" />
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5">
                <span className="flex-1 text-[11px] text-slate-400">Type a message...</span>
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#00875A] text-white">
                  <Send className="h-3 w-3" />
                </span>
              </div>
            </div>
          </>
        )}

        {mode === "campaigns" && (
          <div className="col-span-12 sm:col-span-9 p-4 space-y-3 bg-[#F8FAFC]/60">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-[#0F172A]">Approved Template Broadcasts</p>
                <p className="text-[11px] text-[#475569]">Parallel batch dispatch with delivery tracking</p>
              </div>
              <span className="rounded-lg bg-[#00875A] px-2.5 py-1 text-[11px] font-semibold text-white">
                Send Campaign
              </span>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {[
                { name: "order_update_with_image", status: "APPROVED", sent: "420 recipients", rate: "98.8%" },
                { name: "appointment_reminder_v2", status: "APPROVED", sent: "185 recipients", rate: "97.3%" },
              ].map((tpl) => (
                <div key={tpl.name} className="rounded-xl border border-[#E2E8F0] bg-white p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-semibold text-[#0F172A]">{tpl.name}</span>
                    <span className="rounded-full bg-[#D1FAE5] px-2 py-0.5 text-[9px] font-bold text-[#064E3B]">
                      {tpl.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#475569]">Dispatched to {tpl.sent}</p>
                  <p className="text-xs font-semibold text-[#00875A]">{tpl.rate} delivered</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {mode === "automation" && (
          <div className="col-span-12 sm:col-span-9 p-4 space-y-3 bg-[#F8FAFC]/60">
            <p className="text-xs font-bold text-[#0F172A]">Google Sheets &amp; Scheduled Workflows</p>
            <div className="space-y-2">
              {[
                { sheet: "Inbound Leads Q4", interval: "Every 15 mins", template: "welcome_onboarding", active: true },
                { sheet: "Webinar Registrants", interval: "Daily at 09:00", template: "event_reminder", active: true },
              ].map((flow) => (
                <div key={flow.sheet} className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-white p-3">
                  <div>
                    <p className="text-xs font-semibold text-[#0F172A]">{flow.sheet}</p>
                    <p className="text-[11px] text-[#475569]">
                      {flow.interval} • Template: <span className="font-mono">{flow.template}</span>
                    </p>
                  </div>
                  <span className="rounded-full bg-[#D1FAE5] px-2.5 py-0.5 text-[10px] font-semibold text-[#064E3B]">
                    Active
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {mode === "analytics" && (
          <div className="col-span-12 sm:col-span-9 p-4 space-y-3 bg-[#F8FAFC]/60">
            <p className="text-xs font-bold text-[#0F172A]">7-Day Messaging Performance</p>
            <div className="grid grid-cols-3 gap-2.5">
              {[
                { label: "Outbound Sent", val: "4,280" },
                { label: "Delivered", val: "96.8%" },
                { label: "Active Contacts", val: "1,420" },
              ].map((kpi) => (
                <div key={kpi.label} className="rounded-xl border border-[#E2E8F0] bg-white p-3">
                  <p className="text-[10px] text-[#475569]">{kpi.label}</p>
                  <p className="mt-1 font-heading text-base font-bold text-[#0F172A]">{kpi.val}</p>
                </div>
              ))}
            </div>
            <div className="flex h-28 items-end gap-2 rounded-xl border border-[#E2E8F0] bg-white p-3">
              {[42, 68, 55, 84, 72, 94, 88].map((h, i) => (
                <div key={i} className="flex-1 h-full flex flex-col justify-end items-center gap-1">
                  <div className="w-full rounded-t bg-[#00875A]" style={{ height: `${h}%` }} />
                </div>
              ))}
            </div>
          </div>
        )}

        {mode === "contacts" && (
          <div className="col-span-12 sm:col-span-9 p-4 space-y-3 bg-[#F8FAFC]/60">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-[#0F172A]">Contacts &amp; CRM Directory</p>
              <span className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-[10px] font-semibold text-[#0F172A]">
                Import Excel / CSV
              </span>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-white divide-y divide-[#E2E8F0]">
              {DEMO_CONVERSATIONS.map((c) => (
                <div key={c.name} className="flex items-center justify-between px-3 py-2 text-[11px]">
                  <div className="flex items-center gap-2">
                    <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[9px] font-bold text-white ${c.color}`}>
                      {c.initials}
                    </span>
                    <span className="font-semibold text-[#0F172A]">{c.name}</span>
                  </div>
                  <span className="flex items-center gap-1 rounded-full bg-[#D1FAE5] px-2 py-0.5 text-[9px] font-semibold text-[#064E3B]">
                    <Check className="h-2.5 w-2.5" /> Active
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
