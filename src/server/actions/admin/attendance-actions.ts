"use server";

import { z } from "zod";
import { fromDateInputValue } from "@/lib/i18n/format";
import { ActionError, adminAction } from "@/server/action";
import { audit } from "@/server/audit";
import { db } from "@/server/db";
import { requiredDate } from "@/validation/admin/common";

export const saveAttendance = adminAction({
  permission: "attendance.manage",
  schema: z.object({
    sectionId: z.string().min(1),
    date: requiredDate,
    note: z.string().max(300).default(""),
    records: z.array(z.object({ enrollmentId: z.string().min(1), status: z.enum(["PRESENT", "ABSENT", "LATE", "EXCUSED"]), note: z.string().max(200).default("") })).min(1).max(500),
  }),
  handler: async ({ sectionId, date, note, records }, { user }) => {
    const day = fromDateInputValue(date)!;
    if (day.getTime() > Date.now() + 86_400_000) throw new ActionError("Attendance cannot be recorded for a future date.");
    const section = await db.section.findUnique({ where: { id: sectionId } });
    if (!section) throw new ActionError("Section not found.");
    const year = await db.academicYear.findFirst({ where: { startsOn: { lte: day }, endsOn: { gte: day } } });
    if (!year) throw new ActionError("No academic year covers this date.");
    const valid = await db.enrollment.findMany({ where: { id: { in: records.map((r) => r.enrollmentId) }, sectionId, academicYearId: year.id }, select: { id: true } });
    const ok = new Set(valid.map((v) => v.id));
    const rows = records.filter((r) => ok.has(r.enrollmentId));
    await db.$transaction(async (tx) => {
      const session = await tx.attendanceSession.upsert({
        where: { sectionId_date: { sectionId, date: day } },
        update: { note, takenById: user.id },
        create: { sectionId, date: day, academicYearId: year.id, note, takenById: user.id },
      });
      await tx.attendanceRecord.deleteMany({ where: { sessionId: session.id } });
      await tx.attendanceRecord.createMany({ data: rows.map((r) => ({ sessionId: session.id, enrollmentId: r.enrollmentId, status: r.status, note: r.note })) });
    });
    const absent = rows.filter((r) => r.status === "ABSENT").length;
    await audit({ actor: user, action: "attendance.save", entityType: "Section", entityId: sectionId, summary: `Attendance for ${date}: ${rows.length - absent} present/late/excused, ${absent} absent` });
    return { saved: rows.length };
  },
});
