"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Bell,
  Check,
  CheckCheck,
  Loader2,
  MailOpen,
  MessageSquare,
  Search,
  Settings,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { useToast } from "@/hooks/use-toast";
import {
  PageContainer,
  PageHeader,
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/layout/PagePrimitives";
import { createAuthenticatedSocket } from "@/lib/socket";
import {
  deleteWorkspaceNotification,
  fetchNotificationPreferences,
  fetchWorkspaceNotifications,
  markAllWorkspaceNotificationsRead,
  markNotificationReadStatus,
  updateNotificationPreferences,
  type NotificationPreferencesState,
  type WorkspaceNotificationItem,
} from "@/lib/reports-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export default function NotificationsPage() {
  const { user } = useAuth();
  const { activeWorkspace, activeWorkspaceId } = useWorkspace();
  const { toast } = useToast();

  const [notifications, setNotifications] = useState<WorkspaceNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [tab, setTab] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [prefsOpen, setPrefsOpen] = useState(false);
  const [prefs, setPrefs] = useState<NotificationPreferencesState>({
    inAppMessages: true,
    inAppTemplates: true,
    inAppAccounts: true,
    inAppCampaigns: true,
    inAppSystem: true,
  });

  const loadNotifications = useCallback(async () => {
    if (!activeWorkspace) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchWorkspaceNotifications({ tab, search });
      setNotifications(Array.isArray(res?.notifications) ? res.notifications : []);
      setUnreadCount(Number(res?.unreadCount || 0));
    } catch (err: any) {
      setError(err?.message || "Failed to load notifications.");
    } finally {
      setLoading(false);
    }
  }, [activeWorkspace, tab, search]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    const userId = user?.id;
    if (!activeWorkspaceId || !userId) return;
    const socket = createAuthenticatedSocket(String(userId), {
      workspaceId: activeWorkspaceId,
    });

    const handleCreated = (payload: any) => {
      if (payload?.workspaceId && String(payload.workspaceId) !== String(activeWorkspaceId)) {
        return;
      }
      void loadNotifications();
    };

    socket.on("notificationCreated", handleCreated);
    return () => {
      socket.off("notificationCreated", handleCreated);
      socket.disconnect();
    };
  }, [activeWorkspaceId, user, loadNotifications]);

  const handleToggleRead = async (item: WorkspaceNotificationItem) => {
    try {
      const res = await markNotificationReadStatus(item._id, !item.read);
      setNotifications((prev) =>
        prev.map((n) => (n._id === item._id ? { ...n, read: !item.read } : n)),
      );
      setUnreadCount(res.unreadCount);
    } catch (err: any) {
      toast({
        title: "Update failed",
        description: err?.message || "Could not update notification status.",
        variant: "destructive",
      });
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllWorkspaceNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
      toast({ title: "All notifications marked as read" });
    } catch (err: any) {
      toast({
        title: "Action failed",
        description: err?.message || "Could not mark all notifications as read.",
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await deleteWorkspaceNotification(id);
      setNotifications((prev) => prev.filter((n) => n._id !== id));
      setUnreadCount(res.unreadCount);
    } catch (err: any) {
      toast({
        title: "Delete failed",
        description: err?.message || "Could not delete notification.",
        variant: "destructive",
      });
    }
  };

  const openPreferences = async () => {
    setPrefsOpen(true);
    try {
      const res = await fetchNotificationPreferences();
      if (res?.preferences) setPrefs(res.preferences);
    } catch {
      // Keep defaults
    }
  };

  const handlePrefChange = async (key: keyof NotificationPreferencesState, val: boolean) => {
    const next = { ...prefs, [key]: val };
    setPrefs(next);
    try {
      await updateNotificationPreferences({ [key]: val });
    } catch {
      toast({
        title: "Could not save preference",
        variant: "destructive",
      });
    }
  };

  return (
    <PageContainer>
      <PageHeader
        title="Notifications"
        badge={
          unreadCount > 0 ? (
            <Badge className="bg-[#00875A] text-white">{unreadCount} unread</Badge>
          ) : null
        }
        description={
          <>
            Real-time operational alerts for{" "}
            <span className="font-medium text-foreground">
              {activeWorkspace?.name || "your workspace"}
            </span>
            .
          </>
        }
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => void openPreferences()}>
              <Settings className="mr-1.5 h-4 w-4" />
              Preferences
            </Button>
            {unreadCount > 0 && (
              <Button
                size="sm"
                onClick={() => void handleMarkAllRead()}
                className="bg-[#00875A] text-white hover:bg-[#064E3B]"
              >
                <CheckCheck className="mr-1.5 h-4 w-4" />
                Mark all read
              </Button>
            )}
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="unread">Unread ({unreadCount})</TabsTrigger>
            <TabsTrigger value="messages">Messages</TabsTrigger>
            <TabsTrigger value="system">Templates &amp; Accounts</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="relative w-64">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notifications..."
            className="pl-8"
          />
        </div>
      </div>

      {error && (
        <ErrorState
          title="Unable to load notifications"
          message={error}
          onRetry={() => void loadNotifications()}
        />
      )}

      {loading ? (
        <LoadingState label="Loading workspace notifications..." />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-5 w-5" />}
          title="You are all caught up"
          description="New template approvals, account quality alerts, and operational events will appear here."
        />
      ) : (
        <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {notifications.map((item) => (
            <div
              key={item._id}
              className={`flex flex-wrap items-start justify-between gap-3 p-4 ${
                item.read ? "bg-card" : "bg-emerald-500/5"
              }`}
            >
              <div className="flex min-w-0 items-start gap-3">
                <div className="mt-0.5 rounded-lg bg-[#F1F5F9] p-2 text-[#00875A]">
                  {item.type === "message" ? (
                    <MessageSquare className="h-4 w-4" />
                  ) : item.type === "account" ? (
                    <ShieldAlert className="h-4 w-4 text-amber-600" />
                  ) : (
                    <Bell className="h-4 w-4" />
                  )}
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[#0F172A]">{item.title}</span>
                    {!item.read && (
                      <span className="h-2 w-2 rounded-full bg-[#00875A]" aria-label="Unread" />
                    )}
                    <Badge variant="outline" className="text-[10px] capitalize">
                      {item.type}
                    </Badge>
                  </div>
                  {item.description && (
                    <p className="text-xs text-[#475569]">{item.description}</p>
                  )}
                  <div className="flex items-center gap-3 text-[11px] text-[#64748B]">
                    <span>{new Date(item.createdAt).toLocaleString()}</span>
                    {item.actionUrl && (
                      <Link
                        href={item.actionUrl}
                        className="font-medium text-[#00875A] hover:underline"
                      >
                        View details →
                      </Link>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => void handleToggleRead(item)}
                  title={item.read ? "Mark as unread" : "Mark as read"}
                  className="h-8 text-xs"
                >
                  {item.read ? (
                    <>
                      <MailOpen className="mr-1 h-3.5 w-3.5" />
                      Unread
                    </>
                  ) : (
                    <>
                      <Check className="mr-1 h-3.5 w-3.5" />
                      Mark read
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => void handleDelete(item._id)}
                  className="h-8 w-8 text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={prefsOpen} onOpenChange={setPrefsOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Notification Preferences</DialogTitle>
            <DialogDescription>
              Choose which operational alerts are saved in your workspace notification center.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {[
              { key: "inAppTemplates", label: "Template approvals & rejections" },
              { key: "inAppAccounts", label: "WhatsApp account & quality alerts" },
              { key: "inAppMessages", label: "Inbound conversation alerts" },
              { key: "inAppCampaigns", label: "Campaign & broadcast summaries" },
              { key: "inAppSystem", label: "System & workspace updates" },
            ].map((item) => {
              const k = item.key as keyof NotificationPreferencesState;
              return (
                <div key={k} className="flex items-center justify-between gap-4">
                  <Label htmlFor={`pref-${k}`} className="text-sm font-normal text-[#0F172A]">
                    {item.label}
                  </Label>
                  <Switch
                    id={`pref-${k}`}
                    checked={prefs[k]}
                    onCheckedChange={(checked) => void handlePrefChange(k, checked)}
                  />
                </div>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
