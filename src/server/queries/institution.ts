import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/server/db";
import { TAGS } from "@/server/cache";
import { sanitizeRichText } from "@/server/security/sanitize";
import { fileDto, imageDto, livePublished } from "./media-dto";

// ───────────────────────── Homepage ─────────────────────────

export async function getHomeLayout() {
  "use cache";
  cacheLife("content");
  cacheTag(TAGS.home);
  const [sections, content, slides] = await Promise.all([
    db.homeSection.findMany({ orderBy: { sortOrder: "asc" } }),
    db.homeContent.findUnique({ where: { id: "default" }, include: { introImage: true } }),
    db.heroSlide.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" }, include: { image: true }, take: 6 }),
  ]);
  return {
    sections: sections.map((s) => ({
      key: s.key,
      isVisible: s.isVisible,
      titleBn: s.titleBn,
      titleEn: s.titleEn,
      subtitleBn: s.subtitleBn,
      subtitleEn: s.subtitleEn,
      itemLimit: s.itemLimit,
    })),
    hero: {
      eyebrowBn: content?.heroEyebrowBn ?? "",
      eyebrowEn: content?.heroEyebrowEn ?? "",
      titleBn: content?.heroTitleBn ?? "",
      titleEn: content?.heroTitleEn ?? "",
      subtitleBn: content?.heroSubtitleBn ?? "",
      subtitleEn: content?.heroSubtitleEn ?? "",
      primaryCta: { labelBn: content?.heroPrimaryCtaLabelBn ?? "", labelEn: content?.heroPrimaryCtaLabelEn ?? "", href: content?.heroPrimaryCtaHref ?? "" },
      secondaryCta: { labelBn: content?.heroSecondaryCtaLabelBn ?? "", labelEn: content?.heroSecondaryCtaLabelEn ?? "", href: content?.heroSecondaryCtaHref ?? "" },
      slides: slides
        .map((s) => ({ id: s.id, image: imageDto(s.image), captionBn: s.captionBn, captionEn: s.captionEn, altBn: s.altBn, altEn: s.altEn }))
        .filter((s) => s.image !== null),
    },
    intro: {
      titleBn: content?.introTitleBn ?? "",
      titleEn: content?.introTitleEn ?? "",
      bodyBn: sanitizeRichText(content?.introBodyBn),
      bodyEn: sanitizeRichText(content?.introBodyEn),
      image: imageDto(content?.introImage),
    },
    admission: {
      titleBn: content?.admissionTitleBn ?? "",
      titleEn: content?.admissionTitleEn ?? "",
      bodyBn: content?.admissionBodyBn ?? "",
      bodyEn: content?.admissionBodyEn ?? "",
    },
  };
}

export async function getActiveAnnouncements() {
  "use cache";
  cacheLife("content");
  cacheTag(TAGS.announcements);
  const now = new Date();
  const rows = await db.announcement.findMany({
    where: {
      isActive: true,
      AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }, { OR: [{ endsAt: null }, { endsAt: { gt: now } }] }],
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    take: 10,
  });
  return rows.map((a) => ({ id: a.id, textBn: a.textBn, textEn: a.textEn, href: a.href, tone: a.tone }));
}

export async function getAchievements(limit?: number) {
  "use cache";
  cacheLife("content");
  cacheTag(TAGS.achievements);
  const rows = await db.achievement.findMany({
    where: { status: "PUBLISHED" },
    orderBy: [{ sortOrder: "asc" }, { year: "desc" }],
    include: { image: true },
    take: limit,
  });
  return rows.map((a) => ({
    id: a.id,
    titleBn: a.titleBn,
    titleEn: a.titleEn,
    descriptionBn: a.descriptionBn,
    descriptionEn: a.descriptionEn,
    year: a.year,
    image: imageDto(a.image),
  }));
}

/** Real figures from the database. Each is shown only when it exists. */
export async function getInstitutionFacts() {
  "use cache";
  cacheLife("content");
  cacheTag(TAGS.staff, TAGS.academics, TAGS.settings);
  const [teachers, classes, programs] = await Promise.all([
    db.employee.count({ where: { type: "TEACHER", status: "ACTIVE", isPublic: true, deletedAt: null } }),
    db.class.count({ where: { isActive: true, showOnWebsite: true } }),
    db.program.count({ where: { status: "PUBLISHED" } }),
  ]);
  return { teachers, classes, programs };
}

// ───────────────────────── About ─────────────────────────

