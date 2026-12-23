import "server-only";
import { db } from "@/server/db";

export async function gradingSchemeOptions() {
  const rows = await db.gradingScheme.findMany({ orderBy: { createdAt: "asc" } });
  return rows.map((s) => ({ value: s.id, label: `${s.name}${s.isVerified ? " ✓ verified" : " (not verified)"}` }));
}
