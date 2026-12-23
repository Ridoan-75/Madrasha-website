import "server-only";
import Papa from "papaparse";
import { readSheet } from "read-excel-file/node";
import { ActionError } from "@/server/action";

export const MAX_IMPORT_ROWS = 5000;

function cellToString(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "number") return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(4)));
  return String(value).trim();
}

/** Parse a CSV or XLSX file into a matrix of trimmed strings. */
export async function parseTabular(buffer: Buffer, kind: "CSV" | "SPREADSHEET"): Promise<string[][]> {
  let rows: string[][];
  if (kind === "CSV") {
    const text = buffer.toString("utf8").replace(/^﻿/, "");
    const parsed = Papa.parse<string[]>(text, { skipEmptyLines: "greedy" });
    if (parsed.errors.some((e) => e.type === "Delimiter")) throw new ActionError("The CSV file could not be read. Save it as UTF-8 CSV and try again.");
    rows = parsed.data.map((r) => r.map((c) => cellToString(c)));
  } else {
    try {
      const data = await readSheet(buffer);
      rows = data.map((r) => r.map((c) => cellToString(c)));
    } catch {
      throw new ActionError("The Excel file could not be read. Make sure it is a valid .xlsx workbook.");
    }
  }
  rows = rows.filter((r) => r.some((c) => c !== ""));
  if (rows.length < 2) throw new ActionError("The file has no data rows. The first row must contain column headings.");
  if (rows.length > MAX_IMPORT_ROWS + 1) throw new ActionError(`Too many rows. Import at most ${MAX_IMPORT_ROWS} rows at a time.`);
  return rows.map((r) => r.slice(0, 80));
}

export function normalizeHeader(h: string): string {
  return h.toLowerCase().normalize("NFKC").replace(/[\s_./()-]+/g, " ").trim();
}

/** Find column indexes for canonical keys using a list of accepted header aliases. */
export function mapColumns<K extends string>(headers: string[], aliases: Record<K, readonly string[]>): Partial<Record<K, number>> {
  const normalized = headers.map(normalizeHeader);
  const out: Partial<Record<K, number>> = {};
  for (const [key, names] of Object.entries(aliases) as [K, readonly string[]][]) {
    const index = normalized.findIndex((h) => names.map(normalizeHeader).includes(h));
    if (index >= 0) out[key] = index;
  }
  return out;
}
