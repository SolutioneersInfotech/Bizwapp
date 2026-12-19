"use client";

import { usePathname } from "next/navigation";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { AppSidebar } from "@/components/app-sidebar";
import { Menu, PanelLeft, Search, Zap, Building2, Megaphone } from "lucide-react";
import { WorkspaceSwitcher } from "./WorkspaceSwitcher";
import { SidebarUserMenu } from "./SidebarUserMenu";
import {
  Home,
  MessageSquare,
  Users,
  FileText,
  BarChart2,
  Settings,
  Plus,
  Bell,
  HelpCircle,
} from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
} from "@/components/ui/sidebar";
import { Input } from "@/components/ui/input";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogTrigger } from "@radix-ui/react-dialog";
import ContactForm from "./ui/contactForm";
import usePostData from "@/hooks/api/usePostData";
import { useEffect, useState } from "react";
import NewChatDialog from "./newChat";
import CreateTemplateModal from "@/app/templates/create-template-modal";
import { WorkspaceOnboardingModal } from "@/components/whatsapp/WorkspaceOnboardingModal";

function getBreadcrumbLabel(pathname: string | null): string {
  if (!pathname || pathname === "/dashboard") return "Dashboard";
  const segment = pathname.split("/").filter(Boolean)[0] || "Dashboard";
  const labels: Record<string, string> = {
    dashboard: "Dashboard",
    inbox: "Team Inbox",
    conversations: "Conversations",
    contacts: "Contacts",
    templates: "Templates",
    campaigns: "Campaigns",
    automation: "Automation",
    analytics: "Analytics",
    reports: "Reports",
    notifications: "Notifications",
    settings: "Settings",
    profile: "Profile",
    help: "Help & Support",
  };
  return labels[segment] || segment.charAt(0).toUpperCase() + segment.slice(1);
}
import { useQueryClient } from "@tanstack/react-query";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import useSendWhatsAppMessage from "@/hooks/api/useSendWhatsAppMessage ";
import { useToast } from "@/hooks/use-toast";

const mainMenuItems = [
  {
    title: "Dashboard",
    icon: Home,
    url: "/dashboard",
    isActive: true,
  },
  {
    title: "Conversations",
    icon: MessageSquare,
    url: "/conversations",
  },
  {
    title: "Contacts",
    icon: Users,
    url: "/contacts",
  },
  { title: "Automate", icon: Zap, url: "/automation" },
  {
    title: "Templates",
    icon: FileText,
    url: "/templates",
  },
  {
    title: "Campaigns",
    icon: Megaphone,
    url: "/campaigns",
  },
  {
    title: "Reports",
    icon: BarChart2,
    url: "/reports",
  },
  {
    title: "Notifications",
    icon: Bell,
    url: "/notifications",
  },
  {
    title: "Settings",
    icon: Settings,
    url: "/settings",
  },
  {
    title: "Workspace & Team",
    icon: Building2,
    url: "/settings/workspace",
  },
];

