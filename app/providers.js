"use client";

import { SessionProvider } from "next-auth/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { usePathname } from "next/navigation";

export function Providers({ children }) {
  const [queryClient] = useState(() => new QueryClient());
  const pathname = usePathname();
  const isMarketingRoute = pathname === "/" || pathname?.startsWith("/tools");

  if (isMarketingRoute) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  }

  return (
    <SessionProvider>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </SessionProvider>
  );
}
