"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit,
  Eye,
  Loader2,
  MessageSquare,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Search,
  Tag,
  Trash,
  Upload,
  X,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ContactDetailsSheet } from "@/components/contacts/ContactDetailsSheet";
import { ImportContactsDialog } from "@/components/contacts/ImportContactsDialog";
import { useAuth } from "@/contexts/AuthContext";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { useToast } from "@/hooks/use-toast";
import {
  type ConsentStatus,
  type ContactRecord,
  type ContactStatus,
  type SegmentRecord,
  bulkDeleteContacts,
  bulkUpdateContactStatus,
  bulkUpdateContactTags,
  createContact,
  createSegment,
  deleteContactById,
  deleteSegment,
  exportContactsCsvFile,
  fetchContacts,
  fetchSegments,
  updateContactById,
} from "@/lib/contacts-api";
import { PageContainer, PageHeader } from "@/components/layout/PagePrimitives";
import { fetchCustomFields, type CustomFieldDefinitionSummary } from "@/lib/enterprise-api";

export default function ContactsPage() {
  const { user } = useAuth();
  const { activeWorkspaceId, workspaceEpoch, canWrite } = useWorkspace();
  const { toast } = useToast();

  const userId = user?.id || null;

  // Query & filter state
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [tagFilter, setTagFilter] = useState("all");
  const [consentFilter, setConsentFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"createdAt" | "name" | "status" | "lastContact">("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const limit = 25;

  // Data state
  const [contacts, setContacts] = useState<ContactRecord[]>([]);
  const [availableTags, setAvailableTags] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [segments, setSegments] = useState<SegmentRecord[]>([]);

  // Selection & dialogs
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [detailsContactId, setDetailsContactId] = useState<string | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Add / Edit modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<ContactRecord | null>(null);
  const [formName, setFormName] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formTags, setFormTags] = useState("");
  const [formStatus, setFormStatus] = useState<ContactStatus>("Active");
  const [formConsent, setFormConsent] = useState<ConsentStatus>("unknown");
  const [formNotes, setFormNotes] = useState("");
  const [formCustomFields, setFormCustomFields] = useState<Record<string, string>>({});
  const [customFieldDefs, setCustomFieldDefs] = useState<CustomFieldDefinitionSummary[]>([]);
  const [savingForm, setSavingForm] = useState(false);

  useEffect(() => {
    if (!activeWorkspaceId) {
      setCustomFieldDefs([]);
      return;
    }
    fetchCustomFields(activeWorkspaceId)
      .then((defs) => setCustomFieldDefs(defs))
      .catch(() => {});
  }, [activeWorkspaceId, workspaceEpoch]);

  // Delete confirmation modal
  const [deleteTargets, setDeleteTargets] = useState<ContactRecord[]>([]);
  const [deleting, setDeleting] = useState(false);

  // Bulk tags modal
  const [bulkTagOpen, setBulkTagOpen] = useState(false);
  const [bulkTagInput, setBulkTagInput] = useState("");
  const [bulkTagMode, setBulkTagMode] = useState<"add" | "remove">("add");
  const [applyingBulk, setApplyingBulk] = useState(false);

  // Save segment modal
  const [segmentDialogOpen, setSegmentDialogOpen] = useState(false);
  const [segmentName, setSegmentName] = useState("");
  const [savingSegment, setSavingSegment] = useState(false);

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1);
      setSearchQuery(searchInput);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadContacts = useCallback(async () => {
    if (!userId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetchContacts({
        userId,
        page,
        limit,
        search: searchQuery,
        status: statusFilter,
        tag: tagFilter,
        consent: consentFilter,
        sortBy,
        sortOrder,
      });
      setContacts(Array.isArray(res.contacts) ? res.contacts : []);
      setAvailableTags(Array.isArray(res.availableTags) ? res.availableTags : []);
      setTotal(res.pagination?.total ?? 0);
      setTotalPages(res.pagination?.totalPages ?? 1);
      setSelectedIds([]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load contacts");
    } finally {
      setLoading(false);
    }
  }, [userId, page, searchQuery, statusFilter, tagFilter, consentFilter, sortBy, sortOrder]);

  const loadSegments = useCallback(async () => {
    if (!userId) return;
    try {
      const res = await fetchSegments();
      setSegments(Array.isArray(res.segments) ? res.segments : []);
    } catch {
      // Non-fatal
    }
  }, [userId]);

  useEffect(() => {
    void loadContacts();
  }, [loadContacts, activeWorkspaceId, workspaceEpoch]);

  useEffect(() => {
    void loadSegments();
  }, [loadSegments, activeWorkspaceId, workspaceEpoch]);

  const openAddDialog = () => {
    setEditingContact(null);
    setFormName("");
    setFormPhone("");
    setFormEmail("");
    setFormTags("");
    setFormStatus("Active");
    setFormConsent("unknown");
    setFormNotes("");
    setFormCustomFields({});
    setFormOpen(true);
  };

  const openEditDialog = (contact: ContactRecord) => {
    setEditingContact(contact);
    setFormName(contact.name);
    setFormPhone(contact.normalizedPhone || contact.phone);
    setFormEmail(contact.email || "");
    setFormTags((contact.tags || []).join(", "));
    setFormStatus(contact.status || "Active");
    setFormConsent(contact.whatsappOptIn?.status || "unknown");
    setFormNotes(contact.notes || "");
    const cf: Record<string, string> = {};
    if (contact.customFields) {
      for (const [k, v] of Object.entries(contact.customFields)) {
        if (v !== undefined && v !== null) cf[k] = String(v);
      }
    }
    setFormCustomFields(cf);
    setFormOpen(true);
  };

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || savingForm) return;
    const tags = formTags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    setSavingForm(true);
    try {
      if (editingContact) {
        await updateContactById(editingContact._id, {
          name: formName.trim(),
          phone: formPhone.trim(),
          email: formEmail.trim(),
          tags,
          status: formStatus,
          notes: formNotes.trim(),
          customFields: formCustomFields,
        });
        toast({ title: "Contact updated" });
      } else {
        await createContact(userId, {
          name: formName.trim(),
          phone: formPhone.trim(),
          email: formEmail.trim() || undefined,
          tags,
          status: formStatus,
          optInStatus: formConsent,
          notes: formNotes.trim(),
          customFields: formCustomFields,
        });
        toast({ title: "Contact created" });
      }
      setFormOpen(false);
      await loadContacts();
    } catch (err: unknown) {
      toast({
        title: editingContact ? "Update failed" : "Creation failed",
        description: err instanceof Error ? err.message : "Could not save contact",
        variant: "destructive",
      });
    } finally {
      setSavingForm(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (deleteTargets.length === 0 || deleting) return;
    setDeleting(true);
    try {
      if (deleteTargets.length === 1) {
        await deleteContactById(deleteTargets[0]._id);
      } else {
        await bulkDeleteContacts(deleteTargets.map((c) => c._id));
      }
      toast({
        title: "Contacts deleted",
        description: `Deleted ${deleteTargets.length} contact(s).`,
      });
      setDeleteTargets([]);
      await loadContacts();
    } catch (err: unknown) {
      toast({
        title: "Delete failed",
        description: err instanceof Error ? err.message : "Could not delete contacts",
        variant: "destructive",
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleBulkTagsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const tags = bulkTagInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    if (tags.length === 0 || selectedIds.length === 0 || applyingBulk) return;

    setApplyingBulk(true);
    try {
      await bulkUpdateContactTags({
        contactIds: selectedIds,
        ...(bulkTagMode === "add" ? { addTags: tags } : { removeTags: tags }),
      });
      toast({ title: "Tags updated" });
      setBulkTagOpen(false);
      setBulkTagInput("");
      await loadContacts();
    } catch (err: unknown) {
      toast({
        title: "Bulk tag failed",
        description: err instanceof Error ? err.message : "Could not update tags",
        variant: "destructive",
      });
    } finally {
      setApplyingBulk(false);
    }
  };

  const handleBulkStatus = async (payload: { status?: ContactStatus; optInStatus?: ConsentStatus }) => {
    if (selectedIds.length === 0 || applyingBulk) return;
    setApplyingBulk(true);
    try {
      await bulkUpdateContactStatus({ contactIds: selectedIds, ...payload });
      toast({ title: "Contacts updated" });
      await loadContacts();
    } catch (err: unknown) {
      toast({
        title: "Bulk update failed",
        description: err instanceof Error ? err.message : "Could not update contacts",
        variant: "destructive",
      });
    } finally {
      setApplyingBulk(false);
    }
  };

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      await exportContactsCsvFile({
        search: searchQuery,
        status: statusFilter,
        tag: tagFilter,
        consent: consentFilter,
        sortBy,
        sortOrder,
      });
      toast({ title: "Export ready", description: "Downloaded contacts CSV." });
    } catch (err: unknown) {
      toast({
        title: "Export failed",
        description: err instanceof Error ? err.message : "Could not export contacts",
        variant: "destructive",
      });
    } finally {
      setExporting(false);
    }
  };

  const handleSaveSegment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!segmentName.trim() || savingSegment) return;
    setSavingSegment(true);
    try {
      await createSegment({
        name: segmentName.trim(),
        filters: {
          search: searchQuery,
          status: statusFilter,
          tags: tagFilter !== "all" ? [tagFilter] : [],
          consent: consentFilter,
        },
      });
      toast({ title: "Segment saved" });
      setSegmentName("");
      setSegmentDialogOpen(false);
      await loadSegments();
    } catch (err: unknown) {
      toast({
        title: "Failed to save segment",
        description: err instanceof Error ? err.message : "Could not create segment",
        variant: "destructive",
      });
    } finally {
      setSavingSegment(false);
    }
  };

  const applySegment = (seg: SegmentRecord) => {
    setPage(1);
    setSearchInput(seg.filters?.search || "");
    setSearchQuery(seg.filters?.search || "");
    setStatusFilter(seg.filters?.status || "all");
    setTagFilter(seg.filters?.tags?.[0] || "all");
    setConsentFilter(seg.filters?.consent || "all");
  };

  const allOnPageSelected =
    contacts.length > 0 && contacts.every((c) => selectedIds.includes(c._id));

  return (
    <PageContainer>
      <PageHeader
        title="Contacts"
        description="Manage workspace contacts, segments, tags, and WhatsApp opt-in consent."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              disabled={exporting}
              onClick={() => void handleExport()}
            >
              {exporting ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Download className="mr-1.5 h-4 w-4" />
              )}
              Export CSV
            </Button>
            {canWrite && (
              <>
                <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
                  <Upload className="mr-1.5 h-4 w-4" />
                  Import CSV/XLSX
                </Button>
                <Button
                  size="sm"
                  onClick={openAddDialog}
                  className="bg-[#00875A] text-white hover:bg-[#064E3B]"
                >
                  <Plus className="mr-1.5 h-4 w-4" />
                  Add Contact
                </Button>
              </>
            )}
          </>
        }
      />

        {/* Saved Segments Strip */}
        {(segments.length > 0 || canWrite) && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground flex items-center gap-1">
              <Bookmark className="h-3.5 w-3.5" /> Segments:
            </span>
            {segments.map((seg) => (
              <div
                key={seg._id}
                className="inline-flex items-center rounded-full border bg-background px-2.5 py-1 text-xs gap-1.5"
              >
                <button
                  type="button"
                  onClick={() => applySegment(seg)}
                  className="font-medium hover:text-[#00875A]"
                >
                  {seg.name}
                </button>
                {canWrite && (
                  <button
                    type="button"
                    aria-label={`Delete segment ${seg.name}`}
                    onClick={() => void deleteSegment(seg._id).then(loadSegments)}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            ))}
            {canWrite && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 text-xs"
                onClick={() => setSegmentDialogOpen(true)}
              >
                + Save current filter
              </Button>
            )}
          </div>
        )}

        {/* Search & Filters */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
          <div className="relative md:col-span-5">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search name, phone, email, or tag..."
              className="pl-8"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
          <div className="md:col-span-2">
            <Select
              value={tagFilter}
              onValueChange={(v) => {
                setPage(1);
                setTagFilter(v);
              }}
            >
              <SelectTrigger><SelectValue placeholder="All tags" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Tags</SelectItem>
                {availableTags.map((t) => (
                  <SelectItem key={t} value={t}>{t}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="md:col-span-3">
            <Select
              value={consentFilter}
              onValueChange={(v) => {
                setPage(1);
                setConsentFilter(v);
              }}
            >
              <SelectTrigger><SelectValue placeholder="All consent" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Consent</SelectItem>
                <SelectItem value="opted_in">Opted In</SelectItem>
                <SelectItem value="unknown">Consent Unknown</SelectItem>
                <SelectItem value="opted_out">Opted Out</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="md:col-span-2">
            <Select
              value={`${sortBy}:${sortOrder}`}
              onValueChange={(v) => {
                const [field, ord] = v.split(":");
                setSortBy(field as typeof sortBy);
                setSortOrder(ord as typeof sortOrder);
              }}
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="createdAt:desc">Newest first</SelectItem>
                <SelectItem value="createdAt:asc">Oldest first</SelectItem>
                <SelectItem value="name:asc">Name (A-Z)</SelectItem>
                <SelectItem value="name:desc">Name (Z-A)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Status Tabs & Bulk Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <Tabs
            value={statusFilter}
            onValueChange={(v) => {
              setPage(1);
              setStatusFilter(v);
            }}
          >
            <TabsList>
              <TabsTrigger value="all">All ({total})</TabsTrigger>
              <TabsTrigger value="Active">Active</TabsTrigger>
              <TabsTrigger value="Inactive">Inactive</TabsTrigger>
              <TabsTrigger value="Blocked">Blocked</TabsTrigger>
            </TabsList>
          </Tabs>

          {canWrite && selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/40 px-3 py-1.5 text-xs">
              <span className="font-medium">{selectedIds.length} selected</span>
              <Button size="sm" variant="outline" className="h-7" onClick={() => setBulkTagOpen(true)}>
                <Tag className="mr-1 h-3 w-3" /> Tags
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-7"
                disabled={applyingBulk}
                onClick={() => void handleBulkStatus({ optInStatus: "opted_in" })}
              >
                Opt In
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-7"
                disabled={applyingBulk}
                onClick={() => void handleBulkStatus({ optInStatus: "opted_out" })}
              >
                Opt Out
              </Button>
              <Button
                size="sm"
                variant="destructive"
                className="h-7"
                onClick={() =>
                  setDeleteTargets(contacts.filter((c) => selectedIds.includes(c._id)))
                }
              >
                <Trash className="mr-1 h-3 w-3" /> Delete
              </Button>
            </div>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-center justify-between rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          >
            <span>{error}</span>
            <Button size="sm" variant="outline" onClick={() => void loadContacts()}>
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Retry
            </Button>
          </div>
        )}

        <Card>
          <CardHeader className="p-4">
            <CardTitle>Contact Directory</CardTitle>
            <CardDescription>
              Click any contact to inspect profile details, WhatsApp consent, and message history.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[44px]">
                      <Checkbox
                        aria-label="Select all contacts on page"
                        checked={allOnPageSelected}
                        onCheckedChange={(checked) =>
                          setSelectedIds(checked === true ? contacts.map((c) => c._id) : [])
                        }
                      />
                    </TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Consent</TableHead>
                    <TableHead>Tags</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    Array.from({ length: 5 }).map((_, idx) => (
                      <TableRow key={idx}>
                        <TableCell colSpan={7}>
                          <div className="h-9 w-full animate-pulse rounded bg-muted" />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : contacts.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="h-32 text-center">
                        <div className="flex flex-col items-center gap-2">
                          <p className="text-sm text-muted-foreground">
                            No contacts match the current filters.
                          </p>
                          {canWrite && (
                            <Button size="sm" variant="outline" onClick={openAddDialog}>
                              <Plus className="mr-1.5 h-3.5 w-3.5" /> Add Contact
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    contacts.map((contact) => {
                      const consent = contact.whatsappOptIn?.status || "unknown";
                      return (
                        <TableRow
                          key={contact._id}
                          className="cursor-pointer hover:bg-muted/40"
                          onClick={() => {
                            setDetailsContactId(contact._id);
                            setDetailsOpen(true);
                          }}
                        >
                          <TableCell onClick={(e) => e.stopPropagation()}>
                            <Checkbox
                              aria-label={`Select ${contact.name}`}
                              checked={selectedIds.includes(contact._id)}
                              onCheckedChange={(checked) =>
                                setSelectedIds((prev) =>
                                  checked === true
                                    ? [...prev, contact._id]
                                    : prev.filter((id) => id !== contact._id)
                                )
                              }
                            />
                          </TableCell>
                          <TableCell className="font-medium">
                            <div className="flex items-center gap-2.5">
                              <Avatar className="h-8 w-8">
                                <AvatarImage src={contact.avatar} />
                                <AvatarFallback className="bg-[#00875A]/10 text-[#00875A] text-xs">
                                  {contact.initials || contact.name.slice(0, 2).toUpperCase()}
                                </AvatarFallback>
                              </Avatar>
                              <div>
                                <p className="text-sm font-medium">{contact.name}</p>
                                <p className="text-xs text-muted-foreground">
                                  {contact.email || "No email"}
                                </p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-sm">
                            {contact.normalizedPhone || contact.phone}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={
                                consent === "opted_in"
                                  ? "border-emerald-300 text-emerald-700"
                                  : consent === "opted_out"
                                    ? "border-rose-300 text-rose-700"
                                    : ""
                              }
                            >
                              {consent === "opted_in"
                                ? "Opted In"
                                : consent === "opted_out"
                                  ? "Opted Out"
                                  : "Unknown"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {(contact.tags || []).slice(0, 3).map((tag) => (
                                <Badge key={tag} variant="outline" className="text-xs">
                                  {tag}
                                </Badge>
                              ))}
                              {(contact.tags || []).length > 3 && (
                                <Badge variant="secondary" className="text-xs">
                                  +{contact.tags.length - 3}
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={contact.status === "Active" ? "default" : "secondary"}
                              className={
                                contact.status === "Blocked"
                                  ? "bg-destructive text-destructive-foreground"
                                  : contact.status === "Active"
                                    ? "bg-[#00875A]"
                                    : ""
                              }
                            >
                              {contact.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8">
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                <DropdownMenuItem
                                  onClick={() => {
                                    setDetailsContactId(contact._id);
                                    setDetailsOpen(true);
                                  }}
                                >
                                  <Eye className="mr-2 h-4 w-4" /> View Profile
                                </DropdownMenuItem>
                                <DropdownMenuItem asChild>
                                  <Link
                                    href={`/conversations?phone=${encodeURIComponent(
                                      contact.normalizedPhone || contact.phone
                                    )}`}
                                  >
                                    <MessageSquare className="mr-2 h-4 w-4" /> Message in Inbox
                                  </Link>
                                </DropdownMenuItem>
                                {canWrite && (
                                  <>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem onClick={() => openEditDialog(contact)}>
                                      <Edit className="mr-2 h-4 w-4" /> Edit
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      className="text-destructive focus:text-destructive"
                                      onClick={() => setDeleteTargets([contact])}
                                    >
                                      <Trash className="mr-2 h-4 w-4" /> Delete
                                    </DropdownMenuItem>
                                  </>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Pagination Footer */}
            <div className="flex items-center justify-between border-t px-4 py-3 text-xs text-muted-foreground">
              <span>
                Page {page} of {totalPages} ({total} total contacts)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-4 w-4" /> Prev
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= totalPages || loading}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

      {/* Add / Edit Contact Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingContact ? "Edit Contact" : "Add Contact"}</DialogTitle>
            <DialogDescription>
              Phone numbers are normalized to E.164 format automatically.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleSaveContact(e)} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="c-name">Full Name *</Label>
              <Input
                id="c-name"
                required
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="Priya Sharma"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="c-phone">Phone Number *</Label>
              <Input
                id="c-phone"
                required
                value={formPhone}
                onChange={(e) => setFormPhone(e.target.value)}
                placeholder="+919876543210"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="c-email">Email</Label>
              <Input
                id="c-email"
                type="email"
                value={formEmail}
                onChange={(e) => setFormEmail(e.target.value)}
                placeholder="priya@company.com"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="c-tags">Tags (comma-separated)</Label>
              <Input
                id="c-tags"
                value={formTags}
                onChange={(e) => setFormTags(e.target.value)}
                placeholder="VIP, Newsletter"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Status</Label>
                <Select value={formStatus} onValueChange={(v) => setFormStatus(v as ContactStatus)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Active">Active</SelectItem>
                    <SelectItem value="Inactive">Inactive</SelectItem>
                    <SelectItem value="Blocked">Blocked</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {!editingContact && (
                <div className="space-y-1">
                  <Label>WhatsApp Consent</Label>
                  <Select value={formConsent} onValueChange={(v) => setFormConsent(v as ConsentStatus)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unknown">Unknown</SelectItem>
                      <SelectItem value="opted_in">Opted In</SelectItem>
                      <SelectItem value="opted_out">Opted Out</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
            <div className="space-y-1">
              <Label htmlFor="c-notes">Notes</Label>
              <Textarea
                id="c-notes"
                rows={2}
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                placeholder="Optional customer context..."
              />
            </div>
            {customFieldDefs.length > 0 && (
              <div className="space-y-2.5 rounded-lg border border-border p-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Custom Fields
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {customFieldDefs.map((def) => {
                    const val = formCustomFields[def.key] ?? "";
                    const setVal = (next: string) =>
                      setFormCustomFields((prev) => ({ ...prev, [def.key]: next }));
                    if (def.fieldType === "select") {
                      return (
                        <div key={def._id} className="space-y-1">
                          <Label>{def.label}</Label>
                          <Select value={val || "__none__"} onValueChange={(v) => setVal(v === "__none__" ? "" : v)}>
                            <SelectTrigger className="h-8 text-xs">
                              <SelectValue placeholder="Select..." />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="__none__">—</SelectItem>
                              {(def.options || []).map((opt) => (
                                <SelectItem key={opt} value={opt}>
                                  {opt}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      );
                    }
                    if (def.fieldType === "boolean") {
                      return (
                        <div key={def._id} className="space-y-1">
                          <Label>{def.label}</Label>
                          <Select value={val || "__none__"} onValueChange={(v) => setVal(v === "__none__" ? "" : v)}>
                            <SelectTrigger className="h-8 text-xs">
                              <SelectValue placeholder="Select..." />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="__none__">—</SelectItem>
                              <SelectItem value="true">Yes</SelectItem>
                              <SelectItem value="false">No</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      );
                    }
                    return (
                      <div key={def._id} className="space-y-1">
                        <Label>{def.label}</Label>
                        <Input
                          type={def.fieldType === "number" ? "number" : def.fieldType === "date" ? "date" : "text"}
                          value={val}
                          onChange={(e) => setVal(e.target.value)}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={savingForm}
                className="bg-[#00875A] hover:bg-[#064E3B]"
              >
                {savingForm && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                {editingContact ? "Save Changes" : "Create Contact"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteTargets.length > 0} onOpenChange={(o) => !o && setDeleteTargets([])}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Contact Deletion</DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently delete {deleteTargets.length} contact(s)? This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTargets([])}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleting}
              onClick={() => void handleConfirmDelete()}
            >
              {deleting && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Tags Dialog */}
      <Dialog open={bulkTagOpen} onOpenChange={setBulkTagOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Bulk Update Tags ({selectedIds.length} contacts)</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => void handleBulkTagsSubmit(e)} className="space-y-3">
            <Select value={bulkTagMode} onValueChange={(v) => setBulkTagMode(v as "add" | "remove")}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="add">Add tags</SelectItem>
                <SelectItem value="remove">Remove tags</SelectItem>
              </SelectContent>
            </Select>
            <Input
              required
              placeholder="Comma-separated tags (e.g. Lead, Q4)"
              value={bulkTagInput}
              onChange={(e) => setBulkTagInput(e.target.value)}
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setBulkTagOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={applyingBulk} className="bg-[#00875A] hover:bg-[#064E3B]">
                Apply
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Save Segment Dialog */}
      <Dialog open={segmentDialogOpen} onOpenChange={setSegmentDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Save Filter as Segment</DialogTitle>
            <DialogDescription>
              Save the current search, status, tag, and consent filters for quick reuse.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleSaveSegment(e)} className="space-y-3">
            <Input
              required
              placeholder="e.g. Opted-in VIPs"
              value={segmentName}
              onChange={(e) => setSegmentName(e.target.value)}
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSegmentDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingSegment} className="bg-[#00875A] hover:bg-[#064E3B]">
                Save Segment
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ImportContactsDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        onImported={() => void loadContacts()}
      />

      <ContactDetailsSheet
        contactId={detailsContactId}
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        canWrite={canWrite}
        onEdit={openEditDialog}
        onDelete={(c) => setDeleteTargets([c])}
        onUpdated={() => void loadContacts()}
      />
    </PageContainer>
  );
}
