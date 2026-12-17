import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";

export default function DataDeletion() {
  return (
    <main className="min-h-screen bg-[#F8FAFC] px-4 py-10">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-[#00875A] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Link>
          <Link
            href="/settings?tab=account"
            className="text-sm font-medium text-[#475569] hover:text-[#0F172A]"
          >
            Account Settings
          </Link>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 shadow-sm space-y-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D1FAE5] text-[#00875A]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-heading text-2xl font-bold text-[#0F172A]">
                Account &amp; Data Deletion Instructions
              </h1>
              <p className="text-xs text-[#64748B]">BizWapp Privacy &amp; Meta Compliance</p>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-[#475569]">
            At <span className="font-semibold text-[#0F172A]">BizWapp</span> (operated by
            Solutioneers Infotech), you can request permanent deletion of your user profile,
            connected WhatsApp Business credentials, and workspace data at any time.
          </p>

          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2 text-sm text-[#334155]">
            <p className="font-semibold text-[#0F172A]">How to request deletion:</p>
            <ol className="list-decimal list-inside space-y-1.5 text-xs leading-relaxed">
              <li>
                Disconnect any active WhatsApp Business numbers in{" "}
                <Link href="/settings/workspace" className="font-medium text-[#00875A] hover:underline">
                  Workspace Settings
                </Link>{" "}
                to revoke stored access tokens immediately.
              </li>
              <li>
                Email{" "}
                <a
                  href="mailto:solutioneers.infotech@gmail.com"
                  className="font-medium text-[#00875A] hover:underline"
                >
                  solutioneers.infotech@gmail.com
                </a>{" "}
                from your registered email address (or include your Facebook / Solutioneers user
                ID).
              </li>
              <li>
                Your account and associated personal data will be deleted within{" "}
                <strong>7 working days</strong>, and you will receive confirmation once completed.
              </li>
            </ol>
          </div>

          <div className="flex flex-wrap items-center gap-4 border-t border-[#E2E8F0] pt-4 text-xs text-[#64748B]">
            <Link href="/privacy-policy" className="hover:text-[#00875A] hover:underline">
              Privacy Policy
            </Link>
            <Link href="/terms-of-service" className="hover:text-[#00875A] hover:underline">
              Terms of Service
            </Link>
            <Link href="/help-support" className="hover:text-[#00875A] hover:underline">
              Help &amp; Support
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