export default function ClientLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const {
    whatsappAccounts,
    whatsappAccountsLoaded,
    whatsappAccountsError,
    setOnboardingModalOpen,
  } = useWorkspace();
  const activeAccount = whatsappAccounts.find((a) => a.isDefault) || whatsappAccounts[0] || null;
  const showSidebar =
    ![
      "/",
      "/signup",
      "/login",
      "/privacy-policy",
      "/terms-of-service",
      "/help-support",
      "/data-deletion",
      "/forgot-password",
      "/forgot-password/reset-password",
    ].includes(pathname ?? "") &&
    !(pathname ?? "").startsWith("/tools") &&
    !(pathname ?? "").startsWith("/auth") &&
    !(pathname ?? "").startsWith("/workspaces/invite") &&
    !(pathname ?? "").startsWith("/whatsapp/callback");

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [newChatDialogOpen, setNewChatDialogOpen] = useState(false);
  const [newChatPhone, setNewChatPhone] = useState("");
  const [newChatMessage, setNewChatMessage] = useState("");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const handleCreateTemplate = async () => {
    //   try {
    //     await createTemplate({
    //       name: templateName,
    //       category: templateCategory,
    //       content: templateContent,
    //       status: "Pending",
    //       updated: new Date().toISOString(),
    //       usageCount: 0,
    //     })
    //     // Reset form
    //     setTemplateName("")
    //     setTemplateCategory("")
    //     setTemplateContent("")
    //     setNewTemplateOpen(false)
    //   } catch (error) {
    //     toast({
    //       title: "Error",
    //       description: "Failed to create template",
    //       variant: "destructive",
    //     })
    //   }
  };

  const [newContact, setNewContact] = useState({
    name: "",
    phone: "",
    email: "",
  });

      const { toast } = useToast();


  const [userId, setUserId] = useState(null);

  useEffect(() => {
    const raw = localStorage.getItem("user");
    const userData = raw ? JSON.parse(raw) : null;
    if (userData) {
      const id = userData.id || userData.user?._id || null;
      setUserId(id);
    }
  }, []);

  const queryClient = useQueryClient();

  const truncateText = (text: string, maxLength: number) => {
  if (!text) return "";
  return text.length > maxLength ? text.substring(0, maxLength) + "..." : text;
};


  const { mutate, isPending: isPendingSendWhatsAppMessage } =
    useSendWhatsAppMessage();

  const handleStartNewChat = () => {
    console.log("New chat with", newChatPhone, newChatMessage);
    let contactsToSend = [{phoneNumber: newChatPhone, name: ""}]
    mutate({
          userId: userId || "",
          contacts: contactsToSend,
          message: newChatMessage,
        },
            {
              onSuccess: (data) => {
                toast({
                  title: `Message sent to ${newChatPhone}`,
                  description: truncateText(newChatMessage, 40),
                });
                setNewChatDialogOpen(false);
              },
              onError: (error) => {
                toast({
                  title: "Failed to send message",
                  description: error?.message || "Something went wrong ❌",
                  variant: "destructive",
                });
              },
            });
    setNewChatDialogOpen(false);
  };

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Function to close the sidebar
  const handleSidebarClose = () => {
    setIsSidebarOpen(false);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setNewContact((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const mutation = usePostData(
    userId ? `/api/auth/addContact/${userId}` : "/api/auth/addContact"
  );

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const contactArray = [newContact];
    // const contactWithUserId = { ...newContact , userId}
    // const contactArray = [contactWithUserId];

    mutation.mutate(contactArray, {
      onSuccess: (data) => {
        console.log(data);
        queryClient.invalidateQueries({ queryKey: ["contacts"] });
      },
      onError: (data) => {
        alert(data["message"]);
      },
    });
    setIsDialogOpen(false);
    // You can add additional logic to save contact here
  };

  return (
    <div className="flex min-h-screen">
      {showSidebar ? (
        <div className="flex h-screen w-full overflow-hidden">
          {/* Desktop Sidebar */}
          <div className="hidden md:flex shrink-0">
            <AppSidebar />
          </div>

          {/* Mobile Sidebar Sheet */}
          <Sheet open={isSidebarOpen} onOpenChange={setIsSidebarOpen}>
            <SheetContent
              side="left"
              className="h-full overflow-y-auto max-h-screen w-[280px] p-0"
            >
                <SidebarHeader className="flex flex-col gap-4">
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="text-primary-foreground"
                      >
                        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                      </svg>
                    </div>
                    <span className="text-lg font-semibold">
                      BizWapp
                    </span>
                  </div>
                  <WorkspaceSwitcher />
                  {/* <div className="relative">
                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      type="search"
                      placeholder="Search..."
                      className="w-full bg-background pl-8 pr-4"
                    />
                  </div> */}
                </SidebarHeader>
                <SidebarContent>
                  <SidebarGroup>
                    <SidebarGroupLabel>Main Menu</SidebarGroupLabel>
                    <SidebarGroupContent>
                      <SidebarMenu>
                        {mainMenuItems.map((item) => {
                          const isActive =
                            pathname === item.url ||
                            (item.url !== "/dashboard" && pathname?.startsWith(`${item.url}/`));

                          return (
                            <SidebarMenuItem key={item.title}>
                              <SidebarMenuButton
                                asChild
                                tooltip={item.title}
                                className={`flex items-center gap-2 rounded-md px-3 py-2 transition-colors ${
                                  isActive
                                    ? "bg-[#00875A]/10 text-[#00875A] dark:bg-[#10B981]/15 dark:text-[#10B981] font-medium"
                                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                                }`}
                                onClick={handleSidebarClose} // Close the sidebar when item is clicked
                              >
                                <Link
                                  href={item.url}
                                  className="flex items-center gap-2"
                                >
                                  <item.icon className="h-5 w-5" />
                                  <span>{item.title}</span>
                                </Link>
                              </SidebarMenuButton>
                              {/* {item.badge && (
                                <Badge className="absolute right-2 top-1/2 -translate-y-1/2 bg-primary text-primary-foreground">
                                  {item.badge}
                                </Badge> */}
                              {/* )} */}
                            </SidebarMenuItem>
                          );
                        })}
                      </SidebarMenu>
                    </SidebarGroupContent>
                  </SidebarGroup>
                  <SidebarSeparator />
                  <SidebarGroup>
                    <SidebarGroupLabel>Quick Actions</SidebarGroupLabel>
                    <SidebarGroupContent>
                      <div className="grid grid-cols-1 gap-2">
                        <Button
                          className="justify-start gap-2"
                          variant="outline"
                          onClick={() => {
                            setNewChatDialogOpen(true);
                            handleSidebarClose();
                          }}
                        >
                          <Plus className="h-4 w-4" />
                          <span>New Chat</span>
                        </Button>

                        <Button
                          className="justify-start gap-2"
                          variant="outline"
                          onClick={() => {
                            setIsCreateModalOpen(true);
                            handleSidebarClose();
                          }}
                        >
                          <Plus className="h-4 w-4" />
                          <span>New Template</span>
                        </Button>

                        <Dialog
                          open={isDialogOpen}
                          onOpenChange={setIsDialogOpen}
                        >
                          <DialogTrigger asChild>
                            <Button
                              className="justify-start gap-2"
                              variant="outline"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              <span>Add Contact</span>
                            </Button>
                          </DialogTrigger>

                          <ContactForm
                            title="Create Contact"
                            description="Fill in the details below."
                            contactData={newContact}
                            onChange={handleChange}
                            onSubmit={handleSubmit}
                            onClose={() => setIsDialogOpen(false)}
                            isLoading={mutation.isPending}
                          />
                        </Dialog>
                      </div>
                    </SidebarGroupContent>
                    <SidebarFooter className="p-2 mt-2">
                      <div className="mb-1.5 rounded-lg border border-border bg-muted/50 px-2.5 py-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 font-medium text-foreground">
                            <span
                              className={`h-2 w-2 rounded-full ${
                                whatsappAccountsError
                                  ? "bg-amber-500"
                                  : activeAccount
                                    ? activeAccount.isSandbox
                                      ? "bg-amber-500"
                                      : "bg-[#10B981]"
                                    : "bg-slate-300 dark:bg-slate-600"
                              }`}
                            />
                            {whatsappAccountsError
                              ? "Status Unavailable"
                              : activeAccount
                                ? activeAccount.provider === "twilio"
                                  ? activeAccount.isSandbox
                                    ? "Twilio Sandbox"
                                    : "Twilio BYOC"
                                  : "Meta Connected"
                                : whatsappAccountsLoaded
                                  ? "Not Connected"
                                  : "Checking..."}
                          </span>
                          {activeAccount ? (
                            <Link
                              href="/settings/workspace"
                              onClick={handleSidebarClose}
                              className="font-semibold text-[#00875A] hover:underline"
                            >
                              Manage
                            </Link>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                handleSidebarClose();
                                setOnboardingModalOpen(true);
                              }}
                              className="font-semibold text-[#00875A] hover:underline"
                            >
                              Connect
                            </button>
                          )}
                        </div>
                      </div>
                      <SidebarSeparator className="my-1" />
                      <SidebarUserMenu onNavigate={handleSidebarClose} />
                    </SidebarFooter>
                  </SidebarGroup>
                </SidebarContent>
              </SheetContent>
            </Sheet>

          {/* Main content column */}
          <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
            <header className="md:hidden sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between border-b bg-background/95 backdrop-blur px-4">
              <div className="flex items-center gap-3 min-w-0">
                <Button
                  variant="ghost"
                  size="icon"
                  className="shrink-0"
                  aria-label="Open navigation menu"
                  onClick={() => setIsSidebarOpen(true)}
                >
                  <PanelLeft className="h-5 w-5" />
                </Button>
                <span className="text-sm font-semibold text-foreground truncate">
                  {getBreadcrumbLabel(pathname)}
                </span>
              </div>
              <Button variant="ghost" size="icon" asChild aria-label="Notifications">
                <Link href="/notifications">
                  <Bell className="h-4 w-4" />
                </Link>
              </Button>
            </header>

            <main className="flex-1 overflow-y-auto">
            <WorkspaceOnboardingModal />
            <NewChatDialog
              open={newChatDialogOpen}
              onOpenChange={setNewChatDialogOpen}
              phone={newChatPhone}
              onPhoneChange={setNewChatPhone}
              message={newChatMessage}
              onMessageChange={setNewChatMessage}
              onSubmit={handleStartNewChat}
            />

            <CreateTemplateModal
              open={isCreateModalOpen}
              onOpenChange={setIsCreateModalOpen}
              onSubmit={handleCreateTemplate}
            />
            {children}
            </main>
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-auto w-full">{children}</div>
      )}
    </div>
  );
}
