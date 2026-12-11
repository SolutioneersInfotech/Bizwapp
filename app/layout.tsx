import type React from "react";
import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { AuthProvider } from "@/contexts/AuthContext";
import { MessageProvider } from "@/contexts/MessageContext";
import { TemplateProvider } from "@/contexts/TemplateContext";
import { AnalyticsProvider } from "@/contexts/AnalyticsContext";
import { Toaster } from "@/components/ui/toaster";
import { Providers } from "./providers";
import { SidebarProvider } from "./SidebarContext";
import { TooltipProvider } from "@/components/ui/tooltip";
import ClientLayout from "@/components/ClientLayout";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-heading",
  weight: ["500", "600", "700", "800"],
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
    "Turn customer conversations into business growth. Manage multi-agent WhatsApp Team Inbox, run compliant campaigns, automate workflows, and track analytics in one platform.",
  openGraph: {
    type: "website",
    siteName: "BizWapp",
    title: "BizWapp — Turn Conversations Into Business Growth",
    description:
      "Unified WhatsApp Business platform for shared team inbox, campaigns, templates, automation, and CRM.",
    url: siteUrl,
    images: [{ url: "/BIZWAPP.png", width: 512, height: 512, alt: "BizWapp Enterprise Platform" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "BizWapp — Enterprise WhatsApp Business Platform",
    description:
      "Manage customer chats, run campaigns, automate support, and track performance on WhatsApp.",
    images: ["/BIZWAPP.png"],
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
        <link rel="icon" href="/favicon.ico" />
      </head>
      <body className="font-sans antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem
          disableTransitionOnChange
        >
          <AuthProvider>
            <MessageProvider>
              <TemplateProvider>
                <AnalyticsProvider>
                  <Providers>
                    <TooltipProvider>
                      <SidebarProvider>
                        <ClientLayout>{children}</ClientLayout>
                      </SidebarProvider>
                    </TooltipProvider>
                  </Providers>
                  <Toaster />
                </AnalyticsProvider>
              </TemplateProvider>
            </MessageProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
