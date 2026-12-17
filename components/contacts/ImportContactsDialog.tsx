"use client";

import { useRef, useState } from "react";
import * as XLSX from "xlsx";
import { AlertCircle, CheckCircle2, FileSpreadsheet, Loader2, Upload } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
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
import { useToast } from "@/hooks/use-toast";
import { type ImportRowPayload, importContactsBatch } from "@/lib/contacts-api";

interface ImportContactsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImported: () => void;
}

const NONE_COL = "__none__";

function guessColumn(headers: string[], candidates: string[]): string {
  const lower = headers.map((h) => ({ raw: h, key: h.trim().toLowerCase() }));
  for (const c of candidates) {
    const found = lower.find((h) => h.key === c || h.key.includes(c));
    if (found) return found.raw;
  }
  return NONE_COL;
}

export function ImportContactsDialog({
  open,
  onOpenChange,
  onImported,
}: ImportContactsDialogProps) {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fileName, setFileName] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Record<string, unknown>[]>([]);
  const [nameCol, setNameCol] = useState(NONE_COL);
  const [phoneCol, setPhoneCol] = useState(NONE_COL);
  const [emailCol, setEmailCol] = useState(NONE_COL);
  const [tagsCol, setTagsCol] = useState(NONE_COL);
  const [notesCol, setNotesCol] = useState(NONE_COL);
  const [duplicateMode, setDuplicateMode] = useState<"skip" | "update">("skip");
  const [countryCode, setCountryCode] = useState("91");
  const [submitting, setSubmitting] = useState(false);
  const [summary, setSummary] = useState<{
    total: number;
    imported: number;
    updated: number;
    skippedDuplicates: number;
    invalidCount: number;
    invalidRows: Array<{ rowNumber: number; reason: string }>;
  } | null>(null);

  const resetState = () => {
    setFileName("");
    setHeaders([]);
    setRawRows([]);
    setNameCol(NONE_COL);
    setPhoneCol(NONE_COL);
    setEmailCol(NONE_COL);
    setTagsCol(NONE_COL);
    setNotesCol(NONE_COL);
    setSummary(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSummary(null);
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const result = event.target?.result;
        if (!result || typeof result === "string") return;
        const workbook = XLSX.read(new Uint8Array(result), { type: "array" });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
        if (rows.length === 0) {
          toast({
            title: "Empty file",
            description: "No rows were found in the uploaded spreadsheet.",
            variant: "destructive",
          });
          return;
        }
        const detectedHeaders = Object.keys(rows[0]);
        setHeaders(detectedHeaders);
        setRawRows(rows);
        setNameCol(guessColumn(detectedHeaders, ["name", "full name", "contact"]));
        setPhoneCol(guessColumn(detectedHeaders, ["phone", "mobile", "whatsapp", "tel"]));
        setEmailCol(guessColumn(detectedHeaders, ["email", "mail"]));
        setTagsCol(guessColumn(detectedHeaders, ["tag", "segment", "group"]));
        setNotesCol(guessColumn(detectedHeaders, ["note", "comment"]));
      } catch {
        toast({
          title: "Parse error",
          description: "Unable to parse CSV/XLSX file. Please check the file format.",
          variant: "destructive",
        });
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const mappedPreview: ImportRowPayload[] = rawRows.slice(0, 5).map((row, idx) => ({
    rowNumber: idx + 1,
    name: nameCol !== NONE_COL ? String(row[nameCol] ?? "").trim() : "",
    phone: phoneCol !== NONE_COL ? String(row[phoneCol] ?? "").trim() : "",
    email: emailCol !== NONE_COL ? String(row[emailCol] ?? "").trim() : "",
    tags:
      tagsCol !== NONE_COL && row[tagsCol]
        ? String(row[tagsCol])
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean)
        : ["Imported"],
    notes: notesCol !== NONE_COL ? String(row[notesCol] ?? "").trim() : "",
  }));

  const handleImport = async () => {
    if (rawRows.length === 0 || nameCol === NONE_COL || phoneCol === NONE_COL) {
      toast({
        title: "Mapping required",
        description: "Please upload a file and map both Name and Phone columns.",
        variant: "destructive",
      });
      return;
    }

    setSubmitting(true);
    try {
      const payloadRows: ImportRowPayload[] = rawRows.map((row, idx) => ({
        rowNumber: idx + 1,
        name: String(row[nameCol] ?? "").trim(),
        phone: String(row[phoneCol] ?? "").trim(),
        email: emailCol !== NONE_COL ? String(row[emailCol] ?? "").trim() : undefined,
        tags:
          tagsCol !== NONE_COL && row[tagsCol]
            ? String(row[tagsCol])
                .split(",")
                .map((t) => t.trim())
                .filter(Boolean)
            : ["Imported"],
        notes: notesCol !== NONE_COL ? String(row[notesCol] ?? "").trim() : undefined,
      }));

      const res = await importContactsBatch({
        contacts: payloadRows,
        duplicateMode,
        defaultCountryCode: countryCode,
      });

      setSummary({
        ...res.summary,
        invalidRows: res.invalidRows || [],
      });
      onImported();
      toast({
        title: "Contacts imported",
        description: `${res.summary.imported} added, ${res.summary.updated} updated, ${res.summary.skippedDuplicates} duplicates skipped.`,
      });
    } catch (err: unknown) {
      toast({
        title: "Import failed",
        description: err instanceof Error ? err.message : "Could not import contacts",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) resetState();
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Import Contacts (CSV / Excel)</DialogTitle>
          <DialogDescription>
            Map spreadsheet columns, normalize international phone numbers, and handle workspace duplicates.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-lg border border-dashed p-5 text-center space-y-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
              className="hidden"
              onChange={handleFileChange}
            />
            <FileSpreadsheet className="h-8 w-8 mx-auto text-[#00875A]" />
            <p className="text-sm font-medium">
              {fileName ? `${fileName} (${rawRows.length} rows)` : "Select a .csv or .xlsx file"}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="mr-1.5 h-3.5 w-3.5" />
              {fileName ? "Choose Another File" : "Upload Spreadsheet"}
            </Button>
          </div>

          {headers.length > 0 && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Name Column *</Label>
                  <Select value={nameCol} onValueChange={setNameCol}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE_COL}>-- Select --</SelectItem>
                      {headers.map((h) => <SelectItem key={h} value={h}>{h}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Phone Column *</Label>
                  <Select value={phoneCol} onValueChange={setPhoneCol}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE_COL}>-- Select --</SelectItem>
                      {headers.map((h) => <SelectItem key={h} value={h}>{h}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Email Column</Label>
                  <Select value={emailCol} onValueChange={setEmailCol}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE_COL}>-- None --</SelectItem>
                      {headers.map((h) => <SelectItem key={h} value={h}>{h}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Tags Column (comma-separated)</Label>
                  <Select value={tagsCol} onValueChange={setTagsCol}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE_COL}>-- None --</SelectItem>
                      {headers.map((h) => <SelectItem key={h} value={h}>{h}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Default Country Code (for 10-digit numbers)</Label>
                  <Select value={countryCode} onValueChange={setCountryCode}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="91">+91 (India)</SelectItem>
                      <SelectItem value="1">+1 (US/Canada)</SelectItem>
                      <SelectItem value="44">+44 (UK)</SelectItem>
                      <SelectItem value="971">+971 (UAE)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Duplicate Phone Handling</Label>
                  <Select
                    value={duplicateMode}
                    onValueChange={(v) => setDuplicateMode(v as "skip" | "update")}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="skip">Skip existing contacts</SelectItem>
                      <SelectItem value="update">Update existing contacts</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground">
                  Preview (first {mappedPreview.length} rows)
                </p>
                <div className="rounded-md border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Phone</TableHead>
                        <TableHead>Email</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {mappedPreview.map((r) => (
                        <TableRow key={r.rowNumber}>
                          <TableCell>{r.name || "—"}</TableCell>
                          <TableCell>{r.phone || "—"}</TableCell>
                          <TableCell>{r.email || "—"}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </>
          )}

          {summary && (
            <div className="rounded-lg border bg-emerald-50/70 p-4 space-y-2 text-sm">
              <div className="flex items-center gap-2 font-semibold text-[#064E3B]">
                <CheckCircle2 className="h-4 w-4 text-[#00875A]" />
                Import Summary ({summary.total} rows processed)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div>Imported: <strong>{summary.imported}</strong></div>
                <div>Updated: <strong>{summary.updated}</strong></div>
                <div>Duplicates: <strong>{summary.skippedDuplicates}</strong></div>
                <div>Invalid: <strong>{summary.invalidCount}</strong></div>
              </div>
              {summary.invalidRows.length > 0 && (
                <div className="pt-2 border-t border-emerald-200 space-y-1 text-xs text-rose-700">
                  <div className="flex items-center gap-1 font-medium">
                    <AlertCircle className="h-3.5 w-3.5" /> Invalid rows:
                  </div>
                  {summary.invalidRows.slice(0, 5).map((r) => (
                    <div key={r.rowNumber}>Row {r.rowNumber}: {r.reason}</div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button
            type="button"
            disabled={submitting || rawRows.length === 0}
            onClick={() => void handleImport()}
            className="bg-[#00875A] hover:bg-[#064E3B]"
          >
            {submitting && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
            Import {rawRows.length > 0 ? `${rawRows.length} Contacts` : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
