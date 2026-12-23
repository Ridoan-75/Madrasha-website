import "server-only";
import { can, type AuthUser } from "@/server/auth/guard";
import { db } from "@/server/db";

export type PendingTask = { label: string; count: number; href: string };

/** Items that need attention, limited to what the user is allowed to act on. Real counts only. */
export async function getPendingTasks(user: AuthUser): Promise<PendingTask[]> {
  const checks: Array<Promise<PendingTask | null>> = [];
  if (can(user, "messages.manage")) {
    checks.push(db.contactMessage.count({ where: { status: "NEW" } }).then((count) => ({ label: "New contact messages", count, href: "/admin/messages" })));
  }
  if (can(user, "admissions.review")) {
    checks.push(db.admissionApplication.count({ where: { status: "SUBMITTED" } }).then((count) => ({ label: "Admission applications to review", count, href: "/admin/admissions/applications?status=SUBMITTED" })));
  }
  if (can(user, "results.manage")) {
    checks.push(db.resultImport.count({ where: { status: "NEEDS_REVIEW" } }).then((count) => ({ label: "Result imports awaiting review", count, href: "/admin/results" })));
  }
  if (can(user, "results.publish")) {
    checks.push(db.examinationClass.count({ where: { publicationStatus: "IN_REVIEW" } }).then((count) => ({ label: "Results ready for publication review", count, href: "/admin/results" })));
  }
  if (can(user, "settings.manage")) {
    checks.push(
      db.institutionSettings.findUnique({ where: { id: "default" } }).then((s) => {
        const missing = [!s || s.nameEn.includes("(Setup Required)"), !s?.logoId, !s?.addressBn && !s?.addressEn, !s?.phone].filter(Boolean).length;
        return { label: "Institution setup items incomplete", count: missing, href: "/admin/settings" };
      }),
    );
  }
  return (await Promise.all(checks)).filter((t): t is PendingTask => t !== null && t.count > 0);
}
