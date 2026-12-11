"use client";

import { SessionProvider } from "next-auth/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { usePathname } from "next/navigation";

const PUBLIC_NO_NEXTAUTH = new Set([
  "/",
  "/login",
  "/signup",
  "/forgot-password",
  "/forgot-password/reset-password",
  "/privacy-policy",
  "/terms-of-service",
  "/data-deletion",
  "/help-support",
  "/auth/callback",
  "/meta/callback",
]);

export function Providers({ children }) {
  const [queryClient] = useState(() => new QueryClient());
  const pathname = usePathname() || "/";
  const skipNextAuth =
    PUBLIC_NO_NEXTAUTH.has(pathname) || pathname.startsWith("/tools/");

  if (skipNextAuth) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  }

  return (
    <SessionProvider>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </SessionProvider>
  );
}
