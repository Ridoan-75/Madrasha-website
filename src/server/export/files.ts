import "server-only";
import Papa from "papaparse";
import writeXlsxFile from "write-excel-file/node";

/** Neutralise spreadsheet formula injection (cells starting with = + - @). */
export function safeCell(value: unknown): string {
  const s = value === null || value === undefined ? "" : String(value);
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
}

export async function tableResponse(name: string, headers: string[], rows: unknown[][], format: "csv" | "xlsx") {
  const data = rows.map((r) => r.map(safeCell));
  const stamp = new Date().toISOString().slice(0, 10);
  if (format === "csv") {
    const csv = "﻿" + Papa.unparse([headers, ...data]);
    return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}-${stamp}.csv"`, "Cache-Control": "private, no-store" } });
  }
  const buffer = await writeXlsxFile([headers.map((h) => ({ value: h, fontWeight: "bold" as const })), ...data.map((r) => r.map((v) => ({ value: v })))]).toBuffer();
  return new Response(new Uint8Array(buffer), {
    headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${name}-${stamp}.xlsx"`, "Cache-Control": "private, no-store" },
  });
}
