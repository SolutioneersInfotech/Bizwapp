"use client";

import type React from "react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { useLegacyAuthPostData } from "@/hooks/api/usePostData";
import { AuthSplitLayout } from "@/components/auth/AuthSplitLayout";
import { SocialAuthButtons } from "@/components/auth/SocialAuthButtons";

type SignupPayload = {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  password: string;
};

export default function SignupPage() {
  const router = useRouter();
  const { beginLegacyAuth, setSession, isLoading: sessionLoading, authErrorCode, logout } = useAuth();
  const { toast } = useToast();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [selectedPlanIntent, setSelectedPlanIntent] = useState<{ plan?: string; cycle?: string }>({});

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const plan = params.get("plan") || undefined;
    const cycle = params.get("cycle") || undefined;
    if (plan) {
      setSelectedPlanIntent({ plan, cycle });
      try {
        sessionStorage.setItem("bw_selected_plan", JSON.stringify({ plan, cycle }));
      } catch {
        // ignore
      }
    }
  }, []);

  const signOutPending = authErrorCode === "sign_out_unconfirmed";
  const legacyPending = authErrorCode === "legacy_sign_in_pending" || authErrorCode === "session_authority_mismatch";
  const { mutate } = useLegacyAuthPostData<SignupPayload>("/api/auth/signup");

  const handleSignup = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || sessionLoading || signOutPending) return;
    setError("");

    if (!firstName.trim() || !lastName.trim()) {
      setError("First name and last name are required.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter a valid work email address.");
      return;
    }
    const cleanPhone = phone.replace(/\D/g, "");
    if (cleanPhone.length < 10 || cleanPhone.length > 15) {
      setError("Please enter a valid 10–15 digit phone number.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    const intent=beginLegacyAuth();
    if (!intent) { setError("Clear the previous browser session before trying again."); return; }
    setIsLoading(true);
    mutate(
      { payload: {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim().toLowerCase(),
        phone: cleanPhone,
        password,
      }, intent },
      {
        onSuccess: async (data) => {
          try {
            if (await setSession(data.user, data.token, intent)) {
              toast({ title: "Workspace created", description: "Welcome to BizWapp." });
              router.replace(
                selectedPlanIntent.plan
                  ? `/settings/workspace?section=billing&plan=${encodeURIComponent(selectedPlanIntent.plan)}`
                  : "/dashboard",
              );
              return;
            }
            setError("The account session could not be confirmed. Clear the previous attempt or sign in again.");
          } catch { setError("The account session could not be confirmed."); }
          setIsLoading(false);
        },
        onError: (err) => {
          setIsLoading(false);
          setError(err.message || "Unable to create account. Please try again.");
        },
      },
    );
  };

  const inputClass =
    "w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00875A]";

  return (
    <AuthSplitLayout
      title="Create your workspace"
      subtitle={
        selectedPlanIntent.plan
          ? `Starting with ${selectedPlanIntent.plan.toUpperCase()} (${selectedPlanIntent.cycle || "monthly"}) • 14-day Growth trial included.`
          : "Get started with BizWapp in under two minutes."
      }
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-[#00875A] hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <SocialAuthButtons disabled={isLoading || sessionLoading || signOutPending || legacyPending} />
      {legacyPending && !signOutPending && <div role="status" className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
        <p>A sign-in or registration attempt is not yet confirmed. Clear it before choosing another sign-in method.</p>
        <button type="button" disabled={sessionLoading || isLoading} onClick={() => void logout()} className="font-semibold underline">Clear previous attempt</button>
      </div>}
      {signOutPending && <div role="alert" className="space-y-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
        <p>Sign-out was not confirmed. Clear the previous browser session before creating a new workspace.</p>
        <button type="button" disabled={sessionLoading} onClick={() => void logout()} className="font-semibold underline">Retry sign-out</button>
      </div>}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Compact single-screen 2-column form */}
      <form onSubmit={handleSignup} className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1 text-xs font-semibold text-[#0F172A]">
            <span>First Name</span>
            <input
              type="text"
              required
              autoComplete="given-name"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="Priya"
              className={inputClass}
            />
          </label>
          <label className="block space-y-1 text-xs font-semibold text-[#0F172A]">
            <span>Last Name</span>
            <input
              type="text"
              required
              autoComplete="family-name"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="Sharma"
              className={inputClass}
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1 text-xs font-semibold text-[#0F172A]">
            <span>Work Email</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="priya@company.com"
              className={inputClass}
            />
          </label>
          <label className="block space-y-1 text-xs font-semibold text-[#0F172A]">
            <span>Phone Number</span>
            <input
              type="tel"
              required
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="9876543210"
              className={inputClass}
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="signup-password" className="block text-xs font-semibold text-[#0F172A]">
              Password
            </label>
            <div className="relative">
              <input
                id="signup-password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 8 characters"
                className={`${inputClass} pr-9`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#475569] hover:text-[#0F172A]"
              >
                {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
          <label className="block space-y-1 text-xs font-semibold text-[#0F172A]">
            <span>Confirm Password</span>
            <input
              type={showPassword ? "text" : "password"}
              required
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repeat password"
              className={inputClass}
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={isLoading || sessionLoading || signOutPending}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#00875A] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#064E3B] disabled:opacity-60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00875A]"
        >
          {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{isLoading ? "Creating workspace..." : "Create workspace"}</span>
        </button>

        <p className="text-[11px] leading-relaxed text-[#475569] text-center">
          By signing up, you agree to our{" "}
          <Link href="/terms-of-service" className="underline hover:text-[#00875A]">
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link href="/privacy-policy" className="underline hover:text-[#00875A]">
            Privacy Policy
          </Link>
          .
        </p>
      </form>
    </AuthSplitLayout>
  );
}
