"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import Picker, { Emoji } from "emoji-picker-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import useSendWhatsAppMessage from "@/hooks/api/useSendWhatsAppMessage ";
import { type Socket } from "socket.io-client";
import { createAuthenticatedSocket } from "@/lib/socket";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import {
  getMessageDeliveryInfo,
  isMessagingWindowOpenFromMessages,
} from "@/lib/whatsapp-accounts";
import Link from "next/link";

import {
  Archive,
  ArrowLeft,
  Bell,
  BellOff,
  Camera,
  Check,
  CheckCircle,
  File,
  ImageIcon,
  Loader2,
  Mic,
  MoreVertical,
  Paperclip,
  Plus,
  Search,
  Send,
  Smile,
  Tag,
  Trash2,
  UserPlus,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import EmojiPicker from "./ui/emoji-picker";

interface Message {
  _id: string;
  message: string;
  direction: "inbound" | "outbound";
  timestamp: string;
  status: "sent" | "delivered" | "read";
}

interface Template {
  id: string;
  name: string;
  content?: string;
  message?: string;
  status: string;
}

interface Contact {
  id?: string;
  name: string;
  phone?: string;
  phoneNumber?: string;
  initials?: string;
  avatar?: string;
  status?: string;
  muted?: boolean;
  archived?: boolean;
}

interface ChatWindowProps {
  isMobile?: boolean;
  setMobileView?: React.Dispatch<React.SetStateAction<"conversations" | "chat">>;
  selectedPhone?: string | null;
  message?: any[];
  setMessage: React.Dispatch<React.SetStateAction<any[]>>;
  selectedContact: Contact | null;
  messages?: Message[];
  // sortedMessages: Message[]
  newMessage?: string;
  messageLoading: boolean;
  templateDialogOpen: boolean;
  templates: Template[];
  template?: { content?: string } | null;
  messagesEndRef?: React.RefObject<HTMLDivElement>;
  setNewMessage?: (msg: string) => void;
  setTemplateDialogOpen: (open: boolean) => void;
  setNewChatDialogOpen: (open: boolean) => void;
  handleSendMessage?: () => void;
  handleMuteConversation: (contact: Contact) => void;
  handleArchiveConversation?: (contact: Contact) => void;
  handleDeleteConversation: (contact: Contact) => void;
  handleSendTemplate: (templateId: string) => void;
}

const ChatWindow: React.FC<ChatWindowProps> = ({
  isMobile,
  setMobileView,
  message,
  setMessage,
  selectedContact,
  messages,
  // sortedMessages,
  messageLoading,
  templateDialogOpen,
  templates,
  // messagesEndRef,
  setTemplateDialogOpen,
  setNewChatDialogOpen,
  // handleSendMessage,
  handleMuteConversation,
  handleArchiveConversation,
  handleDeleteConversation,
  handleSendTemplate,
  template,
}) => {
  const selectedPhone = selectedContact?.phoneNumber || selectedContact?.phone;
  const selectedName = selectedContact?.name;
  const [open, setOpen] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const socketRef = useRef<Socket | null>(null);
  const selectedPhoneRef = useRef<string | undefined>(selectedPhone);
  selectedPhoneRef.current = selectedPhone;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [showMessageSearch, setShowMessageSearch] = useState(false);
  const [messageSearch, setMessageSearch] = useState("");

  const [newMessage, setNewMessage] = useState("");
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("user");
      if (raw) {
        const userData = JSON.parse(raw);
        const id = userData?.id || userData?.user?._id || null;
        setUserId(id);
      }
    } catch {
      // ignore invalid JSON
    }
  }, []);

  const {
    activeWorkspaceId,
    whatsappAccounts,
    selectedPhoneNumberId,
    setSelectedPhoneNumberId,
    canWrite,
  } = useWorkspace();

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

    socket.on("newMessage", (msg) => {
      if (selectedPhoneRef.current && msg.phoneNumber === selectedPhoneRef.current) {
        setMessage((prevMessages: any[]) => [...(prevMessages || []), msg]);
      }
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [userId, activeWorkspaceId, setMessage]);

  const sortedMessages = useMemo(() => {
    const list = Array.isArray(message) ? message : Array.isArray(messages) ? messages : [];
    const filtered = messageSearch.trim()
      ? list.filter((m: any) =>
          (m.message || "").toLowerCase().includes(messageSearch.toLowerCase())
        )
      : list;
    return [...filtered].sort(
      (a: any, b: any) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );
  }, [message, messages, messageSearch]);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [sortedMessages]);

  useEffect(() => {
    if (!template?.content) return;
    const messageToSend = {
      message: template.content,
      name: "user",
      timestamp: new Date().toISOString(),
      direction: "outbound",
    };
    setMessage((prev: any[]) => [...(prev || []), messageToSend]);
  }, [template?.content, setMessage]);


  const { mutate, isPending: isLoading, data } = useSendWhatsAppMessage();

  const isWindowOpen = useMemo(
    () => isMessagingWindowOpenFromMessages(sortedMessages),
    [sortedMessages],
  );

  const sendTextPayload = (textToSend: string) => {
    if (!selectedContact || !textToSend.trim() || !canWrite) return;
    const optimistic = {
      message: textToSend,
      name: "user",
      timestamp: new Date().toISOString(),
      direction: "outbound",
      deliveryStatus: "sent",
    };
    setMessage((prev: any[]) => [...(prev || []), optimistic]);
    mutate(
      {
        userId: userId || "",
        contacts: [{ phoneNumber: selectedPhone || "", name: selectedName || "" }],
        message: textToSend,
        ...(selectedPhoneNumberId ? { phoneNumberId: selectedPhoneNumberId } : {}),
      },
      {
        onError: (err: any) => {
          setMessage((prev: any[]) =>
            (prev || []).map((m, idx, arr) =>
              idx === arr.length - 1 && m.message === textToSend
                ? { ...m, deliveryStatus: "failed", errorMessage: err?.message || "Send failed" }
                : m,
            ),
          );
        },
      },
    );
  };

  const handleSendMessage = async () => {
    if (!selectedContact || !newMessage.trim() || !canWrite || !isWindowOpen) return;
    const textToSend = newMessage;
    setNewMessage("");
    sendTextPayload(textToSend);
  };

  const handleDocumentUpload = () => {
    fileInputRef.current?.click();
    setOpen(false);
  };

  const handleImageUpload = () => {
    imageInputRef.current?.click();
    setOpen(false);
  };

  const handleEmojiSelect = (emoji: string) => {
    setNewMessage((prev) => prev + emoji)
  };

  return (
    <div className="flex flex-col h-screen">
      {selectedContact ? (
        <>
          {/* Header */}
          <div className="flex h-14 items-center justify-between border-b px-4">
            <div className="flex items-center gap-2">
              {isMobile && (
                <button
                  onClick={() => setMobileView?.("conversations")}
                  className="text-lg  "
                >
                  <ArrowLeft size={20} />
                </button>
              )}
              <Avatar>
                <AvatarImage src={selectedContact.avatar} />
                <AvatarFallback>{selectedContact.initials}</AvatarFallback>
              </Avatar>
              <div>
                <h3 className="font-medium">{selectedContact.name}</h3>
                <p className="text-xs text-muted-foreground">
                  {selectedContact.status === "Active" ? "Online" : "Offline"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {whatsappAccounts.length > 0 && (
                <select
                  aria-label="Sending WhatsApp number"
                  value={selectedPhoneNumberId || ""}
                  onChange={(e) => setSelectedPhoneNumberId(e.target.value || null)}
                  className="hidden sm:block h-8 rounded-lg border border-input bg-background px-2 text-xs"
                >
                  {whatsappAccounts.map((acc) => (
                    <option key={acc.id} value={acc.phoneNumberId}>
                      {acc.displayPhoneNumber || acc.phoneNumberId}
                    </option>
                  ))}
                </select>
              )}
              {showMessageSearch && (
                <Input
                  value={messageSearch}
                  onChange={(e) => setMessageSearch(e.target.value)}
                  placeholder="Search messages..."
                  className="h-8 w-44 text-xs"
                />
              )}
              <Button
                variant="ghost"
                size="icon"
                aria-label="Search messages"
                onClick={() => {
                  setShowMessageSearch((prev) => !prev);
                  if (showMessageSearch) setMessageSearch("");
                }}
              >
                <Search className="h-4 w-4" />
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>Conversation Actions</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => handleMuteConversation(selectedContact)}
                  >
                    {selectedContact.muted ? (
                      <>
                        <Bell className="mr-2 h-4 w-4" />
                        <span>Unmute Notifications</span>
                      </>
                    ) : (
                      <>
                        <BellOff className="mr-2 h-4 w-4" />
                        <span>Mute Notifications</span>
                      </>
                    )}
                  </DropdownMenuItem>
                  <DropdownMenuItem>
                    <UserPlus className="mr-2 h-4 w-4" />
                    <span>Add to Contacts</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem>
                    <Tag className="mr-2 h-4 w-4" />
                    <span>Manage Tags</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => handleArchiveConversation?.(selectedContact)}
                  >
                    <Archive className="mr-2 h-4 w-4" />
                    <span>
                      {selectedContact.archived ? "Unarchive" : "Archive"}
                    </span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onClick={() => handleDeleteConversation(selectedContact)}
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    <span>Delete Conversation</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 md:h-auto max-h-[calc(100vh-220px)]">
            <div className="space-y-4">
              {messages?.length === 0 ? (
                <div className="flex h-full items-center justify-center text-muted-foreground">
                  <p>No messages yet. Start a conversation!</p>
                </div>
              ) : (
                sortedMessages.map((msg: any, idx: number) => (
                  <div
                    key={msg._id || `${msg.timestamp}-${idx}`}
                    className={`flex ${
                      msg.direction === "outbound"
                        ? "justify-end"
                        : "justify-start"
                    }`}
                  >
                    <div
                      className={`max-w-[80%] rounded-2xl px-4 py-2.5 shadow-sm ${
                        msg.direction === "outbound"
                          ? "bg-primary text-primary-foreground rounded-br-sm"
                          : "bg-muted text-foreground rounded-bl-sm"
                      }`}
                    >
                      <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.message}</p>
                      <div className="mt-1 flex items-center justify-end gap-1 text-[11px] opacity-70">
                        <span>
                          {new Date(msg.timestamp).toLocaleTimeString(
                            "en-US",
                            {
                              hour: "2-digit",
                              minute: "2-digit",
                              hour12: true,
                            }
                          )}
                        </span>
                        {msg.direction === "outbound" && (() => {
                          const info = getMessageDeliveryInfo(msg);
                          return (
                            <span className="inline-flex items-center gap-1">
                              {info.status === "sent" && <Check className="h-3 w-3" />}
                              {info.status === "delivered" && <Check className="h-3 w-3" />}
                              {info.status === "read" && <CheckCircle className="h-3 w-3 text-emerald-300" />}
                              {info.isFailed && (
                                <span className="inline-flex items-center gap-1 text-rose-200">
                                  <span>Failed</span>
                                  {canWrite && (
                                    <button
                                      type="button"
                                      onClick={() => sendTextPayload(msg.message)}
                                      className="underline font-semibold hover:text-white"
                                    >
                                      Retry
                                    </button>
                                  )}
                                </span>
                              )}
                            </span>
                          );
                        })()}
                      </div>
                    </div>
                  </div>
                ))
              )}
              <div ref={messagesEndRef} />
            </div>
          </div>

          {/* Message Input */}
          <div className="border-t px-4 py-3 relative sticky bottom-0 bg-background space-y-2">
            {!canWrite ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Read-only workspace role: you can view conversations but cannot send messages.
              </div>
            ) : !isWindowOpen ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                <span>
                  24-hour customer service window is closed. Send an approved template to re-engage.
                </span>
                <Link
                  href="/templates"
                  className="font-semibold text-[#064E3B] underline hover:text-[#00875A]"
                >
                  Open Approved Templates &rarr;
                </Link>
              </div>
            ) : null}
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setOpen(!open)}
              >
                <Paperclip className="h-4 w-4" />
              </Button>
              {open && (
                <div className="absolute bottom-16 left-4 bg-popover text-popover-foreground border rounded-lg shadow-lg p-1.5 w-44 z-50">
                  <div
                    onClick={handleDocumentUpload}
                    className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-muted cursor-pointer"
                  >
                    <File className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm">Document</span>
                  </div>
                  <div
                    onClick={handleImageUpload}
                    className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-muted cursor-pointer"
                  >
                    <ImageIcon className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm">Gallery</span>
                  </div>
                  <div
                    onClick={() => {
                      imageInputRef.current?.click();
                      setOpen(false);
                    }}
                    className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-muted cursor-pointer"
                  >
                    <Camera className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm">Camera</span>
                  </div>
                </div>
              )}

              <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                onChange={(e) => console.log("Doc Selected", e.target.files)}
              />
              <input
                type="file"
                accept="image/*"
                ref={imageInputRef}
                className="hidden"
                onChange={(e) => console.log("Image Selected", e.target.files)}
              />

              <div className="relative flex-1">
                <Input
                  placeholder="Type a message..."
                  className="pr-24"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSendMessage();
                    }
                  }}
                />
                <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                  {/* <Button variant="ghost" size="icon" className="h-8 w-8" onClick={()=>setShowPicker(!showPicker)}> */}
                    <EmojiPicker  onEmojiSelect={handleEmojiSelect} />
                  {/* </Button> */}
                  <Button variant="ghost" size="icon" className="h-8 w-8">
                    <ImageIcon className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8">
                    <Mic className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              <Button
                size="icon"
                className="rounded-full"
                onClick={handleSendMessage}
                disabled={messageLoading || !newMessage.trim()}
              >
                {messageLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </Button>
            </div>

            {/* Quick Action Buttons */}
            <div className="mt-2 flex items-center gap-2">
              <Button variant="outline" size="sm" className="h-8 text-xs">
                Quick Reply
              </Button>
              <Dialog
                open={templateDialogOpen}
                onOpenChange={setTemplateDialogOpen}
              >
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm" className="h-8 text-xs">
                    Templates
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Select a Template</DialogTitle>
                    <DialogDescription>
                      Choose a template to send to {selectedContact.name}
                    </DialogDescription>
                  </DialogHeader>
                  <ScrollArea className="h-[300px] rounded-md border p-4">
                    <div className="grid gap-4">
                      {templates
                        .filter((t) => t.status === "Approved")
                        .map((template) => (
                          <div
                            key={template.id}
                            className="rounded-lg border p-3 cursor-pointer hover:bg-muted"
                            onClick={() => handleSendTemplate(template.id)}
                          >
                            <h4 className="font-medium">{template.name}</h4>
                            <p className="text-sm text-muted-foreground">
                              {template.content}
                            </p>
                          </div>
                        ))}
                    </div>
                  </ScrollArea>
                  <DialogFooter>
                    <Button
                      variant="outline"
                      onClick={() => setTemplateDialogOpen(false)}
                    >
                      Cancel
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
              <Button variant="outline" size="sm" className="h-8 text-xs">
                Assign
              </Button>
            </div>
          </div>
        </>
      ) : (
        <div className="flex h-full items-center justify-center">
          <div className="text-center">
            <h3 className="text-lg font-medium">Select a conversation</h3>
            <p className="text-muted-foreground">
              Choose a contact to start messaging
            </p>
            <Button className="mt-4" onClick={() => setNewChatDialogOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              New Chat
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ChatWindow;
