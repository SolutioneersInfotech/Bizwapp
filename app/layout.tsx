import type React from "react";
import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { AuthProvider } from "@/contexts/AuthContext";
import { WorkspaceProvider } from "@/contexts/WorkspaceContext";
import { Toaster } from "@/components/ui/toaster";
import { Providers } from "./providers";
import { AppShellProviders } from "@/components/AppShellProviders";

const inter = localFont({
  src: "./fonts/inter-latin.woff2",
  weight: "100 900",
  variable: "--font-sans",
  display: "swap",
});

const plusJakartaSans = localFont({
  src: "./fonts/plus-jakarta-sans-latin.woff2",
  weight: "200 800",
  variable: "--font-heading",
  display: "swap",
});

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.bizwapp.com").replace(/\/+$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "BizWapp — Enterprise WhatsApp Business Messaging & Automation Platform",
    template: "%s | BizWapp",
  },
  description:
    "Turn customer conversations into business growth. Manage WhatsApp Team Inbox, run approved template campaigns, automate workflows, and track analytics in one platform.",
  icons: {
    icon: [{ url: "/svg/bizwapp-icon.svg", type: "image/svg+xml" }],
    shortcut: "/svg/bizwapp-icon.svg",
    apple: "/svg/bizwapp-icon.svg",
  },
  openGraph: {
    type: "website",
    siteName: "BizWapp",
    title: "BizWapp — Turn Conversations Into Business Growth",
    description:
      "Unified WhatsApp Business platform for shared team inbox, campaigns, templates, automation, and CRM.",
    url: siteUrl,
    images: [{ url: "/svg/bizwapp-icon.svg", width: 252, height: 252, alt: "BizWapp Enterprise Platform" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "BizWapp — Enterprise WhatsApp Business Platform",
    description:
      "Manage customer chats, run campaigns, automate support, and track performance on WhatsApp.",
    images: ["/svg/bizwapp-icon.svg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${plusJakartaSans.variable}`}>
      <head>
        <link rel="icon" type="image/svg+xml" href="/svg/bizwapp-icon.svg" />
      </head>
      <body className="font-sans antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem
          disableTransitionOnChange
        >
          <AuthProvider>
            <Providers>
              <WorkspaceProvider>
                <AppShellProviders>{children}</AppShellProviders>
              </WorkspaceProvider>
              <Toaster />
            </Providers>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
