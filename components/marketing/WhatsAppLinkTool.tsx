"use client";

import { useMemo, useState } from "react";
import { Check, Copy, ExternalLink, Link2 } from "lucide-react";

export function WhatsAppLinkTool() {
  const [phone, setPhone] = useState("+919876543210");
  const [message, setMessage] = useState("Hi! I'd like to learn more about your services.");
  const [copied, setCopied] = useState(false);

  const generatedUrl = useMemo(() => {
    const digits = phone.replace(/\D/g, "");
    if (!digits) return "";
    const base = `https://wa.me/${digits}`;
    const trimmedMsg = message.trim();
    return trimmedMsg ? `${base}?text=${encodeURIComponent(trimmedMsg)}` : base;
  }, [phone, message]);

  const copyLink = async () => {
    if (!generatedUrl) return;
    try {
      await navigator.clipboard.writeText(generatedUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 sm:p-8 shadow-sm space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D1FAE5] text-[#00875A]">
          <Link2 className="h-5 w-5" />
        </div>
        <div>
          <h2 className="font-heading text-xl font-bold text-[#0F172A]">
            WhatsApp Click-to-Chat Link Generator
          </h2>
          <p className="text-sm text-[#475569]">
            Create a direct <code className="text-xs font-mono">wa.me</code> link with a
            pre-filled customer message.
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1.5 text-sm font-medium text-[#0F172A]">
          <span>WhatsApp Phone Number (with country code)</span>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+919876543210"
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#00875A]"
          />
        </label>

        <label className="block space-y-1.5 text-sm font-medium text-[#0F172A]">
          <span>Pre-filled Message (optional)</span>
          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Hello! I have a question..."
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#00875A]"
          />
        </label>
      </div>

      <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="font-mono text-xs sm:text-sm text-[#0F172A] break-all">
          {generatedUrl || "Enter a valid phone number with country code to generate a link."}
        </p>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            disabled={!generatedUrl}
            onClick={copyLink}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#00875A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#064E3B] disabled:opacity-40"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? "Copied" : "Copy Link"}</span>
          </button>
          {generatedUrl && (
            <a
              href={generatedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
            >
              <span>Test</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
