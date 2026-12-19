"use client";

import type React from "react";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { PageContainer, PageHeader } from "@/components/layout/PagePrimitives";
import { WorkflowsOverviewTab } from "@/components/workflows/WorkflowsOverviewTab";
import usePrefetchQuery from "../../hooks/api/useFetchQuery";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  MessageSquare,
  Zap,
  Edit,
  Trash2,
  Plus,
  Play,
  Pause,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useWhatsAppTemplates } from "@/hooks/api/getTemplate";
import usePostData from "@/hooks/api/usePostData";
import { useDeleteGoogleSheet } from "../../hooks/api/useDeleteGoogleSheet";
import { useQueryClient } from "@tanstack/react-query";
import convertIntervalToForm from "../../lib/convertIntervalToForm";
import useUpdateData, { useUpdateGoogleSheet } from "../../hooks/api/useUpdateGoogleSheet";
import usePutData from "@/hooks/api/usePutData";

interface AutomationFormData {
  configName: string;
  googleSheetUrl: string;
  mode: "immediate" | "frequency";
  intervalNumber: number;
  intervalUnit: "minutes" | "hours" | "days" | "seconds";
  templateName: string;
  phoneNumberId?: string;
}

interface AutomationConfig extends AutomationFormData {
  _id?: string;
  id: string;
  name: string;
  sheetUrl?: string;
  interval?: number;
  lastFetchedAt?: string;
  status: "active" | "paused" | "stopped";
  createdAt: string;
  lastRun?: string;
  messagesSent: number;
}

