"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageContainer, PageHeader, LoadingState } from "@/components/layout/PagePrimitives";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  User,
  Bell,
  Shield,
  CreditCard,
  Palette,
  Moon,
  Sun,
  Laptop,
  Loader2,
  Save,
  LogOut,
  CheckCircle2,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { useToast } from "@/hooks/use-toast";
import { apiFetch } from "@/lib/api";
import { WhatsAppAccountsManager } from "@/components/whatsapp/WhatsAppAccountsManager";
import {
  fetchNotificationPreferences,
  updateNotificationPreferences,
  type NotificationPreferencesState,
} from "@/lib/reports-api";
import { useTheme } from "next-themes";

const VALID_TABS = new Set(["profile", "notifications", "api", "appearance", "account"]);

interface SecuritySummary {
  email: string;
  authProvider: string;
  linkedProviders: {
    oidc: boolean;
    google: boolean;
    facebook: boolean;
    password: boolean;
  };
  activeWorkspaces: number;
}

function SettingsPageInner() {
  const searchParams = useSearchParams();
  const { user: authUser, updateOwnProfile, scopeEpoch, logout } = useAuth();
  const { activeWorkspace, activeRole } = useWorkspace();
  const { toast } = useToast();
  const { theme, setTheme } = useTheme();

  const tabParam = searchParams?.get("tab") || "profile";
  const [activeTab, setActiveTab] = useState(
    VALID_TABS.has(tabParam) ? tabParam : "profile",
  );

  useEffect(() => {
    const next = searchParams?.get("tab");
    if (next && VALID_TABS.has(next)) {
      setActiveTab(next);
    }
  }, [searchParams]);

  const [isLoading, setIsLoading] = useState(false);

  // Profile settings
  const [user, setUser] = useState({
    fullName: "",
    email: "",
    phone: "",
    profileBio: "",
  });

  const [profileBioEdited, setProfileBioEdited] = useState(false);

  // Appearance settings
  const [language, setLanguage] = useState("en");
  const [timeFormat, setTimeFormat] = useState("12h");

  // Notification preferences
  const [notifPrefs, setNotifPrefs] = useState<NotificationPreferencesState>({
    inAppMessages: true,
    inAppTemplates: true,
    inAppAccounts: true,
    inAppCampaigns: true,
    inAppSystem: true,
  });

  // Account security summary
  const [security, setSecurity] = useState<SecuritySummary | null>(null);

  useEffect(() => {
    if (authUser) {
      setUser((prev) => ({
        fullName:
          `${authUser.firstName || ""} ${authUser.lastName || ""}`.trim() ||
          prev.fullName,
        email: authUser.email || prev.email,
        phone: authUser.phone || prev.phone,
        profileBio: authUser.profileBio ?? prev.profileBio,
      }));
      if (authUser.language) setLanguage(authUser.language);
      if (authUser.timeFormat) setTimeFormat(authUser.timeFormat);
    }
  }, [authUser]);

  useEffect(() => {
    if (!authUser?.id) return;
    fetchNotificationPreferences()
      .then((res) => {
        if (res?.preferences) setNotifPrefs(res.preferences);
      })
      .catch(() => {});

    apiFetch<{ security: SecuritySummary }>("/api/auth/account/security")
      .then((res) => {
        if (res?.security) setSecurity(res.security);
      })
      .catch(() => {});
  }, [authUser?.id]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    if (name === "profileBio") setProfileBioEdited(true);
    setUser((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSaveProfile = async () => {
    const parts = user.fullName.trim().split(/\s+/);
    const firstName = parts[0] || "";
    const lastName = parts.slice(1).join(" ");
    if (!firstName) {
      toast({
        title: "Validation error",
        description: "Full name is required.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      const res = await apiFetch<{ user: any }>("/api/auth/profile", {
        method: "PATCH",
        body: JSON.stringify({
          firstName,
          lastName,
          phone: user.phone,
          // Unchanged or unavailable biography must never be overwritten by
          // a name/phone edit; an intentional clear is still submitted.
          ...(profileBioEdited ? { profileBio: user.profileBio } : {}),
        }),
      });
      // A profile PATCH cannot replace the signed-in identity or credentials.
      // If the account changed in flight, ignore the stale response.
      if (!res?.user) throw new Error("Profile response could not be verified. Refresh before retrying.");
      if (!updateOwnProfile(res.user, scopeEpoch)) return;
      setProfileBioEdited(false);
      toast({
        title: "Profile Updated",
        description: "Your profile has been saved to your account.",
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error?.message || "Failed to update profile.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveNotifications = async () => {
    setIsLoading(true);
    try {
      await updateNotificationPreferences(notifPrefs);
      toast({
        title: "Notifications Updated",
        description: "Your workspace notification preferences have been saved.",
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error?.message || "Failed to update notification preferences.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveAppearance = async () => {
    setIsLoading(true);
    try {
      await apiFetch("/api/auth/profile", {
        method: "PATCH",
        body: JSON.stringify({ language, timeFormat }),
      });
      toast({
        title: "Appearance Updated",
        description: "Language and time format preferences saved.",
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error?.message || "Failed to save appearance preferences.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetAppearance = () => {
    setTheme("system");
    setLanguage("en");
    setTimeFormat("12h");
    toast({ title: "Appearance reset to defaults" });
  };

  const handleLogout = async () => {
    await logout();
  };

  return (
    <PageContainer>
      <PageHeader
        title="Settings"
        description="Manage your profile, notifications, WhatsApp connections, appearance, and account security."
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link href="/settings/workspace">Workspace &amp; Team Settings</Link>
          </Button>
        }
      />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full grid-cols-2 md:grid-cols-5 lg:w-[700px]">
          <TabsTrigger value="profile" className="flex items-center gap-2">
            <User className="h-4 w-4" />
            <span>Profile</span>
          </TabsTrigger>
          <TabsTrigger value="notifications" className="flex items-center gap-2">
            <Bell className="h-4 w-4" />
            <span>Notifications</span>
          </TabsTrigger>
          <TabsTrigger value="api" className="flex items-center gap-2">
            <CreditCard className="h-4 w-4" />
            <span>WhatsApp</span>
          </TabsTrigger>
          <TabsTrigger value="appearance" className="flex items-center gap-2">
            <Palette className="h-4 w-4" />
            <span>Appearance</span>
          </TabsTrigger>
          <TabsTrigger value="account" className="flex items-center gap-2">
            <Shield className="h-4 w-4" />
            <span>Account</span>
          </TabsTrigger>
        </TabsList>

        {/* Profile Settings */}
        <TabsContent value="profile">
          <Card>
            <CardHeader>
              <CardTitle>Profile Information</CardTitle>
              <CardDescription>
                Update your personal details associated with your BizWapp account.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="fullName">Full Name</Label>
                <Input
                  id="fullName"
                  name="fullName"
                  disabled={isLoading}
                  value={user.fullName}
                  onChange={handleChange}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email Address</Label>
                <Input id="email" name="email" type="email" value={user.email} disabled />
                <p className="text-xs text-muted-foreground">
                  Email is managed by your Solutioneers / SSO identity.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number</Label>
                <Input
                  id="phone"
                  name="phone"
                  disabled={isLoading}
                  value={user.phone}
                  onChange={handleChange}
                  placeholder="+1 555 0100"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="bio">Bio</Label>
                <Textarea
                  id="bio"
                  name="profileBio"
                  disabled={isLoading}
                  value={user.profileBio}
                  onChange={handleChange}
                  rows={3}
                  placeholder="Role or team notes..."
                />
              </div>
            </CardContent>
            <CardFooter className="flex justify-end">
              <Button
                onClick={() => void handleSaveProfile()}
                disabled={isLoading}
                className="bg-[#00875A] text-white hover:bg-[#064E3B]"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="mr-2 h-4 w-4" />
                    Save Changes
                  </>
                )}
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>

        {/* Notification Settings */}
        <TabsContent value="notifications">
          <Card>
            <CardHeader>
              <CardTitle>Notification Preferences</CardTitle>
              <CardDescription>
                Choose which operational alerts appear in your notification center for{" "}
                {activeWorkspace?.name || "this workspace"}.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                {
                  key: "inAppTemplates",
                  label: "Template Approvals & Rejections",
                  desc: "Receive alerts when Meta approves or rejects a message template.",
                },
                {
                  key: "inAppAccounts",
                  label: "WhatsApp Account & Quality Alerts",
                  desc: "Receive alerts if a connected phone number is flagged or disconnected.",
                },
                {
                  key: "inAppMessages",
                  label: "Inbound Conversation Alerts",
                  desc: "Receive in-app notifications for new customer messages.",
                },
                {
                  key: "inAppCampaigns",
                  label: "Campaign & Broadcast Summaries",
                  desc: "Receive completion summaries for bulk template dispatches.",
                },
                {
                  key: "inAppSystem",
                  label: "System & Workspace Updates",
                  desc: "Receive workspace membership and security notices.",
                },
              ].map((item) => {
                const k = item.key as keyof NotificationPreferencesState;
                return (
                  <div key={k} className="flex items-center justify-between gap-4 py-1">
                    <div>
                      <Label htmlFor={`set-${k}`} className="font-medium">
                        {item.label}
                      </Label>
                      <p className="text-sm text-muted-foreground">{item.desc}</p>
                    </div>
                    <Switch
                      id={`set-${k}`}
                      checked={notifPrefs[k]}
                      onCheckedChange={(checked) =>
                        setNotifPrefs((prev) => ({ ...prev, [k]: checked }))
                      }
                    />
                  </div>
                );
              })}
            </CardContent>
            <CardFooter className="flex justify-end">
              <Button
                onClick={() => void handleSaveNotifications()}
                disabled={isLoading}
                className="bg-[#00875A] text-white hover:bg-[#064E3B]"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="mr-2 h-4 w-4" />
                    Save Preferences
                  </>
                )}
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>

        {/* WhatsApp Business Settings */}
        <TabsContent value="api">
          <WhatsAppAccountsManager />
        </TabsContent>

        {/* Appearance Settings */}
        <TabsContent value="appearance">
          <Card>
            <CardHeader>
              <CardTitle>Appearance &amp; Locale</CardTitle>
              <CardDescription>
                Customize theme and regional display preferences.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <h3 className="text-lg font-medium">Theme</h3>
                <div className="grid grid-cols-3 gap-4">
                  <Button
                    type="button"
                    variant={theme === "light" ? "default" : "outline"}
                    className="flex h-24 flex-col items-center justify-center gap-2"
                    onClick={() => setTheme("light")}
                  >
                    <Sun className="h-6 w-6" />
                    <span>Light</span>
                  </Button>
                  <Button
                    type="button"
                    variant={theme === "dark" ? "default" : "outline"}
                    className="flex h-24 flex-col items-center justify-center gap-2"
                    onClick={() => setTheme("dark")}
                  >
                    <Moon className="h-6 w-6" />
                    <span>Dark</span>
                  </Button>
                  <Button
                    type="button"
                    variant={theme === "system" ? "default" : "outline"}
                    className="flex h-24 flex-col items-center justify-center gap-2"
                    onClick={() => setTheme("system")}
                  >
                    <Laptop className="h-6 w-6" />
                    <span>System</span>
                  </Button>
                </div>
              </div>

              <Separator />

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="language">Language</Label>
                  <Select value={language} onValueChange={setLanguage}>
                    <SelectTrigger id="language">
                      <SelectValue placeholder="Select language" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="en">English</SelectItem>
                      <SelectItem value="es">Spanish</SelectItem>
                      <SelectItem value="fr">French</SelectItem>
                      <SelectItem value="de">German</SelectItem>
                      <SelectItem value="pt">Portuguese</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="time-format">Time Format</Label>
                  <Select value={timeFormat} onValueChange={setTimeFormat}>
                    <SelectTrigger id="time-format">
                      <SelectValue placeholder="Select time format" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="12h">12-hour (AM/PM)</SelectItem>
                      <SelectItem value="24h">24-hour</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
            <CardFooter className="flex justify-between">
              <Button type="button" variant="outline" onClick={handleResetAppearance}>
                Reset to Default
              </Button>
              <Button
                type="button"
                disabled={isLoading}
                onClick={() => void handleSaveAppearance()}
                className="bg-[#00875A] text-white hover:bg-[#064E3B]"
              >
                <Save className="mr-2 h-4 w-4" />
                Save Changes
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>

        {/* Account Settings */}
        <TabsContent value="account">
          <Card>
            <CardHeader>
              <CardTitle>Account &amp; Security</CardTitle>
              <CardDescription>
                Manage your workspace access, linked authentication providers, and data controls.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <h3 className="text-lg font-medium">Active Workspace</h3>
                <div className="flex flex-col justify-between gap-3 rounded-lg border p-4 sm:flex-row sm:items-center">
                  <div>
                    <h4 className="font-medium">
                      {activeWorkspace?.name || "Default Workspace"}
                    </h4>
                    <p className="text-sm capitalize text-muted-foreground">
                      Role: {activeRole || "member"}
                      {security ? ` · ${security.activeWorkspaces} active workspace(s)` : ""}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" asChild>
                    <Link href="/settings/workspace">Manage Workspace &amp; Team</Link>
                  </Button>
                </div>
              </div>

              <Separator />

              <div className="space-y-4">
                <h3 className="text-lg font-medium">Linked Sign-In Methods</h3>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="outline" className="gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#00875A]" />
                    Primary: {security?.authProvider || authUser?.authProvider || "Centralized"}
                  </Badge>
                  {security?.linkedProviders.oidc && (
                    <Badge className="bg-[#D1FAE5] text-[#064E3B]">Solutioneers SSO</Badge>
                  )}
                  {security?.linkedProviders.google && (
                    <Badge variant="outline">Google</Badge>
                  )}
                  {security?.linkedProviders.facebook && (
                    <Badge variant="outline">Facebook</Badge>
                  )}
                  {security?.linkedProviders.password && (
                    <Badge variant="outline">Email &amp; Password</Badge>
                  )}
                </div>

                <div className="flex flex-wrap gap-3 pt-1">
                  <Button variant="outline" asChild>
                    <Link href="/forgot-password">Reset Password</Link>
                  </Button>
                  <Button variant="outline" asChild>
                    <Link href="/auth/link-account">Link Sign-In Provider</Link>
                  </Button>
                </div>
              </div>

              <Separator />

              <div className="space-y-4">
                <h3 className="text-lg font-medium text-destructive">
                  Session &amp; Data Deletion
                </h3>
                <div className="flex flex-wrap gap-3">
                  <Button variant="destructive" onClick={handleLogout}>
                    <LogOut className="mr-2 h-4 w-4" />
                    Sign Out
                  </Button>
                  <Button
                    variant="outline"
                    className="border-destructive text-destructive"
                    asChild
                  >
                    <Link href="/data-deletion">Data &amp; Account Deletion</Link>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </PageContainer>
  );
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <PageContainer>
          <LoadingState label="Loading settings..." />
        </PageContainer>
      }
    >
      <SettingsPageInner />
    </Suspense>
  );
}
