"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { type Socket } from "socket.io-client";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  FileText,
  Info,
  Loader2,
  MessageSquare,
  MessageSquareQuote,
  PanelRight,
  Plus,
  RefreshCw,
  Reply,
  Search,
  Send,
  ShieldAlert,
  Smile,
  Users,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import EmojiPicker from "@/components/ui/emoji-picker";
import { CustomerDetailsPane } from "@/components/inbox/CustomerDetailsPane";
import { useAuth } from "@/contexts/AuthContext";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import {
  fetchSavedReplies,
  fetchWorkspacePresence,
  fetchWorkspaceTeams,
  type AgentPresenceSummary,
  type SavedReplySummary,
  type TeamSummary,
} from "@/lib/enterprise-api";
import { useWhatsAppTemplates } from "@/hooks/api/getTemplate";
import useSendWhatsAppMessage from "@/hooks/api/useSendWhatsAppMessage ";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { createAuthenticatedSocket } from "@/lib/socket";
import {
  getMessageDeliveryInfo,
  isMessagingWindowOpenFromMessages,
} from "@/lib/whatsapp-accounts";
import {
  type InboxMessage,
  type InboxNote,
  type InboxThreadSummary,
  type WorkspaceMemberItem,
  deduplicateMessages,
  fetchInboxThreadDetail,
  fetchInboxThreads,
  fetchWorkspaceMembersList,
  markThreadRead,
  retryInboxMessage,
} from "@/lib/inbox-api";

