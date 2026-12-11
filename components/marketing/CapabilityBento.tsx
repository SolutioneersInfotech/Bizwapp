import {
  ArrowRight,
  BarChart3,
  CheckCheck,
  FileSpreadsheet,
  FileText,
  Megaphone,
  MessageSquare,
  Users,
} from "lucide-react";

export function CapabilityBento() {
  return (
    <section id="capabilities" className="bg-[#F8FAFC] py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="font-heading text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A]">
            Everything you need to win on WhatsApp
          </h2>
          <p className="mt-3 text-base sm:text-lg text-[#475569]">
            Powerful tools for sales, support, and marketing — unified in one workspace.
          </p>
        </div>

        {/* Asymmetric Bento Grid */}
        <div className="mt-12 grid gap-5 md:grid-cols-12">
          {/* Card 1: Shared Team Inbox (wide) */}
          <div className="md:col-span-7 rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-sm flex flex-col justify-between">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#D1FAE5] text-[#00875A]">
                  <MessageSquare className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-heading text-xl font-bold text-[#0F172A]">
                  Shared Team Inbox
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#475569] max-w-md">
                  Manage inbound and outbound WhatsApp threads in real time with unread filtering,
                  message search, and instant template replies.
                </p>
              </div>
              <a
                href="#walkthrough"
                className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold text-[#00875A] hover:text-[#064E3B]"
              >
                <span>Explore</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
            </div>

            <div className="mt-6 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#0F172A]">Priya Sharma</span>
                <span className="rounded-full bg-[#D1FAE5] px-2 py-0.5 text-[10px] font-semibold text-[#064E3B]">
                  Live Thread
                </span>
              </div>
              <div className="rounded-lg bg-white border border-[#E2E8F0] px-3 py-2 text-xs text-[#475569]">
                &ldquo;Hi, can you share onboarding details for 15 agents?&rdquo;
              </div>
              <div className="ml-auto max-w-[85%] rounded-lg bg-[#D1FAE5] px-3 py-2 text-xs text-[#064E3B] flex items-center justify-between gap-2">
                <span>&ldquo;Sent the setup checklist to your WhatsApp!&rdquo;</span>
                <CheckCheck className="h-3.5 w-3.5 shrink-0" />
              </div>
            </div>
          </div>

          {/* Card 2: WhatsApp Campaigns */}
          <div className="md:col-span-5 rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-sm flex flex-col justify-between">
            <div>
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#D1FAE5] text-[#00875A]">
                <Megaphone className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-heading text-xl font-bold text-[#0F172A]">
                WhatsApp Campaigns
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
                Send targeted WhatsApp broadcasts and Meta-approved templates in parallel batches
                with per-recipient status.
              </p>
            </div>
            <div className="mt-6 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono font-semibold text-[#0F172A]">order_update_with_image</span>
                <span className="rounded bg-[#00875A] px-2 py-0.5 text-[10px] font-semibold text-white">
                  APPROVED
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                <div className="h-full w-[94%] rounded-full bg-[#00875A]" />
              </div>
              <p className="text-[11px] text-[#475569]">Batch dispatch • 10 concurrent sends</p>
            </div>
          </div>

          {/* Card 3: Workflow Automation */}
          <div className="md:col-span-4 rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-sm flex flex-col justify-between">
            <div>
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#D1FAE5] text-[#00875A]">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-heading text-lg font-bold text-[#0F172A]">
                Workflow Automation
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
                Connect Google Sheets to trigger scheduled WhatsApp follow-ups automatically.
              </p>
            </div>
            <div className="mt-5 flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-xs font-medium text-[#0F172A]">
              <span className="rounded bg-white border border-[#E2E8F0] px-2 py-1">Google Sheet</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#00875A]" />
              <span className="rounded bg-[#D1FAE5] px-2 py-1 text-[#064E3B]">Template Send</span>
            </div>
          </div>

          {/* Card 4: Contacts & CRM */}
          <div className="md:col-span-4 rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-sm flex flex-col justify-between">
            <div>
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#D1FAE5] text-[#00875A]">
                <Users className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-heading text-lg font-bold text-[#0F172A]">
                Contacts &amp; CRM
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
                Import Excel/CSV contact lists, organize tags, and segment customer audiences.
              </p>
            </div>
            <div className="mt-5 flex flex-wrap gap-1.5">
              {["VIP Lead", "E-commerce", "Imported", "Active"].map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-medium text-[#475569]"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>

          {/* Card 5: Templates & Analytics */}
          <div className="md:col-span-4 rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#D1FAE5] text-[#00875A]">
                  <BarChart3 className="h-5 w-5" />
                </div>
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-[#0F172A]">
                  <FileText className="h-5 w-5" />
                </div>
              </div>
              <h3 className="mt-4 font-heading text-lg font-bold text-[#0F172A]">
                Templates &amp; Analytics
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
                Sync Meta &amp; Twilio templates and track delivery rates and 7-day volume.
              </p>
            </div>
            <div className="mt-5 flex items-end gap-1.5 h-12 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
              {[35, 60, 48, 75, 66, 92, 85].map((h, idx) => (
                <span
                  key={idx}
                  className="flex-1 rounded-t bg-[#00875A]"
                  style={{ height: `${h}%` }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
