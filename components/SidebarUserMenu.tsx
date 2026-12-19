"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  Check,
  ChevronsUpDown,
  CircleDot,
  HelpCircle,
  Bell,
  Laptop,
  LogOut,
  Moon,
  Palette,
  Settings,
  ShieldCheck,
  Sun,
  User,
} from "lucide-react";
import { useTheme } from "next-themes";
import {
  type AgentAvailability,
  fetchWorkspacePresence,
  updateMyPresence,
} from "@/lib/enterprise-api";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";
import { useAuth } from "@/contexts/AuthContext";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { useToast } from "@/hooks/use-toast";

interface SidebarUserMenuProps {
  onNavigate?: () => void;
}

export function SidebarUserMenu({ onNavigate }: SidebarUserMenuProps) {
  const router = useRouter();
  const { user, isLoading: authLoading, logout } = useAuth();
  const { workspaces, activeWorkspace, activeRole, switchWorkspace } = useWorkspace();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();
  const [signingOut, setSigningOut] = useState(false);
  const [availability, setAvailability] = useState<AgentAvailability>("online");
  const [updatingPresence, setUpdatingPresence] = useState(false);

  useEffect(() => {
    const wsId = activeWorkspace?.id;
    const currentUserId = (user as { id?: string; _id?: string } | null)?.id || (user as { _id?: string } | null)?._id;
    if (!wsId || !currentUserId) return;
    let cancelled = false;
    fetchWorkspacePresence(wsId)
      .then((list) => {
        if (cancelled) return;
        const mine = list.find((p) => String(p.userId) === String(currentUserId));
        if (mine?.availability) setAvailability(mine.availability);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeWorkspace?.id, user]);

  const handleAvailabilityChange = async (next: AgentAvailability) => {
    if (!activeWorkspace?.id || updatingPresence) return;
    setUpdatingPresence(true);
    const prev = availability;
    setAvailability(next);
    try {
      await updateMyPresence(activeWorkspace.id, { availability: next });
      toast({ title: `Status set to ${next}` });
    } catch (err: unknown) {
      setAvailability(prev);
      toast({
        title: "Availability update failed",
        description: err instanceof Error ? err.message : "Could not update availability.",
        variant: "destructive",
      });
    } finally {
      setUpdatingPresence(false);
    }
  };

  const availabilityDotClass =
    availability === "online"
      ? "bg-emerald-500"
      : availability === "away"
        ? "bg-amber-500"
        : "bg-slate-400";

  const fullName =
    [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() ||
    user?.email?.split("@")[0] ||
    (authLoading ? "Loading profile..." : "Account");
  const email = user?.email || (authLoading ? "Verifying session" : "Signed in");
  const initials =
    fullName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || "")
      .join("") || "U";

  const handleSwitchWorkspace = async (workspaceId: string) => {
    try {
      await switchWorkspace(workspaceId);
      toast({ title: "Workspace switched" });
      onNavigate?.();
    } catch (err: unknown) {
      toast({
        title: "Switch failed",
        description: err instanceof Error ? err.message : "Could not switch workspace.",
        variant: "destructive",
      });
    }
  };

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await logout();
      onNavigate?.();
      if (typeof window !== "undefined" && window.location.pathname !== "/login") {
        router.push("/login");
      }
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              aria-label="User profile menu"
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              <div className="relative">
                <Avatar className="h-8 w-8 rounded-lg">
                  <AvatarImage src={user?.avatar} alt={fullName} />
                  <AvatarFallback className="rounded-lg bg-[#00875A]/10 text-[#00875A] font-semibold">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <span
                  aria-label={`Availability: ${availability}`}
                  className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-background ${availabilityDotClass}`}
                />
              </div>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold">{fullName}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {activeWorkspace?.name || email}
                </span>
              </div>
              <ChevronsUpDown className="ml-auto size-4 shrink-0 text-muted-foreground" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>

          <DropdownMenuContent
            className="w-64 rounded-xl"
            side="top"
            align="end"
            sideOffset={6}
          >
            <DropdownMenuLabel className="p-0 font-normal">
              <div className="flex items-center gap-2.5 px-2 py-2 text-left text-sm">
                <Avatar className="h-8 w-8 rounded-lg">
                  <AvatarImage src={user?.avatar} alt={fullName} />
                  <AvatarFallback className="rounded-lg bg-[#00875A]/10 text-[#00875A] font-semibold">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">{fullName}</span>
                  <span className="truncate text-xs text-muted-foreground">{email}</span>
                </div>
              </div>
            </DropdownMenuLabel>

            <DropdownMenuSeparator />

            {activeWorkspace?.id && (
              <>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger className="cursor-pointer">
                    <CircleDot className="mr-2 h-4 w-4" />
                    <span className="flex-1">Availability</span>
                    <span className="ml-2 text-xs capitalize text-muted-foreground">{availability}</span>
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent>
                    {(["online", "away", "offline"] as const).map((status) => (
                      <DropdownMenuItem
                        key={status}
                        onClick={() => void handleAvailabilityChange(status)}
                        className="cursor-pointer capitalize"
                        disabled={updatingPresence}
                      >
                        <span
                          className={`mr-2 h-2 w-2 rounded-full ${
                            status === "online"
                              ? "bg-emerald-500"
                              : status === "away"
                                ? "bg-amber-500"
                                : "bg-slate-400"
                          }`}
                        />
                        {status}
                        {availability === status && <Check className="ml-auto h-4 w-4" />}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuSeparator />
              </>
            )}

            <DropdownMenuGroup>
              <DropdownMenuItem asChild>
                <Link
                  href="/settings?tab=profile"
                  onClick={onNavigate}
                  className="flex items-center gap-2 cursor-pointer"
                >
                  <User className="h-4 w-4" />
                  <span>My Profile</span>
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link
                  href="/settings?tab=account"
                  onClick={onNavigate}
                  className="flex items-center gap-2 cursor-pointer"
                >
                  <Settings className="h-4 w-4" />
                  <span>Account Settings</span>
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link
                  href="/settings/workspace"
                  onClick={onNavigate}
                  className="flex items-center gap-2 cursor-pointer"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>Workspace &amp; Team</span>
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link
                  href="/notifications"
                  onClick={onNavigate}
                  className="flex items-center gap-2 cursor-pointer"
                >
                  <Bell className="h-4 w-4" />
                  <span>Notifications</span>
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link
                  href="/help-support"
                  onClick={onNavigate}
                  className="flex items-center gap-2 cursor-pointer"
                >
                  <HelpCircle className="h-4 w-4" />
                  <span>Help &amp; Support</span>
                </Link>
              </DropdownMenuItem>
            </DropdownMenuGroup>

            <DropdownMenuSeparator />

            {activeWorkspace?.id && (
              <>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger className="cursor-pointer">
                    <CircleDot className="mr-2 h-4 w-4" />
                    <span className="flex-1">Availability</span>
                    <span className="ml-2 text-xs capitalize text-muted-foreground">{availability}</span>
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent>
                    {(["online", "away", "offline"] as const).map((status) => (
                      <DropdownMenuItem
                        key={status}
                        onClick={() => void handleAvailabilityChange(status)}
                        className="cursor-pointer capitalize"
                        disabled={updatingPresence}
                      >
                        <span
                          className={`mr-2 h-2 w-2 rounded-full ${
                            status === "online"
                              ? "bg-emerald-500"
                              : status === "away"
                                ? "bg-amber-500"
                                : "bg-slate-400"
                          }`}
                        />
                        {status}
                        {availability === status && <Check className="ml-auto h-4 w-4" />}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuSub>
              <DropdownMenuSubTrigger className="flex items-center gap-2 cursor-pointer">
                <Palette className="h-4 w-4" />
                <span>Theme</span>
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="w-40">
                {[
                  { id: "light", label: "Light", icon: Sun },
                  { id: "dark", label: "Dark", icon: Moon },
                  { id: "system", label: "System", icon: Laptop },
                ].map((opt) => {
                  const Icon = opt.icon;
                  return (
                    <DropdownMenuItem
                      key={opt.id}
                      onSelect={() => setTheme(opt.id)}
                      className="flex items-center justify-between cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Icon className="h-3.5 w-3.5" />
                        {opt.label}
                      </span>
                      {theme === opt.id && <Check className="h-3.5 w-3.5 text-[#00875A]" />}
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuSubContent>
            </DropdownMenuSub>

            {workspaces.length > 0 && (
              <>
                <DropdownMenuSeparator />

            {activeWorkspace?.id && (
              <>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger className="cursor-pointer">
                    <CircleDot className="mr-2 h-4 w-4" />
                    <span className="flex-1">Availability</span>
                    <span className="ml-2 text-xs capitalize text-muted-foreground">{availability}</span>
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent>
                    {(["online", "away", "offline"] as const).map((status) => (
                      <DropdownMenuItem
                        key={status}
                        onClick={() => void handleAvailabilityChange(status)}
                        className="cursor-pointer capitalize"
                        disabled={updatingPresence}
                      >
                        <span
                          className={`mr-2 h-2 w-2 rounded-full ${
                            status === "online"
                              ? "bg-emerald-500"
                              : status === "away"
                                ? "bg-amber-500"
                                : "bg-slate-400"
                          }`}
                        />
                        {status}
                        {availability === status && <Check className="ml-auto h-4 w-4" />}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuSeparator />
              </>
            )}
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger className="flex items-center gap-2 cursor-pointer">
                    <Building2 className="h-4 w-4" />
                    <span className="truncate">
                      Workspace{activeRole ? ` (${activeRole})` : ""}
                    </span>
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="w-56">
                    <DropdownMenuLabel className="text-xs text-muted-foreground">
                      Switch Workspace
                    </DropdownMenuLabel>
                    {workspaces.map((ws) => (
                      <DropdownMenuItem
                        key={ws.id}
                        onSelect={() => void handleSwitchWorkspace(ws.id)}
                        className="flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium">{ws.name}</p>
                          <p className="text-[10px] text-muted-foreground capitalize">
                            {ws.role}
                          </p>
                        </div>
                        {ws.id === activeWorkspace?.id && (
                          <Check className="h-3.5 w-3.5 shrink-0 text-[#00875A]" />
                        )}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
              </>
            )}

            <DropdownMenuSeparator />

            {activeWorkspace?.id && (
              <>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger className="cursor-pointer">
                    <CircleDot className="mr-2 h-4 w-4" />
                    <span className="flex-1">Availability</span>
                    <span className="ml-2 text-xs capitalize text-muted-foreground">{availability}</span>
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent>
                    {(["online", "away", "offline"] as const).map((status) => (
                      <DropdownMenuItem
                        key={status}
                        onClick={() => void handleAvailabilityChange(status)}
                        className="cursor-pointer capitalize"
                        disabled={updatingPresence}
                      >
                        <span
                          className={`mr-2 h-2 w-2 rounded-full ${
                            status === "online"
                              ? "bg-emerald-500"
                              : status === "away"
                                ? "bg-amber-500"
                                : "bg-slate-400"
                          }`}
                        />
                        {status}
                        {availability === status && <Check className="ml-auto h-4 w-4" />}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuSeparator />
              </>
            )}

            <DropdownMenuItem
              onSelect={() => void handleSignOut()}
              disabled={signingOut}
              className="flex items-center gap-2 text-destructive focus:text-destructive cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>{signingOut ? "Signing out..." : "Sign Out"}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