export async function getAboutContent() {
  "use cache";
  cacheLife("content");
  cacheTag(TAGS.about);
  const [a, committee, facilities] = await Promise.all([
    db.aboutContent.findUnique({ where: { id: "default" }, include: { founderPhoto: true } }),
    db.committeeMember.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" }, include: { photo: true } }),
    db.facility.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" }, include: { image: true } }),
  ]);
  const rich = (v: string | undefined) => sanitizeRichText(v ?? "");
  return {
    historyBn: rich(a?.historyBn),
    historyEn: rich(a?.historyEn),
    missionBn: rich(a?.missionBn),
    missionEn: rich(a?.missionEn),
    visionBn: rich(a?.visionBn),
    visionEn: rich(a?.visionEn),
    objectivesBn: rich(a?.objectivesBn),
    objectivesEn: rich(a?.objectivesEn),
    valuesBn: rich(a?.valuesBn),
    valuesEn: rich(a?.valuesEn),
    recognitionBn: rich(a?.recognitionBn),
    recognitionEn: rich(a?.recognitionEn),
    infrastructureBn: rich(a?.infrastructureBn),
    infrastructureEn: rich(a?.infrastructureEn),
    founder: {
      nameBn: a?.founderNameBn ?? "",
      nameEn: a?.founderNameEn ?? "",
      titleBn: a?.founderTitleBn ?? "",
      titleEn: a?.founderTitleEn ?? "",
      bioBn: rich(a?.founderBioBn),
      bioEn: rich(a?.founderBioEn),
      photo: imageDto(a?.founderPhoto),
    },
    committee: committee.map((m) => ({
      id: m.id,
      nameBn: m.nameBn,
      nameEn: m.nameEn,
      roleBn: m.roleBn,
      roleEn: m.roleEn,
      occupationBn: m.occupationBn,
      occupationEn: m.occupationEn,
      phone: m.showPhone ? m.phone : "",
      photo: imageDto(m.photo),
    })),
    facilities: facilities.map((f) => ({
      id: f.id,
      titleBn: f.titleBn,
      titleEn: f.titleEn,
      descriptionBn: f.descriptionBn,
      descriptionEn: f.descriptionEn,
      image: imageDto(f.image),
    })),
  };
}

// ───────────────────────── People ─────────────────────────

export async function getPublicEmployees(params: { type?: "TEACHER" | "STAFF"; limit?: number } = {}) {
  "use cache";
  cacheLife("content");
  cacheTag(TAGS.staff);
  const rows = await db.employee.findMany({
    where: { isPublic: true, status: "ACTIVE", deletedAt: null, ...(params.type ? { type: params.type } : {}) },
    orderBy: [{ sortOrder: "asc" }, { nameEn: "asc" }],
    include: { photo: true, department: true },
    take: params.limit,
  });
  return rows.map((e) => ({
    id: e.id,
    type: e.type,
    nameBn: e.nameBn,
    nameEn: e.nameEn,
    designationBn: e.designationBn,
    designationEn: e.designationEn,
    qualificationBn: e.qualificationBn,
    qualificationEn: e.qualificationEn,
    bioBn: e.bioBn,
    bioEn: e.bioEn,
    department: e.department ? { nameBn: e.department.nameBn, nameEn: e.department.nameEn } : null,
    phone: e.showPhone ? e.phone : "",
    email: e.showEmail ? e.email : "",
    photo: imageDto(e.photo),
  }));
}

// ───────────────────────── Academics ─────────────────────────

export async function getAcademicOverview() {
  "use cache";
  cacheLife("content");
  cacheTag(TAGS.academics);
  const [programs, classes, departments] = await Promise.all([
    db.program.findMany({ where: { status: "PUBLISHED" }, orderBy: { sortOrder: "asc" } }),
    db.class.findMany({
      where: { isActive: true, showOnWebsite: true },
      orderBy: [{ level: "asc" }, { nameEn: "asc" }],
      include: { department: true, program: true },
    }),
    db.department.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
  ]);
  return {
    programs: programs.map((p) => ({
      id: p.id,
      slug: p.slug,
      nameBn: p.nameBn,
      nameEn: p.nameEn,
      levelBn: p.levelBn,
      levelEn: p.levelEn,
      durationBn: p.durationBn,
      durationEn: p.durationEn,
      descriptionBn: sanitizeRichText(p.descriptionBn),
      descriptionEn: sanitizeRichText(p.descriptionEn),
    })),
    classes: classes.map((c) => ({
      id: c.id,
      nameBn: c.nameBn,
      nameEn: c.nameEn,
      descriptionBn: c.descriptionBn,
      descriptionEn: c.descriptionEn,
      programId: c.programId,
      department: c.department ? { nameBn: c.department.nameBn, nameEn: c.department.nameEn } : null,
    })),
    departments: departments.map((d) => ({ id: d.id, nameBn: d.nameBn, nameEn: d.nameEn, descriptionBn: d.descriptionBn, descriptionEn: d.descriptionEn })),
  };
}

