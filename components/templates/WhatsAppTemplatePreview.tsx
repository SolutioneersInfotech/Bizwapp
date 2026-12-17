"use client";

import React from "react";
import { ExternalLink, FileText, Image as ImageIcon, Phone, Reply, Video } from "lucide-react";
import {
  renderTemplatePreviewText,
  type WhatsAppTemplateComponent,
} from "@/lib/whatsapp-accounts";

interface WhatsAppTemplatePreviewProps {
  name?: string;
  category?: string;
  language?: string;
  status?: string;
  components: WhatsAppTemplateComponent[];
  headerSamples?: string[];
  bodySamples?: string[];
  mediaPreviewUrl?: string;
}

export function WhatsAppTemplatePreview({
  name,
  category,
  language,
  status,
  components,
  headerSamples,
  bodySamples,
  mediaPreviewUrl,
}: WhatsAppTemplatePreviewProps) {
  const header = components.find((c) => c.type?.toUpperCase() === "HEADER");
  const body = components.find((c) => c.type?.toUpperCase() === "BODY");
  const footer = components.find((c) => c.type?.toUpperCase() === "FOOTER");
  const buttonsComp = components.find((c) => c.type?.toUpperCase() === "BUTTONS");

  const effectiveHeaderSamples =
    headerSamples || header?.example?.header_text || [];
  const effectiveBodySamples =
    bodySamples || body?.example?.body_text?.[0] || [];

  const headerFormat = (header?.format || (header?.text ? "TEXT" : "")).toUpperCase();
  const renderedHeader = header?.text
    ? renderTemplatePreviewText(header.text, effectiveHeaderSamples)
    : "";
  const renderedBody = body?.text
    ? renderTemplatePreviewText(body.text, effectiveBodySamples)
    : "Your message body preview will appear here...";
  const buttons = buttonsComp?.buttons || [];

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-[#EFEAE2] p-4 shadow-inner">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
        <span className="font-semibold text-[#0F172A]">
          {name || "template_preview"}
        </span>
        <div className="flex items-center gap-1.5">
          {category && (
            <span className="rounded bg-white/80 px-1.5 py-0.5 font-medium text-[#0F172A]">
              {category}
            </span>
          )}
          {language && (
            <span className="rounded bg-white/80 px-1.5 py-0.5 font-medium text-[#475569]">
              {language}
            </span>
          )}
          {status && (
            <span className="rounded bg-[#D1FAE5] px-1.5 py-0.5 font-semibold text-[#064E3B]">
              {status}
            </span>
          )}
        </div>
      </div>

      <div className="mx-auto max-w-[320px] overflow-hidden rounded-xl bg-white shadow-sm">
        {/* Media Header */}
        {header && headerFormat && headerFormat !== "TEXT" && (
          <div className="flex h-36 items-center justify-center bg-[#F1F5F9] text-[#64748B]">
            {headerFormat === "IMAGE" && mediaPreviewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={mediaPreviewUrl}
                alt="Template header media"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex flex-col items-center gap-1.5 text-xs font-medium">
                {headerFormat === "IMAGE" && <ImageIcon className="h-7 w-7 text-[#00875A]" />}
                {headerFormat === "VIDEO" && <Video className="h-7 w-7 text-[#00875A]" />}
                {headerFormat === "DOCUMENT" && <FileText className="h-7 w-7 text-[#00875A]" />}
                <span>{headerFormat} Header</span>
              </div>
            )}
          </div>
        )}

        <div className="space-y-1.5 p-3">
          {/* Text Header */}
          {header && headerFormat === "TEXT" && renderedHeader && (
            <p className="text-sm font-semibold text-[#0F172A]">{renderedHeader}</p>
          )}

          {/* Body */}
          <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[#1E293B]">
            {renderedBody}
          </p>

          {/* Footer + timestamp */}
          <div className="flex items-end justify-between gap-2 pt-1">
            {footer?.text ? (
              <p className="text-[11px] text-[#64748B]">{footer.text}</p>
            ) : (
              <span />
            )}
            <span className="shrink-0 text-[10px] text-[#94A3B8]">12:00 PM</span>
          </div>
        </div>

        {/* Interactive Buttons */}
        {buttons.length > 0 && (
          <div className="divide-y divide-[#E2E8F0] border-t border-[#E2E8F0]">
            {buttons.map((btn, idx) => {
              const bType = (btn.type || "").toUpperCase();
              return (
                <div
                  key={`${btn.text}-${idx}`}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#00875A]"
                >
                  {bType === "URL" && <ExternalLink className="h-3.5 w-3.5" />}
                  {bType === "PHONE_NUMBER" && <Phone className="h-3.5 w-3.5" />}
                  {bType === "QUICK_REPLY" && <Reply className="h-3.5 w-3.5" />}
                  <span className="truncate">{btn.text || "Button"}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
