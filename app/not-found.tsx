import Link from "next/link";
import { FileQuestion } from "lucide-react";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 py-12 text-center">
      <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-8 shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#D1FAE5] text-[#00875A]">
          <FileQuestion className="h-6 w-6" />
        </div>
        <h1 className="mt-4 font-heading text-2xl font-bold text-[#0F172A]">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-[#475569]">
          The page you requested could not be found or you no longer have access to it.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/dashboard"
            className="inline-flex items-center rounded-xl bg-[#00875A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#064E3B]"
          >
            Go to Dashboard
          </Link>
          <Link
            href="/"
            className="inline-flex items-center rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
          >
            Back to Home
          </Link>
        </div>
      </div>
    </main>
  );
}