function ConversationsInner() {
  const searchParams = useSearchParams();
  const initialPhoneParam = searchParams?.get("phone") || null;

  const { user } = useAuth();
  const {
    activeWorkspaceId,
    workspaceEpoch,
    whatsappAccounts,
    selectedPhoneNumberId,
    setSelectedPhoneNumberId,
    canWrite,
  } = useWorkspace();
  const { toast } = useToast();

  const userId = user?.id || null;

  // Thread list state
  const [threads, setThreads] = useState<InboxThreadSummary[]>([]);
  const [threadsLoading, setThreadsLoading] = useState(true);
  const [loadingMoreThreads, setLoadingMoreThreads] = useState(false);
  const [threadPage, setThreadPage] = useState(1);
  const [threadHasMore, setThreadHasMore] = useState(false);
  const [threadsError, setThreadsError] = useState<string | null>(null);
  const [statusTab, setStatusTab] = useState("all");
  const [assignmentFilter, setAssignmentFilter] = useState("all");
  const [teamFilter, setTeamFilter] = useState("all");
  const [teams, setTeams] = useState<TeamSummary[]>([]);
  const [agentPresence, setAgentPresence] = useState<AgentPresenceSummary[]>([]);
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [members, setMembers] = useState<WorkspaceMemberItem[]>([]);

  // Active thread state
  const [selectedPhone, setSelectedPhone] = useState<string | null>(initialPhoneParam);
  const [mobileView, setMobileView] = useState<"list" | "chat">(
    initialPhoneParam ? "chat" : "list"
  );
  const [detailsSheetOpen, setDetailsSheetOpen] = useState(false);
  const [messages, setMessages] = useState<InboxMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messagesError, setMessagesError] = useState<string | null>(null);
  const [msgPage, setMsgPage] = useState(1);
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [activeContact, setActiveContact] = useState<
    (InboxThreadSummary["contact"] & { notes?: string; phone?: string }) | null
  >(null);
  const [threadMeta, setThreadMeta] = useState<{
    status: "open" | "resolved";
    assignedTo: string | null;
    sla?: InboxThreadSummary["sla"];
    internalNotes: InboxNote[];
  }>({ status: "open", assignedTo: null, sla: null, internalNotes: [] });

  // Composer state
  const [composerText, setComposerText] = useState("");
  const [replyTo, setReplyTo] = useState<InboxMessage | null>(null);
  const [showEmoji, setShowEmoji] = useState(false);
  const [showSavedReplies, setShowSavedReplies] = useState(false);
  const [savedReplies, setSavedReplies] = useState<SavedReplySummary[]>([]);
  const [templateDialogOpen, setTemplateDialogOpen] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  useEffect(() => {
    if (!activeWorkspaceId) {
      setSavedReplies([]);
      setTeams([]);
      setAgentPresence([]);
      return;
    }
    let cancelled = false;
    Promise.all([
      fetchSavedReplies(activeWorkspaceId).catch(() => []),
      fetchWorkspaceTeams(activeWorkspaceId).catch(() => []),
      fetchWorkspacePresence(activeWorkspaceId).catch(() => []),
    ]).then(([replies, teamList, presenceList]) => {
      if (cancelled) return;
      setSavedReplies(replies);
      setTeams(teamList);
      setAgentPresence(presenceList);
    });
    return () => {
      cancelled = true;
    };
  }, [activeWorkspaceId, workspaceEpoch]);

  // New chat modal
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [newChatPhone, setNewChatPhone] = useState("");
  const [newChatName, setNewChatName] = useState("");

  // Socket status
  const [socketConnected, setSocketConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const selectedPhoneRef = useRef<string | null>(selectedPhone);
  selectedPhoneRef.current = selectedPhone;
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { data: whatsappTemplates } = useWhatsAppTemplates();
  const { mutate: sendTextMutate, isPending: sendingText } = useSendWhatsAppMessage();
  const [sendingTemplate, setSendingTemplate] = useState(false);

  const approvedTemplates = useMemo(() => {
    const raw = Array.isArray(whatsappTemplates?.data) ? whatsappTemplates.data : [];
    return raw.filter(
      (t: { status?: string }) =>
        !t.status || t.status.toUpperCase() === "APPROVED"
    );
  }, [whatsappTemplates]);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setSearchQuery(searchInput), 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadThreads = useCallback(async (pageNum = 1, append = false) => {
    if (!userId) {
      setThreadsLoading(false);
      return;
    }
    if (append) {
      setLoadingMoreThreads(true);
    } else {
      setThreadsLoading(true);
    }
    setThreadsError(null);
    try {
      const res = await fetchInboxThreads({
        status: statusTab,
        assignment: assignmentFilter === "unread" ? "all" : assignmentFilter,
        teamId: teamFilter,
        unreadOnly: assignmentFilter === "unread",
        search: searchQuery,
        page: pageNum,
        limit: 50,
      });
      const incoming = Array.isArray(res.threads) ? res.threads : [];
      setThreads((prev) => {
        if (!append) return incoming;
        const seen = new Set(prev.map((t) => t.phoneNumber));
        return [...prev, ...incoming.filter((t) => !seen.has(t.phoneNumber))];
      });
      setThreadPage(pageNum);
      setThreadHasMore(Boolean(res.pagination?.hasMore));
    } catch (err: unknown) {
      setThreadsError(err instanceof Error ? err.message : "Failed to load conversations");
    } finally {
      setThreadsLoading(false);
      setLoadingMoreThreads(false);
    }
  }, [userId, statusTab, assignmentFilter, teamFilter, searchQuery]);

  const loadThreadDetail = useCallback(
    async (phone: string, pageNum = 1, appendOlder = false) => {
      if (!userId || !phone) return;
      if (!appendOlder) setMessagesLoading(true);
      setMessagesError(null);
      try {
        const res = await fetchInboxThreadDetail(phone, pageNum, 50);
        setActiveContact(res.contact || null);
        setThreadMeta({
          status: res.thread?.status || "open",
          assignedTo: res.thread?.assignedTo ? String(res.thread.assignedTo) : null,
          sla: res.thread?.sla || null,
          internalNotes: Array.isArray(res.thread?.internalNotes)
            ? res.thread.internalNotes
            : [],
        });
        setHasMoreMessages(Boolean(res.pagination?.hasMore));
        setMsgPage(pageNum);
        const incoming = Array.isArray(res.messages) ? res.messages : [];
        setMessages((prev) =>
          appendOlder
            ? deduplicateMessages([...incoming, ...prev])
            : deduplicateMessages(incoming)
        );
      } catch (err: unknown) {
        setMessagesError(
          err instanceof Error ? err.message : "Failed to load conversation messages"
        );
      } finally {
        setMessagesLoading(false);
      }
    },
    [userId]
  );

  // Load threads & workspace members on workspace change
  useEffect(() => {
    void loadThreads();
  }, [loadThreads, activeWorkspaceId, workspaceEpoch]);

  useEffect(() => {
    if (!activeWorkspaceId) return;
    void fetchWorkspaceMembersList(activeWorkspaceId).then(setMembers);
  }, [activeWorkspaceId, workspaceEpoch]);

  useEffect(() => {
    if (selectedPhone) {
      void loadThreadDetail(selectedPhone, 1, false);
      if (canWrite) {
        void markThreadRead(selectedPhone)
          .then(() =>
            setThreads((prev) =>
              prev.map((t) =>
                t.phoneNumber === selectedPhone
                  ? { ...t, unread: false, unreadCount: 0 }
                  : t
              )
            )
          )
          .catch(() => {});
      }
    } else {
      setMessages([]);
      setActiveContact(null);
    }
  }, [selectedPhone, activeWorkspaceId, workspaceEpoch, canWrite, loadThreadDetail]);

  useEffect(() => {
    if (msgPage === 1) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, msgPage]);

  // Workspace-scoped Socket.IO with deduplication, status updates, and reconnect sync
  useEffect(() => {
    if (!userId) return;
    const socket = createAuthenticatedSocket(userId, {
      workspaceId: activeWorkspaceId,
      onSessionExpired: () => {
        if (typeof window !== "undefined") {
          window.location.assign("/login?error=expired_session");
        }
      },
    });
    socketRef.current = socket;

    socket.on("connect", () => {
      setSocketConnected(true);
      void loadThreads();
      if (selectedPhoneRef.current) {
        void loadThreadDetail(selectedPhoneRef.current, 1, false);
      }
    });

    socket.on("disconnect", () => {
      setSocketConnected(false);
    });

    socket.on("newMessage", (msg: InboxMessage) => {
      void loadThreads();
      if (selectedPhoneRef.current && msg.phoneNumber === selectedPhoneRef.current) {
        setMessages((prev) => deduplicateMessages([...prev, msg]));
      }
    });

    socket.on(
      "messageStatus",
      (evt: { messageId?: string; status?: string; errorMessage?: string }) => {
        if (!evt?.messageId) return;
        setMessages((prev) =>
          prev.map((m) =>
            m.messageId === evt.messageId || m._id === evt.messageId
              ? {
                  ...m,
                  deliveryStatus: evt.status || m.deliveryStatus,
                  ...(evt.errorMessage ? { errorMessage: evt.errorMessage } : {}),
                }
              : m
          )
        );
      }
    );

    socket.on(
      "threadUpdated",
      (evt: {
        phoneNumber?: string;
        thread?: {
          status?: "open" | "resolved";
          assignedTo?: string | null;
          internalNotes?: InboxNote[];
        };
      }) => {
        void loadThreads();
        if (evt?.phoneNumber && evt.phoneNumber === selectedPhoneRef.current && evt.thread) {
          setThreadMeta({
            status: evt.thread.status || "open",
            assignedTo: evt.thread.assignedTo ? String(evt.thread.assignedTo) : null,
            internalNotes: Array.isArray(evt.thread.internalNotes)
              ? evt.thread.internalNotes
              : [],
          });
        }
      }
    );

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setSocketConnected(false);
    };
  }, [userId, activeWorkspaceId, loadThreads, loadThreadDetail]);

  const isWindowOpen = useMemo(
    () => isMessagingWindowOpenFromMessages(messages),
    [messages]
  );
  const isOptedOut = activeContact?.whatsappOptIn?.status === "opted_out";

  const handleSendText = (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = composerText.trim();
    if (!selectedPhone || !text || !canWrite || sendingText || isOptedOut || !isWindowOpen) {
      return;
    }

    const clientMessageId = `cid-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const optimistic: InboxMessage = {
      clientMessageId,
      phoneNumber: selectedPhone,
      message: text,
      messageType: "text",
      direction: "outbound",
      deliveryStatus: "sent",
      replyToMessageId: replyTo?.messageId || undefined,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => deduplicateMessages([...prev, optimistic]));
    setComposerText("");
    const currentReply = replyTo;
    setReplyTo(null);

    sendTextMutate(
      {
        userId: userId || "",
        contacts: [{ phoneNumber: selectedPhone, name: activeContact?.name || selectedPhone }],
        message: text,
        ...(selectedPhoneNumberId ? { phoneNumberId: selectedPhoneNumberId } : {}),
        ...(currentReply?.messageId ? { replyToMessageId: currentReply.messageId } : {}),
        clientMessageId,
      } as never,
      {
        onSuccess: () => {
          void loadThreads();
        },
        onError: (err: unknown) => {
          const msg = err instanceof Error ? err.message : "Failed to send message";
          setMessages((prev) =>
            prev.map((m) =>
              m.clientMessageId === clientMessageId
                ? { ...m, deliveryStatus: "failed", errorMessage: msg }
                : m
            )
          );
          toast({ title: "Send failed", description: msg, variant: "destructive" });
        },
      }
    );
  };

  const handleSendTemplate = async (tpl: {
    name: string;
    language?: string;
    components?: Array<{ type?: string; text?: string }>;
  }) => {
    if (!selectedPhone || !canWrite || isOptedOut || sendingTemplate) return;
    setSendingTemplate(true);
    try {
      await apiFetch("/api/auth/send-template", {
        method: "POST",
        body: JSON.stringify({
          userId: userId || "",
          numbers: [selectedPhone],
          templateName: tpl.name,
          languageCode: tpl.language || "en_US",
          ...(selectedPhoneNumberId ? { phoneNumberId: selectedPhoneNumberId } : {}),
        }),
      });
      setTemplateDialogOpen(false);
      toast({ title: "Template sent", description: `Sent "${tpl.name}".` });
      await loadThreadDetail(selectedPhone, 1, false);
      await loadThreads();
    } catch (err: unknown) {
      toast({
        title: "Template send failed",
        description: err instanceof Error ? err.message : "Could not send template",
        variant: "destructive",
      });
    } finally {
      setSendingTemplate(false);
    }
  };

  const handleRetryMessage = async (msg: InboxMessage) => {
    if (!msg._id || retryingId || !canWrite) return;
    setRetryingId(msg._id);
    try {
      const res = await retryInboxMessage(msg._id);
      setMessages((prev) =>
        deduplicateMessages([
          ...prev.filter((m) => m._id !== msg._id),
          res.message,
        ])
      );
      toast({ title: "Message retried" });
      void loadThreads();
    } catch (err: unknown) {
      toast({
        title: "Retry failed",
        description: err instanceof Error ? err.message : "Could not retry message",
        variant: "destructive",
      });
    } finally {
      setRetryingId(null);
    }
  };

  const handleStartNewChat = (e: React.FormEvent) => {
    e.preventDefault();
    const phone = newChatPhone.trim();
    if (!phone) return;
    setSelectedPhone(phone);
    setMobileView("chat");
    setNewChatOpen(false);
    setNewChatPhone("");
    setNewChatName("");
  };

  const selectedThread = threads.find((t) => t.phoneNumber === selectedPhone) || null;
  const threadTitle = activeContact?.name || selectedThread?.name || selectedPhone || "";

  return (
    <div className="flex h-[calc(100vh-3.5rem)] md:h-screen w-full overflow-hidden bg-background">
      {/* Pane 1: Conversation List */}
      <aside
        className={`${
          mobileView === "list" ? "flex" : "hidden"
        } md:flex w-full md:w-[320px] shrink-0 flex-col border-r bg-background`}
      >
        <div className="p-4 border-b space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight">Team Inbox</h1>
              <Badge
                variant="outline"
                className={`text-[10px] gap-1 ${
                  socketConnected
                    ? "border-emerald-300 text-emerald-700"
                    : "border-amber-300 text-amber-700"
                }`}
              >
                {socketConnected ? (
                  <>
                    <Wifi className="h-3 w-3" /> Live
                  </>
                ) : (
                  <>
                    <WifiOff className="h-3 w-3" /> Syncing
                  </>
                )}
              </Badge>
            </div>
            {canWrite && (
              <Button
                size="sm"
                onClick={() => setNewChatOpen(true)}
                className="h-8 bg-[#00875A] hover:bg-[#064E3B]"
              >
                <Plus className="mr-1 h-3.5 w-3.5" /> New
              </Button>
            )}
          </div>

          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search name, phone, message..."
              className="pl-8 h-9 text-sm"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>

          <div className="flex items-center gap-2">
            <Tabs value={statusTab} onValueChange={setStatusTab} className="flex-1">
              <TabsList className="w-full h-8">
                <TabsTrigger value="all" className="flex-1 text-xs h-7">All</TabsTrigger>
                <TabsTrigger value="open" className="flex-1 text-xs h-7">Open</TabsTrigger>
                <TabsTrigger value="resolved" className="flex-1 text-xs h-7">Resolved</TabsTrigger>
              </TabsList>
            </Tabs>
            <Select value={assignmentFilter} onValueChange={setAssignmentFilter}>
              <SelectTrigger className="w-[110px] h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Everyone</SelectItem>
                <SelectItem value="mine">Assigned to me</SelectItem>
                <SelectItem value="unassigned">Unassigned</SelectItem>
                <SelectItem value="unread">Unread only</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {teams.length > 0 && (
            <Select value={teamFilter} onValueChange={setTeamFilter}>
              <SelectTrigger className="h-8 w-full text-xs">
                <SelectValue placeholder="All teams" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All team queues</SelectItem>
                {teams.map((t) => (
                  <SelectItem key={t._id} value={t._id}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {threadsLoading ? (
            Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-16 rounded-lg bg-muted animate-pulse" />
            ))
          ) : threadsError ? (
            <div className="p-4 text-center space-y-2">
              <p className="text-xs text-destructive">{threadsError}</p>
              <Button size="sm" variant="outline" onClick={() => void loadThreads()}>
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Retry
              </Button>
            </div>
          ) : threads.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 px-4 text-center space-y-2">
              <MessageSquare className="h-8 w-8 text-muted-foreground" />
              <p className="text-sm font-medium">No conversations found</p>
              <p className="text-xs text-muted-foreground">
                Incoming customer messages and outbound templates appear here.
              </p>
            </div>
          ) : (
            threads.map((t) => {
              const isSelected = selectedPhone === t.phoneNumber;
              return (
                <button
                  key={t.phoneNumber}
                  type="button"
                  onClick={() => {
                    setSelectedPhone(t.phoneNumber);
                    setMobileView("chat");
                  }}
                  className={`w-full text-left flex items-start gap-3 rounded-xl p-3 transition-colors ${
                    isSelected
                      ? "bg-[#00875A]/10 border border-[#00875A]/20"
                      : "hover:bg-muted/60"
                  }`}
                >
                  <Avatar className="h-9 w-9 shrink-0">
                    <AvatarFallback className="bg-[#00875A]/10 text-[#00875A] text-xs font-semibold">
                      {t.name.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-sm font-semibold truncate">{t.name}</span>
                      <span className="text-[10px] text-muted-foreground shrink-0">
                        {new Date(t.lastTimestamp).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground truncate mt-0.5">
                      {t.lastMessage || "No messages"}
                    </p>
                    <div className="flex items-center gap-1.5 mt-1.5">
                      {t.status === "resolved" && (
                        <Badge variant="secondary" className="text-[10px] h-4 px-1.5">
                          Resolved
                        </Badge>
                      )}
                      {t.assignedTo && (
                        <Badge variant="outline" className="text-[10px] h-4 px-1.5">
                          <Users className="mr-0.5 h-2.5 w-2.5" /> Assigned
                        </Badge>
                      )}
                      {(t as unknown as { slaBreached?: boolean }).slaBreached && (
                        <Badge variant="destructive" className="text-[10px] h-4 px-1.5">
                          SLA Breached
                        </Badge>
                      )}
                      {t.unreadCount > 0 && (
                        <Badge className="ml-auto bg-[#00875A] text-[10px] h-4 px-1.5">
                          {t.unreadCount}
                        </Badge>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
          {!threadsLoading && !threadsError && threadHasMore && (
            <div className="pt-2 pb-1 flex justify-center">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="w-full text-xs"
                disabled={loadingMoreThreads}
                onClick={() => void loadThreads(threadPage + 1, true)}
              >
                {loadingMoreThreads ? (
                  <>
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> Loading...
                  </>
                ) : (
                  "Load more conversations"
                )}
              </Button>
            </div>
          )}
        </div>
      </aside>

      {/* Pane 2: Active Message Thread */}
      <section
        className={`${
          mobileView === "chat" ? "flex" : "hidden"
        } md:flex flex-1 flex-col min-w-0 bg-[#F8FAFC]`}
      >
        {selectedPhone ? (
          <>
            {/* Thread Header */}
            <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b bg-background px-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <Button
                  variant="ghost"
                  size="icon"
                  className="md:hidden shrink-0"
                  aria-label="Back to conversations"
                  onClick={() => setMobileView("list")}
                >
                  <ArrowLeft className="h-4 w-4" />
                </Button>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-semibold truncate">{threadTitle}</h2>
                    <Badge
                      variant={threadMeta.status === "resolved" ? "secondary" : "outline"}
                      className="text-[10px] capitalize"
                    >
                      {threadMeta.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground truncate">{selectedPhone}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {whatsappAccounts.length > 0 && (
                  <Select
                    value={selectedPhoneNumberId || whatsappAccounts[0].phoneNumberId}
                    onValueChange={setSelectedPhoneNumberId}
                  >
                    <SelectTrigger className="hidden sm:flex h-8 w-[190px] text-xs">
                      <SelectValue placeholder="Sender number" />
                    </SelectTrigger>
                    <SelectContent>
                      {whatsappAccounts.map((acc) => (
                        <SelectItem key={acc.phoneNumberId} value={acc.phoneNumberId}>
                          {acc.displayPhoneNumber || acc.phoneNumberId}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  className="xl:hidden h-8"
                  onClick={() => setDetailsSheetOpen(true)}
                >
                  <PanelRight className="mr-1 h-3.5 w-3.5" /> Details
                </Button>
              </div>
            </header>

            {/* Messages Thread */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {hasMoreMessages && (
                <div className="flex justify-center">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void loadThreadDetail(selectedPhone, msgPage + 1, true)}
                  >
                    Load older messages
                  </Button>
                </div>
              )}

              {messagesLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-[#00875A]" />
                </div>
              ) : messagesError ? (
                <div className="flex flex-col items-center justify-center py-12 gap-2">
                  <p className="text-sm text-destructive">{messagesError}</p>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void loadThreadDetail(selectedPhone, 1, false)}
                  >
                    <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Retry
                  </Button>
                </div>
              ) : messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center space-y-2">
                  <MessageSquare className="h-8 w-8 text-muted-foreground" />
                  <p className="text-sm font-medium">No messages in this thread yet</p>
                  <p className="text-xs text-muted-foreground">
                    Send an approved WhatsApp template to initiate the conversation.
                  </p>
                </div>
              ) : (
                messages.map((m, idx) => {
                  const isOut = m.direction === "outbound";
                  const delivery = getMessageDeliveryInfo(m);
                  return (
                    <div
                      key={m._id || m.clientMessageId || `${m.timestamp}-${idx}`}
                      className={`flex flex-col ${isOut ? "items-end" : "items-start"}`}
                    >
                      <div
                        className={`group relative max-w-[80%] sm:max-w-[70%] rounded-2xl px-3.5 py-2.5 text-sm shadow-xs ${
                          isOut
                            ? "bg-[#00875A] text-white rounded-br-sm"
                            : "bg-card border text-foreground rounded-bl-sm"
                        }`}
                      >
                        {m.replyToMessageId && (
                          <div
                            className={`mb-1.5 rounded px-2 py-1 text-[11px] border-l-2 ${
                              isOut
                                ? "bg-white/10 border-white/60 text-white/90"
                                : "bg-muted border-[#00875A] text-muted-foreground"
                            }`}
                          >
                            Replying to message
                          </div>
                        )}
                        <p className="whitespace-pre-wrap break-words">{m.message}</p>
                        <div
                          className={`mt-1 flex items-center justify-end gap-1.5 text-[10px] ${
                            isOut ? "text-emerald-100" : "text-muted-foreground"
                          }`}
                        >
                          <span>
                            {new Date(m.timestamp).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                          {isOut && (
                            <span
                              className={`inline-flex items-center gap-0.5 capitalize ${
                                delivery.isFailed
                                  ? "text-rose-200 font-semibold"
                                  : ""
                              }`}
                            >
                              {delivery.isRead || delivery.isDelivered ? (
                                <CheckCircle2 className="h-3 w-3" />
                              ) : delivery.isFailed ? (
                                <AlertCircle className="h-3 w-3" />
                              ) : (
                                <Check className="h-3 w-3" />
                              )}
                              {delivery.status}
                            </span>
                          )}
                          {m.messageId && (
                            <button
                              type="button"
                              aria-label="Reply to message"
                              onClick={() => setReplyTo(m)}
                              className="opacity-0 group-hover:opacity-100 transition-opacity ml-1"
                            >
                              <Reply className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                      {isOut && m.deliveryStatus === "failed" && m._id && canWrite && (
                        <div className="mt-1 flex items-center gap-2 text-xs text-rose-700">
                          <span>{m.errorMessage || "Delivery failed"}</span>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-6 text-[11px] px-2"
                            disabled={retryingId === m._id}
                            onClick={() => void handleRetryMessage(m)}
                          >
                            {retryingId === m._id ? (
                              <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                            ) : (
                              <RefreshCw className="mr-1 h-3 w-3" />
                            )}
                            Retry
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Policy & Window Banners */}
            <div className="bg-background border-t">
              {isOptedOut ? (
                <div className="flex items-center gap-2 bg-rose-50 px-4 py-2 text-xs text-rose-800 border-b border-rose-200">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <span>
                    This contact has opted out of WhatsApp messages. Outbound messaging is blocked.
                  </span>
                </div>
              ) : !isWindowOpen ? (
                <div className="flex items-center justify-between gap-2 bg-amber-50 px-4 py-2 text-xs text-amber-900 border-b border-amber-200">
                  <span className="flex items-center gap-1.5">
                    <Info className="h-4 w-4 shrink-0" />
                    24-hour customer service window is closed. Send an approved template message.
                  </span>
                  {canWrite && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs bg-background"
                      onClick={() => setTemplateDialogOpen(true)}
                    >
                      <FileText className="mr-1 h-3 w-3" /> Choose Template
                    </Button>
                  )}
                </div>
              ) : null}

              {replyTo && (
                <div className="flex items-center justify-between bg-muted/40 px-4 py-1.5 text-xs border-b">
                  <span className="truncate text-muted-foreground">
                    Replying to: <strong>{replyTo.message}</strong>
                  </span>
                  <button type="button" onClick={() => setReplyTo(null)}>
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* Composer */}
              {canWrite ? (
                <form
                  onSubmit={handleSendText}
                  className="p-3 flex items-center gap-2 relative"
                >
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label="Insert emoji"
                    onClick={() => setShowEmoji((v) => !v)}
                  >
                    <Smile className="h-4 w-4" />
                  </Button>
                  {showEmoji && (
                    <div className="absolute bottom-14 left-3 z-30">
                      <EmojiPicker
                        onEmojiSelect={(emoji: string) => {
                          setComposerText((t) => `${t}${emoji}`);
                          setShowEmoji(false);
                        }}
                      />
                    </div>
                  )}
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label="Send template"
                    disabled={isOptedOut}
                    onClick={() => setTemplateDialogOpen(true)}
                  >
                    <FileText className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label="Insert saved reply"
                    disabled={isOptedOut || !isWindowOpen}
                    onClick={() => setShowSavedReplies((v) => !v)}
                  >
                    <MessageSquareQuote className="h-4 w-4" />
                  </Button>
                  {showSavedReplies && (
                    <div className="absolute bottom-14 left-12 z-30 w-72 rounded-xl border border-border bg-popover p-2 shadow-lg">
                      <div className="mb-1.5 flex items-center justify-between px-1.5 text-xs font-semibold text-muted-foreground">
                        <span>Saved replies</span>
                        <button type="button" onClick={() => setShowSavedReplies(false)}>
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {savedReplies.length === 0 ? (
                        <p className="px-2 py-3 text-xs text-muted-foreground">
                          No saved replies yet. Create them in Workspace Settings.
                        </p>
                      ) : (
                        <div className="max-h-52 space-y-1 overflow-y-auto">
                          {savedReplies.map((sr) => (
                            <button
                              key={sr._id}
                              type="button"
                              onClick={() => {
                                setComposerText((prev) => (prev ? `${prev} ${sr.body}` : sr.body));
                                setShowSavedReplies(false);
                              }}
                              className="w-full rounded-lg px-2 py-1.5 text-left hover:bg-muted"
                            >
                              <div className="flex items-center justify-between gap-2 text-xs font-medium">
                                <span className="truncate">{sr.title}</span>
                                <code className="text-[10px] text-muted-foreground">/{sr.shortcut}</code>
                              </div>
                              <p className="truncate text-[11px] text-muted-foreground">{sr.body}</p>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  <Input
                    value={composerText}
                    onChange={(e) => setComposerText(e.target.value)}
                    disabled={isOptedOut || !isWindowOpen}
                    placeholder={
                      isOptedOut
                        ? "Contact opted out"
                        : !isWindowOpen
                          ? "24h window closed — use template button"
                          : "Type a WhatsApp reply..."
                    }
                    className="flex-1"
                  />
                  <Button
                    type="submit"
                    disabled={
                      sendingText || isOptedOut || !isWindowOpen || !composerText.trim()
                    }
                    className="bg-[#00875A] hover:bg-[#064E3B]"
                  >
                    {sendingText ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                  </Button>
                </form>
              ) : (
                <div className="px-4 py-2.5 text-xs text-muted-foreground">
                  Read-only viewer access — you cannot send messages in this workspace.
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center space-y-3">
            <div className="rounded-full bg-[#00875A]/10 p-4 text-[#00875A]">
              <MessageSquare className="h-8 w-8" />
            </div>
            <h2 className="text-lg font-semibold">Select a conversation</h2>
            <p className="max-w-sm text-sm text-muted-foreground">
              Choose a customer thread from the left pane or start a new WhatsApp chat to view messages, assign teammates, and manage internal notes.
            </p>
          </div>
        )}
      </section>

      {/* Pane 3: Customer Details, Assignment & Internal Notes */}
      {selectedPhone && (
        <>
          <aside className="hidden xl:flex w-[300px] shrink-0 flex-col border-l bg-background">
            <CustomerDetailsPane
              phoneNumber={selectedPhone}
              contact={activeContact}
              threadStatus={threadMeta.status}
              assignedTo={threadMeta.assignedTo}
              sla={threadMeta.sla}
              internalNotes={threadMeta.internalNotes}
              members={members}
              presence={agentPresence}
              canWrite={canWrite}
              onThreadUpdated={() => {
                void loadThreadDetail(selectedPhone, 1, false);
                void loadThreads();
              }}
            />
          </aside>

          <Sheet open={detailsSheetOpen} onOpenChange={setDetailsSheetOpen}>
            <SheetContent className="w-full sm:max-w-sm p-0">
              <SheetHeader className="p-4 border-b">
                <SheetTitle>Conversation Details</SheetTitle>
              </SheetHeader>
              <CustomerDetailsPane
                phoneNumber={selectedPhone}
                contact={activeContact}
                threadStatus={threadMeta.status}
                assignedTo={threadMeta.assignedTo}
                sla={threadMeta.sla}
                internalNotes={threadMeta.internalNotes}
                members={members}
                presence={agentPresence}
                canWrite={canWrite}
                onThreadUpdated={() => {
                  void loadThreadDetail(selectedPhone, 1, false);
                  void loadThreads();
                }}
              />
            </SheetContent>
          </Sheet>
        </>
      )}

      {/* Approved Template Picker Dialog */}
      <Dialog open={templateDialogOpen} onOpenChange={setTemplateDialogOpen}>
        <DialogContent className="max-w-md max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Send Approved Template</DialogTitle>
            <DialogDescription>
              Select an approved WhatsApp Business template to send to {selectedPhone}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {approvedTemplates.length === 0 ? (
              <div className="py-6 text-center space-y-2">
                <p className="text-sm text-muted-foreground">
                  No approved templates synced yet.
                </p>
                <Button asChild size="sm" variant="outline">
                  <Link href="/templates">Manage Templates</Link>
                </Button>
              </div>
            ) : (
              approvedTemplates.map((tpl: { id?: string; name: string; category?: string; language?: string; components?: Array<{ text?: string }> }) => (
                <div
                  key={tpl.id || tpl.name}
                  className="rounded-lg border p-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{tpl.name}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {tpl.components?.find((c) => c.text)?.text || tpl.category}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    disabled={sendingTemplate}
                    onClick={() => handleSendTemplate(tpl)}
                    className="bg-[#00875A] hover:bg-[#064E3B] shrink-0"
                  >
                    Send
                  </Button>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* New Chat Dialog */}
      <Dialog open={newChatOpen} onOpenChange={setNewChatOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Start New Conversation</DialogTitle>
            <DialogDescription>
              Enter a recipient&apos;s WhatsApp phone number with country code.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleStartNewChat} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="nc-phone">Phone Number *</Label>
              <Input
                id="nc-phone"
                required
                placeholder="+919876543210"
                value={newChatPhone}
                onChange={(e) => setNewChatPhone(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="nc-name">Display Name (optional)</Label>
              <Input
                id="nc-name"
                placeholder="Priya Sharma"
                value={newChatName}
                onChange={(e) => setNewChatName(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setNewChatOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="bg-[#00875A] hover:bg-[#064E3B]">
                Open Thread
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function ConversationsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center text-sm text-muted-foreground">
          Loading Team Inbox...
        </div>
      }
    >
      <ConversationsInner />
    </Suspense>
  );
}