export async function getPublicDocuments(types?: string[]) {
  "use cache";
  cacheLife("content");
  cacheTag(TAGS.academics, TAGS.admission);
  const rows = await db.academicDocument.findMany({
    where: { ...livePublished(), ...(types?.length ? { type: { in: types as never[] } } : {}) },
    orderBy: [{ type: "asc" }, { sortOrder: "asc" }, { publishedAt: "desc" }],
    include: { file: true, class: true, academicYear: true },
  });
  return rows
    .map((d) => ({
      id: d.id,
      type: d.type,
      titleBn: d.titleBn,
      titleEn: d.titleEn,
      descriptionBn: d.descriptionBn,
      descriptionEn: d.descriptionEn,
      publishedAt: d.publishedAt!,
      className: d.class ? { bn: d.class.nameBn, en: d.class.nameEn } : null,
      yearName: d.academicYear?.name ?? null,
      file: fileDto(d.file),
    }))
    .filter((d) => d.file !== null);
}

export async function getCalendar() {
  "use cache";
  cacheLife("content");
  cacheTag(TAGS.academics);
  const year = await db.academicYear.findFirst({ where: { isCurrent: true } });
  const rows = await db.calendarEvent.findMany({
    where: { isPublished: true, ...(year ? { OR: [{ academicYearId: year.id }, { academicYearId: null, startsOn: { gte: year.startsOn, lte: year.endsOn } }] } : {}) },
    orderBy: { startsOn: "asc" },
  });
  return {
    yearName: year?.name ?? null,
    events: rows.map((e) => ({
      id: e.id,
      titleBn: e.titleBn,
      titleEn: e.titleEn,
      descriptionBn: e.descriptionBn,
      descriptionEn: e.descriptionEn,
      type: e.type,
      startsOn: e.startsOn,
      endsOn: e.endsOn,
    })),
  };
}

/** Classes and sections that have a published routine for the current year. */
export async function getRoutineIndex() {
  "use cache";
  cacheLife("content");
  cacheTag(TAGS.academics);
  const routines = await db.classRoutine.findMany({
    where: { status: "PUBLISHED", academicYear: { isCurrent: true } },
    include: { section: { include: { class: true } } },
    orderBy: [{ section: { class: { level: "asc" } } }, { section: { name: "asc" } }],
  });
  return routines.map((r) => ({
    sectionId: r.sectionId,
    sectionName: r.section.name,
    classId: r.section.classId,
    classNameBn: r.section.class.nameBn,
    classNameEn: r.section.class.nameEn,
  }));
}

export async function getPublishedRoutine(sectionId: string) {
  "use cache";
  cacheLife("content");
  cacheTag(TAGS.academics);
  const routine = await db.classRoutine.findFirst({
    where: { sectionId, status: "PUBLISHED", academicYear: { isCurrent: true } },
    include: {
      academicYear: true,
      section: { include: { class: true } },
      slots: { include: { subject: true, teacher: true }, orderBy: [{ day: "asc" }, { startTime: "asc" }] },
    },
  });
  if (!routine) return null;
  return {
    yearName: routine.academicYear.name,
    classNameBn: routine.section.class.nameBn,
    classNameEn: routine.section.class.nameEn,
    sectionName: routine.section.name,
    noteBn: routine.noteBn,
    noteEn: routine.noteEn,
    updatedAt: routine.updatedAt,
    slots: routine.slots.map((s) => ({
      id: s.id,
      day: s.day,
      startTime: s.startTime,
      endTime: s.endTime,
      labelBn: s.labelBn || s.subject?.nameBn || "",
      labelEn: s.labelEn || s.subject?.nameEn || "",
      teacherBn: s.teacher && s.teacher.isPublic ? s.teacher.nameBn : "",
      teacherEn: s.teacher && s.teacher.isPublic ? s.teacher.nameEn : "",
      room: s.room,
    })),
  };
}

/** Published exam schedules (examination routine) derived from exam subjects. */
export async function getExamSchedules() {
  "use cache";
  cacheLife("content");
  cacheTag(TAGS.academics, TAGS.results);
  const exams = await db.examination.findMany({
    where: { deletedAt: null, status: { in: ["SCHEDULED", "ONGOING"] } },
    orderBy: { startsOn: "asc" },
    include: {
      classes: {
        include: { class: true, subjects: { where: { examDate: { not: null } }, orderBy: [{ examDate: "asc" }, { startTime: "asc" }] } },
        orderBy: { class: { level: "asc" } },
      },
    },
  });
  return exams
    .map((e) => ({
      id: e.id,
      nameBn: e.nameBn,
      nameEn: e.nameEn,
      startsOn: e.startsOn,
      endsOn: e.endsOn,
      classes: e.classes
        .filter((c) => c.subjects.length > 0)
        .map((c) => ({
          classNameBn: c.class.nameBn,
          classNameEn: c.class.nameEn,
          subjects: c.subjects.map((s) => ({ id: s.id, nameBn: s.nameBn, nameEn: s.nameEn, examDate: s.examDate!, startTime: s.startTime, endTime: s.endTime })),
        })),
    }))
    .filter((e) => e.classes.length > 0);
}

