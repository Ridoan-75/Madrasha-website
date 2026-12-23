import "server-only";
import { db } from "@/server/db";

export async function albumOptions() {
  const rows = await db.galleryAlbum.findMany({ where: { deletedAt: null }, orderBy: { createdAt: "desc" }, take: 200, select: { id: true, titleBn: true, titleEn: true } });
  return rows.map((a) => ({ value: a.id, label: a.titleEn || a.titleBn }));
}

export async function yearOptions() {
  const rows = await db.academicYear.findMany({ orderBy: { startsOn: "desc" } });
  return rows.map((y) => ({ value: y.id, label: `${y.name}${y.isCurrent ? " (current)" : ""}` }));
}

export async function classOptions() {
  const rows = await db.class.findMany({ where: { isActive: true }, orderBy: [{ level: "asc" }, { nameEn: "asc" }] });
  return rows.map((c) => ({ value: c.id, label: c.nameEn || c.nameBn }));
}

export async function sectionOptions() {
  const rows = await db.section.findMany({ where: { isActive: true, class: { isActive: true } }, include: { class: true }, orderBy: [{ class: { level: "asc" } }, { name: "asc" }] });
  return rows.map((s) => ({ value: s.id, label: `${s.class.nameEn || s.class.nameBn} — ${s.name}`, classId: s.classId }));
}

export async function teacherOptions() {
  const rows = await db.employee.findMany({ where: { deletedAt: null, status: "ACTIVE", type: "TEACHER" }, orderBy: { nameEn: "asc" } });
  return rows.map((e) => ({ value: e.id, label: e.nameEn || e.nameBn }));
}

export async function subjectOptions() {
  const rows = await db.subject.findMany({ where: { isActive: true }, orderBy: { nameEn: "asc" } });
  return rows.map((s) => ({ value: s.id, label: `${s.nameEn || s.nameBn} (${s.code})` }));
}

export async function departmentOptions() {
  const rows = await db.department.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } });
  return rows.map((d) => ({ value: d.id, label: d.nameEn || d.nameBn }));
}

export async function programOptions() {
  const rows = await db.program.findMany({ orderBy: { sortOrder: "asc" } });
  return rows.map((p) => ({ value: p.id, label: p.nameEn || p.nameBn }));
}
