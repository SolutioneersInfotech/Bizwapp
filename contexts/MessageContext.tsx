"use client";

import type React from "react";
import { createContext, useContext, useState, useEffect } from "react";
import type { Message, Contact } from "@/lib/types";
import { useAuth } from "./AuthContext";
import { useWorkspace } from "./WorkspaceContext";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

interface MessageContextType {
  messages: Record<string, Message[]>;
  sendMessage: (to: string, message: string) => Promise<void>;
  sendBulkMessages: (recipients: string[], message: string) => Promise<void>;
  sendTemplateMessage: (to: string, templateName: string, components: any[]) => Promise<void>;
  getMessageHistory: (contactPhone: string) => Message[];
  isLoading: boolean;
  currentContact: Contact | null;
  setCurrentContact: (contact: Contact | null) => void;
}

const MessageContext = createContext<MessageContextType | undefined>(undefined);

export const MessageProvider = ({ children }: { children: React.ReactNode }) => {
  const [messages, setMessages] = useState<Record<string, Message[]>>({});
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [currentContact, setCurrentContact] = useState<Contact | null>(null);
  const { authConfig, user } = useAuth();
  const { selectedPhoneNumberId } = useWorkspace();
  const { toast } = useToast();

  useEffect(() => {
    const savedMessages = localStorage.getItem("whatsapp_messages");
    if (savedMessages) {
      try {
        setMessages(JSON.parse(savedMessages));
      } catch {
        localStorage.removeItem("whatsapp_messages");
      }
    }
  }, []);

  useEffect(() => {
    if (Object.keys(messages).length > 0) {
      localStorage.setItem("whatsapp_messages", JSON.stringify(messages));
    }
  }, [messages]);

  const sendMessage = async (to: string, message: string) => {
    const senderId = authConfig?.phoneNumberId || user?.id;
    if (!senderId) {
      toast({
        title: "Authentication required",
        description: "Please sign in or configure WhatsApp Cloud API first.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      await apiFetch("/api/auth/SendingBulkContacts", {
        method: "POST",
        body: JSON.stringify({
          contacts: [{ phoneNumber: to, name: currentContact?.name || to }],
          message,
          userId: user?.id,
        }),
      });

      const newMessage: Message = {
        id: `msg_${Date.now()}`,
        from: senderId,
        to,
        type: "text",
        content: message,
        timestamp: new Date().toISOString(),
        status: "sent",
        direction: "outbound",
      };

      setMessages((prev) => ({
        ...prev,
        [to]: [...(prev[to] || []), newMessage],
      }));

      toast({
        title: "Message sent",
        description: "Your message has been sent successfully.",
      });
    } catch (error: any) {
      toast({
        title: "Failed to send message",
        description: error?.message || "There was an error sending your message.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const sendBulkMessages = async (recipients: string[], message: string) => {
    if (!user?.id && !authConfig) {
      toast({
        title: "Authentication required",
        description: "Please sign in first.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      await apiFetch("/api/auth/SendingBulkContacts", {
        method: "POST",
        body: JSON.stringify({
          contacts: recipients.map((phoneNumber) => ({ phoneNumber, name: phoneNumber })),
          message,
          userId: user?.id,
        }),
      });

      toast({
        title: "Messages sent",
        description: `Successfully sent messages to ${recipients.length} recipients.`,
      });
    } catch (error: any) {
      toast({
        title: "Failed to send messages",
        description: error?.message || "There was an error sending your messages.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const sendTemplateMessage = async (
    to: string,
    templateName: string,
    components: any[] = []
  ) => {
    const senderId = authConfig?.phoneNumberId || user?.id;
    if (!senderId) {
      toast({
        title: "Authentication required",
        description: "Please sign in first.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      await apiFetch("/api/auth/send-template", {
        method: "POST",
        body: JSON.stringify({
          to,
          templateName,
          components,
          ...(selectedPhoneNumberId ? { phoneNumberId: selectedPhoneNumberId } : {}),
        }),
      });

      const newMessage: Message = {
        id: `msg_${Date.now()}`,
        from: senderId,
        to,
        type: "template",
        content: `Template: ${templateName}`,
        timestamp: new Date().toISOString(),
        status: "sent",
        direction: "outbound",
        metadata: { templateName, components },
      };

      setMessages((prev) => ({
        ...prev,
        [to]: [...(prev[to] || []), newMessage],
      }));

      toast({
        title: "Template message sent",
        description: `Your template "${templateName}" has been sent successfully.`,
      });
    } catch (error: any) {
      toast({
        title: "Failed to send template message",
        description: error?.message || "There was an error sending your template message.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const getMessageHistory = (contactPhone: string): Message[] => {
    return messages[contactPhone] || [];
  };

  return (
    <MessageContext.Provider
      value={{
        messages,
        sendMessage,
        sendBulkMessages,
        sendTemplateMessage,
        getMessageHistory,
        isLoading,
        currentContact,
        setCurrentContact,
      }}
    >
      {children}
    </MessageContext.Provider>
  );
};

export const useMessages = () => {
  const context = useContext(MessageContext);
  if (context === undefined) {
    throw new Error("useMessages must be used within a MessageProvider");
  }
  return context;
};