// ───────────────────────── Admission ─────────────────────────

export async function getCurrentAdmission() {
  "use cache";
  cacheLife("content");
  cacheTag(TAGS.admission);
  const s = await db.admissionSession.findFirst({
    where: { status: "PUBLISHED", publishedAt: { lte: new Date() } },
    orderBy: { publishedAt: "desc" },
    include: {
      academicYear: true,
      classes: { include: { class: true }, orderBy: { class: { level: "asc" } } },
      dates: { orderBy: [{ sortOrder: "asc" }, { date: "asc" }] },
      documents: { where: livePublished(), include: { file: true }, orderBy: { sortOrder: "asc" } },
    },
  });
  if (!s) return null;
  const now = Date.now();
  const opens = s.applicationOpensAt?.getTime() ?? null;
  const closes = s.applicationClosesAt?.getTime() ?? null;
  const windowOpen = (opens === null || opens <= now) && (closes === null || closes > now);
  return {
    id: s.id,
    titleBn: s.titleBn,
    titleEn: s.titleEn,
    summaryBn: s.summaryBn,
    summaryEn: s.summaryEn,
    eligibilityBn: sanitizeRichText(s.eligibilityBn),
    eligibilityEn: sanitizeRichText(s.eligibilityEn),
    requiredDocumentsBn: sanitizeRichText(s.requiredDocumentsBn),
    requiredDocumentsEn: sanitizeRichText(s.requiredDocumentsEn),
    procedureBn: sanitizeRichText(s.procedureBn),
    procedureEn: sanitizeRichText(s.procedureEn),
    feesBn: sanitizeRichText(s.feesBn),
    feesEn: sanitizeRichText(s.feesEn),
    yearName: s.academicYear?.name ?? null,
    applicationOpensAt: s.applicationOpensAt,
    applicationClosesAt: s.applicationClosesAt,
    acceptsOnline: s.acceptOnlineApplications && windowOpen,
    classes: s.classes.map((c) => ({ classId: c.classId, nameBn: c.class.nameBn, nameEn: c.class.nameEn, seats: c.seats, noteBn: c.noteBn, noteEn: c.noteEn })),
    dates: s.dates.map((d) => ({ id: d.id, labelBn: d.labelBn, labelEn: d.labelEn, date: d.date })),
    documents: s.documents
      .map((d) => ({ id: d.id, titleBn: d.titleBn, titleEn: d.titleEn, file: fileDto(d.file) }))
      .filter((d) => d.file !== null),
  };
}

// ───────────────────────── Result search options ─────────────────────────

/**
 * Options for the public result search form: only exam-classes whose results
 * are PUBLISHED. Contains no student data.
 */
export async function getResultSearchOptions() {
  "use cache";
  cacheLife("content");
  cacheTag(TAGS.results);
  const rows = await db.examinationClass.findMany({
    where: { publicationStatus: "PUBLISHED", examination: { deletedAt: null } },
    include: { examination: { include: { academicYear: true } }, class: true },
    orderBy: [{ examination: { academicYear: { startsOn: "desc" } } }, { examination: { startsOn: "desc" } }, { class: { level: "asc" } }],
  });
  const years = new Map<string, { id: string; name: string; exams: Map<string, { id: string; nameBn: string; nameEn: string; classes: { id: string; nameBn: string; nameEn: string }[] }> }>();
  for (const r of rows) {
    const y = r.examination.academicYear;
    if (!years.has(y.id)) years.set(y.id, { id: y.id, name: y.name, exams: new Map() });
    const year = years.get(y.id)!;
    if (!year.exams.has(r.examinationId)) {
      year.exams.set(r.examinationId, { id: r.examinationId, nameBn: r.examination.nameBn, nameEn: r.examination.nameEn, classes: [] });
    }
    year.exams.get(r.examinationId)!.classes.push({ id: r.classId, nameBn: r.class.nameBn, nameEn: r.class.nameEn });
  }
  return [...years.values()].map((y) => ({ id: y.id, name: y.name, exams: [...y.exams.values()] }));
}