export default function AutomationPage() {
  const { whatsappAccounts } = useWorkspace();
  const [formData, setFormData] = useState<AutomationFormData>({
    configName: "",
    googleSheetUrl: "",
    mode: "immediate",
    intervalNumber: 1,
    intervalUnit: "hours",
    templateName: "",
    phoneNumberId: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<
    "idle" | "success" | "error"
  >("idle");
  const [errors, setErrors] = useState<Partial<Record<keyof AutomationFormData, string>>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("workflows");
  const [template, setTemplate] = useState<any[] | null>(null);
  const [userId, setUserId] = useState(null);
  const [googleSheets, setGoogleSheets] = useState<AutomationConfig[] | null>(
    null
  );

  // Mock existing configurations
  const [automationConfigs, setAutomationConfigs] = useState<
    AutomationConfig[]
  >([
  ]);  

  const { data: whatsappTemplates } = useWhatsAppTemplates();
  useEffect(() => {
    setTemplate(whatsappTemplates?.data);
  }, [whatsappTemplates]);

  const { mutate } = usePostData(
    "/api/auth/add-google-sheet-contacts-send-temp"
  );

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

  const { data: googleSheetsData, refetch } = usePrefetchQuery(
    "googleSheets",
    userId ? `/api/auth/get-google-sheet-info/${userId}` : null
  );

  useEffect(() => {
    if (googleSheetsData) {
      setGoogleSheets(googleSheetsData.allGoogleSheetsInfo);
    }
  }, [googleSheetsData]);

  console.log("GoogleSheets", googleSheets);

  const validateForm = (): boolean => {
    const newErrors: Partial<Record<keyof AutomationFormData, string>> = {};

    if (!formData.googleSheetUrl.trim()) {
      newErrors.googleSheetUrl = "Google Sheet URL is required";
    } else if (!isValidGoogleSheetUrl(formData.googleSheetUrl)) {
      newErrors.googleSheetUrl = "Please enter a valid Google Sheet URL";
    }

    if (!formData.templateName) {
      newErrors.templateName = "Please select a template";
    }

    if (formData.mode === "frequency") {
      if (formData.intervalNumber < 1) {
        newErrors.intervalNumber = "Interval must be at least 1";
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const isValidGoogleSheetUrl = (url: string): boolean => {
    const googleSheetRegex =
      /^https:\/\/docs\.google\.com\/spreadsheets\/d\/[a-zA-Z0-9-_]+/;
    return googleSheetRegex.test(url);
  };

  const { mutate: updateSheet } = useUpdateGoogleSheet();

  const handleSubmit = async (e: React.FormEvent) => {
    console.log("nbkhbkjsdbjnsj");

    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);
    setSubmitStatus("idle");

    try {
      if (editingId) {
        const payload = {
          userId,
          configName: formData.configName,
          sheetUrl: formData.googleSheetUrl,
          mode: formData.mode,
          ...(formData.mode === "frequency" && {
            interval: {
              number: formData.intervalNumber,
              unit: formData.intervalUnit,
            },
          }),
          templateName: formData.templateName,
          ...(formData.phoneNumberId ? { phoneNumberId: formData.phoneNumberId } : {}),
          createdAt: new Date().toISOString(),
        };

        // ✅ Use mutate from hook
        updateSheet(
          { id: editingId, updateData: payload },
          {
            onSuccess: () => {
              console.log("✅ Updated successfully!");
              refetch()
              setSubmitStatus("success");
            },
            onError: () => {
              setSubmitStatus("error");
            },
          }
        );
      } else {
        const payload = {
          userId,
          configName: formData.configName,
          sheetUrl: formData.googleSheetUrl,
          mode: formData.mode,
          ...(formData.mode === "frequency" && {
            interval: {
              number: formData.intervalNumber,
              unit: formData.intervalUnit,
            },
          }),
          templateName: formData.templateName,
          ...(formData.phoneNumberId ? { phoneNumberId: formData.phoneNumberId } : {}),
          createdAt: new Date().toISOString(),
          status: "active",
        };

        console.log("Submitting automation config:", payload);

        mutate(payload, {
          onSuccess(data) {
            console.log("success", data);
            refetch();
          },
          onError(err) {
            console.log("Error", err);
          },
        });
      }

      // Simulate API delay
      await new Promise((resolve) => setTimeout(resolve, 2000));

      if (editingId) {
        // Update existing configuration
        setAutomationConfigs((prev) =>
          prev.map((config) =>
            config.id === editingId
              ? {
                  ...config,
                  ...formData,
                  name: `Updated ${formData.templateName} Campaign`,
                }
              : config
          )
        );
        setEditingId(null);
        setSubmitStatus("success");
      } else {
        // Create new configuration
        const newConfig: AutomationConfig = {
          id: `auto-${Date.now()}`,
          name: `${formData.templateName} Campaign`,
          ...formData,
          status: "active",
          createdAt: new Date().toISOString(),
          messagesSent: 0,
        };
        setAutomationConfigs((prev) => [...prev, newConfig]);
        setSubmitStatus("success");
      }

      // Reset form after success
      setTimeout(() => {
        setFormData({
          configName: "",
          googleSheetUrl: "",
          mode: "immediate",
          intervalNumber: 1,
          intervalUnit: "hours",
          templateName: "",
        });
        setSubmitStatus("idle");
        setActiveTab("manage");
      }, 2000);
    } catch (error) {
      console.error("Error submitting automation:", error);
      setSubmitStatus("error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (config: AutomationConfig) => {
    console.log("config", config);
    const { intervalNumber, intervalUnit } = convertIntervalToForm(
      config.interval ?? config.intervalNumber
    );

    console.log("intervalNumber", intervalNumber);
    console.log("intervalUnit", intervalUnit);

    setFormData({
      configName: config.configName,
      googleSheetUrl: config.sheetUrl || config.googleSheetUrl || "",
      mode: config.mode,
      intervalNumber: intervalNumber,
      intervalUnit: intervalUnit as AutomationFormData["intervalUnit"],
      templateName: config.templateName,
    });

    setEditingId(config._id || config.id);
    setActiveTab("create");
  };

  const handleDelete = (id: string) => {
    console.log("id", id);

    setDeletingId(id);
    setDeleteDialogOpen(true);
  };

  const { mutate: deleteSheet } = useDeleteGoogleSheet();

  const queryClient = useQueryClient();

  const confirmDelete = async () => {
    if (!deletingId) return;

    try {
      // Simulate API call;

      deleteSheet(deletingId);
      await new Promise((resolve) => setTimeout(resolve, 1000));

      setAutomationConfigs((prev) =>
        prev.filter((config) => config.id !== deletingId)
      );
      setDeleteDialogOpen(false);
      setDeletingId(null);
      queryClient.invalidateQueries({ queryKey: ["googleSheets"] });
    } catch (error) {
      console.error("Error deleting automation:", error);
    }
  };

  const toggleStatus = async (id: string, newStatus: "active" | "paused") => {
    try {
      setAutomationConfigs((prev) =>
        prev.map((config) =>
          config.id === id ? { ...config, status: newStatus } : config
        )
      );
    } catch (error) {
      console.error("Error updating status:", error);
    }
  };

  const getIntervalText = (googleSheets?: AutomationConfig) => {
    const data = googleSheets || formData;
    if (data.mode === "frequency") {
      const intervalValue =
        "interval" in data && data.interval !== undefined
          ? data.interval
          : data.intervalNumber;
      return `Every ${intervalValue} minutes`;
    }
    return "Immediately";
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return (
          <Badge className="bg-green-100 text-green-800 hover:bg-green-100">
            Active
          </Badge>
        );
      case "paused":
        return (
          <Badge className="bg-yellow-100 text-yellow-800 hover:bg-yellow-100">
            Paused
          </Badge>
        );
      case "stopped":
        return (
          <Badge className="bg-red-100 text-red-800 hover:bg-red-100">
            Stopped
          </Badge>
        );
      default:
        return (
          <Badge className="bg-green-100 text-green-800 hover:bg-green-100">
            Active
          </Badge>
        );
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <PageContainer>
      <PageHeader
        title="Automate Your Message Sending"
        description="Set up and manage automated messaging based on Google Sheets data."
        badge={
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#00875A]/10 text-[#00875A]">
            <Zap className="h-4 w-4" />
          </div>
        }
      />

      <Tabs
        value={activeTab}
        onValueChange={setActiveTab}
        className="space-y-6"
      >
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="workflows" className="flex items-center gap-2">
            <Zap className="h-4 w-4" />
            Visual Workflows
          </TabsTrigger>
          <TabsTrigger value="create" className="flex items-center gap-2">
            <Plus className="h-4 w-4" />
            {editingId ? "Edit Sheet Sync" : "Google Sheet Sync"}
          </TabsTrigger>
          <TabsTrigger value="manage" className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4" />
            Sheet Automations ({googleSheets?.length ?? 0})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="workflows">
          <WorkflowsOverviewTab />
        </TabsContent>

        <TabsContent value="create">
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <MessageSquare className="h-5 w-5" />
                    {editingId
                      ? "Edit Automation Configuration"
                      : "Automation Configuration"}
                  </CardTitle>
                  <CardDescription>
                    {editingId
                      ? "Update your automation settings"
                      : "Configure how and when messages should be sent to contacts from your Google Sheet"}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="space-y-2">
                      <Label
                        htmlFor="configName"
                        className="flex items-center gap-2"
                      >
                        <FileSpreadsheet className="h-4 w-4" />
                        Configuration Name
                      </Label>
                      <Input
                        id="configName"
                        type="text"
                        placeholder="Enter Configuration Name"
                        value={formData.configName}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            configName: e.target.value,
                          })
                        }
                        className={
                          errors.configName ? "border-destructive" : ""
                        }
                      />
                      {errors.configName && (
                        <p className="text-sm text-destructive">
                          {errors.configName}
                        </p>
                      )}
                    </div>

                    {/* Google Sheet URL Input */}
                    <div className="space-y-2">
                      <Label
                        htmlFor="googleSheetUrl"
                        className="flex items-center gap-2"
                      >
                        <FileSpreadsheet className="h-4 w-4" />
                        Google Sheet URL
                      </Label>
                      <Input
                        id="googleSheetUrl"
                        type="url"
                        placeholder="https://docs.google.com/spreadsheets/d/your-sheet-id"
                        value={formData.googleSheetUrl}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            googleSheetUrl: e.target.value,
                          })
                        }
                        className={
                          errors.googleSheetUrl ? "border-destructive" : ""
                        }
                      />
                      {errors.googleSheetUrl && (
                        <p className="text-sm text-destructive">
                          {errors.googleSheetUrl}
                        </p>
                      )}
                      <p className="text-sm text-muted-foreground">
                        Make sure your Google Sheet is publicly accessible or
                        shared with our service account
                      </p>
                    </div>

                    <Separator />

                    {/* Mode Selection */}
                    <div className="space-y-4">
                      <Label className="flex items-center gap-2">
                        <Clock className="h-4 w-4" />
                        Sending Mode
                      </Label>
                      <RadioGroup
                        value={formData.mode}
                        onValueChange={(value: "immediate" | "frequency") =>
                          setFormData({ ...formData, mode: value })
                        }
                        className="space-y-3"
                      >
                        <div className="flex items-center space-x-3 rounded-lg border p-4">
                          <RadioGroupItem value="immediate" id="immediate" />
                          <div className="flex-1">
                            <Label htmlFor="immediate" className="font-medium">
                              Send immediately when contact added
                            </Label>
                            <p className="text-sm text-muted-foreground">
                              Messages will be sent as soon as a new contact is
                              detected in the sheet
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center space-x-3 rounded-lg border p-4">
                          <RadioGroupItem value="frequency" id="frequency" />
                          <div className="flex-1">
                            <Label htmlFor="frequency" className="font-medium">
                              Send with time frequency
                            </Label>
                            <p className="text-sm text-muted-foreground">
                              Messages will be sent at regular intervals to new
                              contacts
                            </p>
                          </div>
                        </div>
                      </RadioGroup>
                    </div>

                    {/* Conditional Interval Input */}
                    {formData.mode === "frequency" && (
                      <div className="space-y-4 rounded-lg border bg-muted/50 p-4">
                        <Label className="text-sm font-medium">
                          Frequency Settings
                        </Label>
                        <div className="flex gap-3">
                          <div className="flex-1">
                            <Label htmlFor="intervalNumber" className="text-sm">
                              Every
                            </Label>
                            <Input
                              id="intervalNumber"
                              type="number"
                              min="1"
                              max="999"
                              value={formData.intervalNumber}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  intervalNumber:
                                    Number.parseInt(e.target.value) || 1,
                                })
                              }
                              className={
                                errors.intervalNumber
                                  ? "border-destructive"
                                  : ""
                              }
                            />
                            {errors.intervalNumber && (
                              <p className="text-sm text-destructive mt-1">
                                {errors.intervalNumber}
                              </p>
                            )}
                          </div>
                          <div className="flex-1">
                            <Label htmlFor="intervalUnit" className="text-sm">
                              Unit
                            </Label>
                            <Select
                              value={formData.intervalUnit}
                              onValueChange={(
                                value: "minutes" | "hours" | "days"
                              ) =>
                                setFormData({
                                  ...formData,
                                  intervalUnit: value,
                                })
                              }
                            >
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="minutes">Minutes</SelectItem>
                                <SelectItem value="hours">Hours</SelectItem>
                                <SelectItem value="days">Days</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                      </div>
                    )}

                    <Separator />

                    {/* Template Selection */}
                    <div className="space-y-2">
                      <Label htmlFor="templateName">Message Template</Label>
                      <Select
                        value={formData.templateName}
                        onValueChange={(value) =>
                          setFormData({ ...formData, templateName: value })
                        }
                      >
                        <SelectTrigger
                          className={
                            errors.templateName ? "border-destructive" : ""
                          }
                        >
                          <SelectValue placeholder="Select a template" />
                        </SelectTrigger>
                        <SelectContent>
                          {template?.map((template) => (
                            <SelectItem key={template.id} value={template.name}>
                              <div className="flex flex-col">
                                <span className="font-medium">
                                  {template.name}
                                </span>
                                <span className="text-sm text-muted-foreground">
                                  {template.description}
                                </span>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {errors.templateName && (
                        <p className="text-sm text-destructive">
                          {errors.templateName}
                        </p>
                      )}
                    </div>

                    {whatsappAccounts.length > 0 && (
                      <div className="space-y-2">
                        <Label htmlFor="phoneNumberId">WhatsApp Sender / Provider</Label>
                        <Select
                          value={formData.phoneNumberId || "default"}
                          onValueChange={(value) =>
                            setFormData({
                              ...formData,
                              phoneNumberId: value === "default" ? "" : value,
                            })
                          }
                        >
                          <SelectTrigger id="phoneNumberId">
                            <SelectValue placeholder="Workspace Default Sender" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="default">Workspace Default Sender</SelectItem>
                            {whatsappAccounts.map((acc) => (
                              <SelectItem key={acc.id} value={acc.phoneNumberId}>
                                {acc.verifiedName || acc.displayPhoneNumber || acc.phoneNumberId} (
                                {acc.provider === "twilio" ? "Twilio BYOC" : "Meta"}
                                {acc.isSandbox ? " · Sandbox" : ""})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}

                    {/* Submit Status */}
                    {submitStatus === "success" && (
                      <Alert className="border-green-200 bg-green-50">
                        <CheckCircle2 className="h-4 w-4 text-green-600" />
                        <AlertDescription className="text-green-800">
                          {editingId
                            ? "Automation updated successfully!"
                            : "Automation configured successfully! Your messages will be sent according to the settings."}
                        </AlertDescription>
                      </Alert>
                    )}

                    {submitStatus === "error" && (
                      <Alert variant="destructive">
                        <AlertCircle className="h-4 w-4" />
                        <AlertDescription>
                          Failed to {editingId ? "update" : "configure"}{" "}
                          automation. Please try again or contact support.
                        </AlertDescription>
                      </Alert>
                    )}

                    {/* Submit Button */}
                    <div className="flex gap-3">
                      <Button
                        type="submit"
                        className="flex-1"
                        disabled={isSubmitting}
                        size="lg"
                      >
                        {isSubmitting ? (
                          <>
                            <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-background border-t-transparent" />
                            {editingId ? "Updating..." : "Configuring..."}
                          </>
                        ) : (
                          <>
                            <Zap className="mr-2 h-4 w-4" />
                            {editingId
                              ? "Update Automation"
                              : "Start Automation"}
                          </>
                        )}
                      </Button>
                      {editingId && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {
                            setEditingId(null);
                            setFormData({
                              configName: "",
                              googleSheetUrl: "",
                              mode: "immediate",
                              intervalNumber: 1,
                              intervalUnit: "hours",
                              templateName: "",
                            });
                          }}
                        >
                          Cancel
                        </Button>
                      )}
                    </div>
                  </form>
                </CardContent>
              </Card>
            </div>

            {/* Preview Panel */}
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">
                    Configuration Preview
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">
                      Data Source
                    </Label>
                    <p className="text-sm">
                      {formData.googleSheetUrl
                        ? "Google Sheet Connected"
                        : "No sheet connected"}
                    </p>
                  </div>

                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">
                      Sending Mode
                    </Label>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          formData.mode === "immediate"
                            ? "default"
                            : "secondary"
                        }
                      >
                        {getIntervalText()}
                      </Badge>
                    </div>
                  </div>

                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">
                      Template
                    </Label>
                    <p className="text-sm">
                      {formData.templateName || "No template selected"}
                    </p>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">How it Works</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm text-muted-foreground">
                  <div className="flex items-start gap-3">
                    <div className="inline-flex size-6 aspect-square shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-base  leading-none">
                      1
                    </div>
                    <p>Connect your Google Sheet with contact information</p>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="inline-flex size-6 aspect-square shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-base  leading-none">
                      2
                    </div>
                    <p>
                      Choose when to send messages (immediately or with
                      intervals)
                    </p>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="inline-flex size-6 aspect-square shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-base  leading-none">
                      3
                    </div>
                    <p>Select the message template to send</p>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="inline-flex size-6 aspect-square shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-base leading-none">
                      4
                    </div>
                    <p>Messages are automatically sent to new contacts</p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="manage">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5" />
                Existing Automations
              </CardTitle>
              <CardDescription>
                Manage your active automation configurations
              </CardDescription>
            </CardHeader>
            <CardContent>
              {googleSheets?.length === 0 ? (
                <div className="text-center py-12">
                  <Zap className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-medium mb-2">
                    No automations configured
                  </h3>
                  <p className="text-muted-foreground mb-4">
                    Create your first automation to get started
                  </p>
                  <Button onClick={() => setActiveTab("create")}>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Automation
                  </Button>
                </div>
              ) : (
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Template</TableHead>
                        <TableHead>Mode</TableHead>
                        <TableHead>Status</TableHead>
                        {/* <TableHead>Messages Sent</TableHead> */}
                        <TableHead>Last Run</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {googleSheets?.map((config) => (
                        <TableRow key={config.id}>
                          <TableCell className="font-medium">
                            {config.configName}
                          </TableCell>
                          <TableCell>{config.templateName}</TableCell>
                          <TableCell>
                            <Badge variant="outline">
                              {getIntervalText(config)}
                            </Badge>
                          </TableCell>
                          <TableCell>{getStatusBadge(config.status)}</TableCell>
                          {/* <TableCell>{config.messagesSent}</TableCell> */}
                          <TableCell>
                            {config.lastFetchedAt
                              ? formatDate(config.lastFetchedAt)
                              : "Never"}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              {config.status === "active" ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    toggleStatus(config.id, "paused")
                                  }
                                >
                                  <Pause className="h-3 w-3" />
                                </Button>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    toggleStatus(config.id, "active")
                                  }
                                >
                                  <Play className="h-3 w-3" />
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleEdit(config)}
                              >
                                <Edit className="h-3 w-3" />
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleDelete(config._id || config.id)}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Automation</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this automation? This action
              cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button variant="destructive" onClick={confirmDelete}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
