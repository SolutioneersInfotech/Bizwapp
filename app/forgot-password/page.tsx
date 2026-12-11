"use client";

import type React from "react";
import { useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { backendApi } from "@/lib/api";
import { AuthSplitLayout } from "@/components/auth/AuthSplitLayout";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setError("");
    setSuccessMsg("");

    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError("Please enter a valid work email address.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await backendApi.post("/api/auth/forgot-password", { email: trimmed });
      setSuccessMsg(
        res.data?.message ||
          "If an account exists for that email, we have sent password recovery instructions.",
      );
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          "Unable to process password recovery right now. Please try again later.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthSplitLayout
      title="Reset your password"
      subtitle="Enter your work email and we'll send you a recovery link."
      footer={
        <>
          Remembered your password?{" "}
          <Link href="/login" className="font-semibold text-[#00875A] hover:underline">
            Back to sign in
          </Link>
        </>
      }
    >
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-[#10B981]/30 bg-[#D1FAE5]/60 p-4 text-sm text-[#064E3B]"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#00875A]" />
          <span>{successMsg}</span>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block space-y-1.5 text-sm font-medium text-[#0F172A]">
            <span>Work Email</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00875A]"
            />
          </label>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#00875A] px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#064E3B] disabled:opacity-60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00875A]"
          >
            {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{isLoading ? "Sending instructions..." : "Send reset link"}</span>
          </button>
        </form>
      )}
    </AuthSplitLayout>
  );
}
