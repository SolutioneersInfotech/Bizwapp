import type React from "react";
import type { Metadata } from "next";
import { Inter } from "next/font/google";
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

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "BizWApp Messaging",
  description: "Enterprise WhatsApp Business Messaging & Automation Platform",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="icon" href="/favicon.ico" />
      </head>
      <body className={inter.className}>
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
