"use client";

import {
  Home,
  MessageSquare,
  Users,
  FileText,
  BarChart2,
  Settings,
  Plus,
  Search,
  Bell,
  HelpCircle,
  Zap,
  Building2,
  Megaphone,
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
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Dialog, DialogTrigger } from "@radix-ui/react-dialog";
import ContactForm from "./ui/contactForm";
import { useEffect, useState } from "react";
import usePostData from "@/hooks/api/usePostData";
import NewChatDialog from "../components/newChat";
import CreateTemplateModal from "@/app/templates/create-template-modal";
import useSendWhatsAppMessage from "@/hooks/api/useSendWhatsAppMessage ";
import { useToast } from "@/hooks/use-toast";
import Image from "next/image";
import { WorkspaceSwitcher } from "./WorkspaceSwitcher";
import { SidebarUserMenu } from "./SidebarUserMenu";
import { useWorkspace } from "@/contexts/WorkspaceContext";


// Menu items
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
    // badge: 12,
  },
  {
    title: "Contacts",
    icon: Users,
    url: "/contacts",
  },
  {
    title: "Automate",
    icon: Zap,
    url: "/automation",
  },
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

export function AppSidebar() {
  const pathname = usePathname(); // Get current route
  const {
    canWrite,
    activeRole,
    whatsappAccounts,
    whatsappAccountsLoaded,
    whatsappAccountsError,
    setOnboardingModalOpen,
  } = useWorkspace();
  const activeAccount = whatsappAccounts.find((a) => a.isDefault) || whatsappAccounts[0] || null;
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [newChatDialogOpen, setNewChatDialogOpen] = useState(false);
  const [newChatPhone, setNewChatPhone] = useState("");
  const [newChatMessage, setNewChatMessage] = useState("");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [userId, setUserId] = useState(null);

  const [newContact, setNewContact] = useState({
    name: "",
    phone: "",
    email: "",
  });

    const { toast } = useToast();


  useEffect(() => {
    const raw = localStorage.getItem("user");
    const userData = raw ? JSON.parse(raw) : null;
    if (userData) {
      const id = userData.id || userData.user?._id || null;
      setUserId(id);
    }
  }, []);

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
    const contactWithUserId = { ...newContact };
    const contactArray = [contactWithUserId];
    mutation.mutate(contactArray, {
      onSuccess: (data) => {
        console.log(data);
      },
      onError: (data) => {},
    });
    setIsDialogOpen(false);
    // You can add additional logic to save contact here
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
        }
      ,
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

  const truncateText = (text: string, maxLength: number) => {
  if (!text) return "";
  return text.length > maxLength ? text.substring(0, maxLength) + "..." : text;
};
  return (
    <Sidebar variant="floating" collapsible="icon">
      <SidebarHeader className="flex flex-col gap-4  ">
        <div className="flex items-center gap-2">
          <Image
            src="/svg/bizwapp-logo-light.svg"
            alt="BizWapp Logo"
            width={132}
            height={38}
            className="h-8 w-auto dark:hidden group-data-[collapsible=icon]:hidden"
            priority
          />
          <Image
            src="/svg/bizwapp-logo-dark.svg"
            alt="BizWapp Logo"
            width={132}
            height={38}
            className="hidden h-8 w-auto dark:block group-data-[collapsible=icon]:hidden"
            priority
          />
          <Image
            src="/svg/bizwapp-icon.svg"
            alt="BizWapp Icon"
            width={32}
            height={32}
            className="hidden h-8 w-8 group-data-[collapsible=icon]:block"
            priority
          />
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
                    >
                      <Link href={item.url} className="flex items-center gap-2">
                        <item.icon className="h-5 w-5" />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                    {"badge" in item && Boolean(item.badge) && (
                      <Badge className="absolute right-2 top-1/2 -translate-y-1/2 bg-primary text-primary-foreground">
                        {String(item.badge)}
                      </Badge>
                    )}
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarSeparator />
        {canWrite ? (
        <SidebarGroup>
          <SidebarGroupLabel>Quick Actions</SidebarGroupLabel>
          <SidebarGroupContent>
            <div className="grid grid-cols-1 gap-2">
              <Button
                className="justify-start gap-2"
                variant="outline"
                onClick={() => setNewChatDialogOpen(true)}
              >
                <Plus className="h-4 w-4" />
                <span>New Chat</span>
              </Button>
              <NewChatDialog
                open={newChatDialogOpen}
                onOpenChange={setNewChatDialogOpen}
                phone={newChatPhone}
                onPhoneChange={setNewChatPhone}
                message={newChatMessage}
                onMessageChange={setNewChatMessage}
                onSubmit={handleStartNewChat}
              />

              <Button
                className="justify-start gap-2"
                variant="outline"
                onClick={() => setIsCreateModalOpen(true)}
              >
                <Plus className="h-4 w-4" />
                <span>New Template</span>
              </Button>
              <CreateTemplateModal
                open={isCreateModalOpen}
                onOpenChange={setIsCreateModalOpen}
                onSubmit={handleCreateTemplate}
              />
              <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogTrigger asChild>
                  <Button className="justify-start gap-2" variant="outline">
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
        </SidebarGroup>
        ) : (
          <SidebarGroup>
            <SidebarGroupLabel>Permissions</SidebarGroupLabel>
            <SidebarGroupContent>
              <p className="px-3 py-1.5 text-xs text-muted-foreground">
                Read-only access ({activeRole || "viewer"})
              </p>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>
      <SidebarFooter className="p-2">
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
                      : "bg-slate-300"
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
                className="font-semibold text-[#00875A] hover:underline"
              >
                Manage
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setOnboardingModalOpen(true)}
                className="font-semibold text-[#00875A] hover:underline"
              >
                Connect
              </button>
            )}
          </div>
        </div>
        <SidebarSeparator className="my-1" />
        <SidebarUserMenu />
      </SidebarFooter>
    </Sidebar>
  );
}
