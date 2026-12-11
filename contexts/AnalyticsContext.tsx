"use client";

import type React from "react";
import { createContext, useContext, useState, useCallback, useEffect } from "react";
import type { MessageAnalytics, DailyStats } from "@/lib/types";
import { useAuth } from "./AuthContext";
import { useMessages } from "./MessageContext";
import { apiFetch } from "@/lib/api";

interface AnalyticsContextType {
  analytics: MessageAnalytics;
  refreshAnalytics: () => Promise<void>;
  isLoading: boolean;
}

const AnalyticsContext = createContext<AnalyticsContextType | undefined>(undefined);

export const AnalyticsProvider = ({ children }: { children: React.ReactNode }) => {
  const [analytics, setAnalytics] = useState<MessageAnalytics>({
    totalSent: 0,
    totalDelivered: 0,
    totalRead: 0,
    totalFailed: 0,
    deliveryRate: 0,
    readRate: 0,
    dailyStats: [],
  });
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const { isAuthenticated } = useAuth();
  const { messages } = useMessages();

  const refreshAnalytics = useCallback(async () => {
    setIsLoading(true);
    try {
      if (isAuthenticated) {
        const res = await apiFetch<{
          success: boolean;
          summary: {
            outboundCount: number;
            deliveredCount: number;
            readCount: number;
            deliveryRate: number;
          };
          dailyStats: Array<{ _id: { date: string; direction: string }; count: number }>;
        }>("/api/auth/analytics");

        if (res?.success && res.summary) {
          const dailyMap: Record<string, DailyStats> = {};
          for (const item of res.dailyStats || []) {
            const date = item._id.date;
            if (!dailyMap[date]) {
              dailyMap[date] = { date, sent: 0, delivered: 0, read: 0, failed: 0 };
            }
            if (item._id.direction === "outbound") {
              dailyMap[date].sent += item.count;
              dailyMap[date].delivered += item.count;
            }
          }

          const totalSent = res.summary.outboundCount || 0;
          const totalDelivered = res.summary.deliveredCount || 0;
          const totalRead = res.summary.readCount || 0;

          setAnalytics({
            totalSent,
            totalDelivered,
            totalRead,
            totalFailed: Math.max(0, totalSent - totalDelivered),
            deliveryRate: res.summary.deliveryRate || 0,
            readRate: totalDelivered > 0 ? Math.round((totalRead / totalDelivered) * 1000) / 10 : 0,
            dailyStats: Object.values(dailyMap).sort((a, b) => a.date.localeCompare(b.date)),
          });
          return;
        }
      }

      const allMessages = Object.values(messages).flat();
      const totalSent = allMessages.filter((m) => m.direction === "outbound").length;
      const totalDelivered = allMessages.filter(
        (m) => m.status === "delivered" || m.status === "read"
      ).length;
      const totalRead = allMessages.filter((m) => m.status === "read").length;
      const totalFailed = allMessages.filter((m) => m.status === "failed").length;

      setAnalytics({
        totalSent,
        totalDelivered,
        totalRead,
        totalFailed,
        deliveryRate: totalSent > 0 ? (totalDelivered / totalSent) * 100 : 0,
        readRate: totalDelivered > 0 ? (totalRead / totalDelivered) * 100 : 0,
        dailyStats: [],
      });
    } catch (error) {
      console.error("Error fetching analytics:", error);
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated, messages]);

  useEffect(() => {
    if (isAuthenticated) {
      refreshAnalytics();
    }
  }, [isAuthenticated, refreshAnalytics]);

  return (
    <AnalyticsContext.Provider
      value={{
        analytics,
        refreshAnalytics,
        isLoading,
      }}
    >
      {children}
    </AnalyticsContext.Provider>
  );
};

export const useAnalytics = () => {
  const context = useContext(AnalyticsContext);
  if (context === undefined) {
    throw new Error("useAnalytics must be used within an AnalyticsProvider");
  }
  return context;
};
