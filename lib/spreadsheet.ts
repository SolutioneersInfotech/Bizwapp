import { readSheet } from "read-excel-file/browser";

/**
 * Parse RFC-4180 CSV text into an array of header-keyed row objects.
 */
export function parseCsvText(text: string): Record<string, unknown>[] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = "";
  let inQuotes = false;

  const normalized = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized[i];
    if (inQuotes) {
      if (ch === '"') {
        if (normalized[i + 1] === '"') {
          currentField += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      currentRow.push(currentField);
      currentField = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && normalized[i + 1] === "\n") {
        i += 1;
      }
      currentRow.push(currentField);
      if (currentRow.some((cell) => cell.trim() !== "")) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = "";
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    if (currentRow.some((cell) => cell.trim() !== "")) {
      rows.push(currentRow);
    }
  }

  return gridToObjects(rows);
}

export function gridToObjects(grid: unknown[][]): Record<string, unknown>[] {
  if (!Array.isArray(grid) || grid.length < 2) return [];
  const headers = grid[0].map((cell, idx) => {
    const label = String(cell ?? "").trim();
    return label || `Column_${idx + 1}`;
  });

  const objects: Record<string, unknown>[] = [];
  for (let r = 1; r < grid.length; r += 1) {
    const rawRow = grid[r];
    if (!Array.isArray(rawRow)) continue;
    const obj: Record<string, unknown> = {};
    let hasValue = false;
    for (let c = 0; c < headers.length; c += 1) {
      const val = rawRow[c] ?? "";
      if (String(val).trim() !== "") hasValue = true;
      obj[headers[c]] = val;
    }
    if (hasValue) objects.push(obj);
  }
  return objects;
}

/**
 * Parse an uploaded .csv or .xlsx contact spreadsheet safely without SheetJS.
 */
export async function parseSpreadsheetFile(file: File): Promise<Record<string, unknown>[]> {
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith(".csv") || file.type === "text/csv") {
    const text = await file.text();
    return parseCsvText(text);
  }
  if (lowerName.endsWith(".xls")) {
    throw new Error("Legacy .xls binary format is not supported. Please save as .xlsx or .csv.");
  }
  const grid = await readSheet(file);
  return gridToObjects(grid);
}
