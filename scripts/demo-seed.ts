/**
 * DEMO DATA — for local development, screenshots and end-to-end tests only.
 *
 *   npm run db:demo -- --yes
 *
 * Everything created here is fictional and clearly labelled (names end in
 * "Demo"/"ডেমো", EIIN 000000, example.com addresses). It refuses to run when
 * NODE_ENV=production. Never run it against a live institution's database.
 */
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import type { Employee, Prisma, Subject } from "../src/generated/prisma/client";
import { computeResult, type GradingRules } from "../src/lib/grading";
import { hashPasswordCore } from "../src/server/auth/password-core";
import { createScriptClient } from "./script-db";

if (process.env.NODE_ENV === "production") {
  console.error("Refusing to load demo data with NODE_ENV=production.");
  process.exit(1);
}
{
  // Demo data wipes content: only ever run it against a database on this machine.
  const host = (() => {
    try {
      return new URL(process.env.DATABASE_URL ?? "").hostname;
    } catch {
      return "";
    }
  })();
  if (!["localhost", "127.0.0.1", "::1", "db"].includes(host) && !process.argv.includes("--allow-remote-database")) {
    console.error(`Refusing to load demo data into a non-local database (${host || "unknown host"}).`);
    process.exit(1);
  }
}
if (!process.argv.includes("--yes")) {
  console.error("This replaces content with demo data. Re-run with --yes to confirm.");
  process.exit(1);
}

const db = createScriptClient();
const STORAGE = path.resolve(process.cwd(), process.env.LOCAL_STORAGE_DIR ?? "./storage");
const DEMO_ADMIN = { email: "admin@example.com", password: "Demo-Admin-2026!", name: "Demo Super Admin" };

const PALETTES = [
  ["#0f4031", "#d9b977"],
  ["#154f3b", "#e8d4a6"],
  ["#6b5428", "#f4ead2"],
  ["#1c6249", "#f9f7f3"],
  ["#3a362e", "#d9b977"],
  ["#0b3327", "#c9a154"],
];

async function demoImage(label: string, index: number, w = 1600, h = 1000) {
  const [bg, fg] = PALETTES[index % PALETTES.length];
  const tiles: string[] = [];
  for (let x = 0; x < w; x += 120) for (let y = 0; y < h; y += 120) tiles.push(`<g transform="translate(${x + 60} ${y + 60})"><rect x="-26" y="-26" width="52" height="52" fill="none" stroke="${fg}" stroke-opacity="0.14" stroke-width="2"/><rect x="-26" y="-26" width="52" height="52" transform="rotate(45)" fill="none" stroke="${fg}" stroke-opacity="0.14" stroke-width="2"/></g>`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${bg}"/>${tiles.join("")}<rect x="${w / 2 - 330}" y="${h / 2 - 70}" width="660" height="140" fill="${bg}" stroke="${fg}" stroke-width="2"/><text x="50%" y="${h / 2 - 8}" fill="${fg}" font-family="Georgia, serif" font-size="46" text-anchor="middle">${label}</text><text x="50%" y="${h / 2 + 42}" fill="${fg}" fill-opacity="0.75" font-family="Arial, sans-serif" font-size="24" text-anchor="middle" letter-spacing="6">SAMPLE IMAGE · DEMO DATA</text></svg>`;
  const buf = await sharp(Buffer.from(svg)).webp({ quality: 80 }).toBuffer({ resolveWithObject: true });
  const key = `public/demo/${crypto.randomUUID()}.webp`;
  await fs.mkdir(path.join(STORAGE, "public", "demo"), { recursive: true });
  await fs.writeFile(path.join(STORAGE, key), buf.data);
  return db.mediaAsset.create({
    data: { provider: "LOCAL", storageKey: key, visibility: "PUBLIC", kind: "IMAGE", mimeType: "image/webp", sizeBytes: buf.data.length, width: buf.info.width, height: buf.info.height, originalName: `${label}.webp`, checksum: crypto.createHash("sha256").update(buf.data).digest("hex"), altEn: `${label} (sample image)`, altBn: "নমুনা ছবি" },
  });
}

/** Minimal valid one-page PDF with plain text, for demo notice attachments. */
async function demoPdf(title: string) {
  const text = `${title} - DEMO DOCUMENT`.replace(/[()\\]/g, "");
  const stream = `BT /F1 18 Tf 72 760 Td (${text}) Tj ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let body = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((o, i) => {
    offsets.push(body.length);
    body += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  const buf = Buffer.from(body);
  const key = `public/demo/${crypto.randomUUID()}.pdf`;
  await fs.mkdir(path.join(STORAGE, "public", "demo"), { recursive: true });
  await fs.writeFile(path.join(STORAGE, key), buf);
  return db.mediaAsset.create({ data: { provider: "LOCAL", storageKey: key, visibility: "PUBLIC", kind: "PDF", mimeType: "application/pdf", sizeBytes: buf.length, originalName: `${title}.pdf`, checksum: crypto.createHash("sha256").update(buf).digest("hex") } });
}

const d = (s: string) => new Date(`${s}T00:00:00.000Z`);
const daysFromNow = (n: number) => new Date(Date.now() + n * 86_400_000);

async function wipe() {
  // Order matters for foreign keys. Users, roles and permissions are kept.
  await db.$transaction([
    db.resultRevision.deleteMany(), db.resultSubjectMark.deleteMany(), db.studentResult.deleteMany(), db.resultImportRow.deleteMany(), db.resultImport.deleteMany(),
    db.resultDocument.deleteMany(), db.examinationSubject.deleteMany(), db.examinationClass.deleteMany(), db.examination.deleteMany(),
    db.feePayment.deleteMany(), db.feeRecord.deleteMany(), db.feeCategory.deleteMany(), db.attendanceRecord.deleteMany(), db.attendanceSession.deleteMany(),
    db.admissionApplicationDocument.deleteMany(), db.admissionApplication.deleteMany(), db.admissionDate.deleteMany(), db.admissionSessionClass.deleteMany(),
    db.academicDocument.deleteMany(), db.admissionSession.deleteMany(), db.routineSlot.deleteMany(), db.classRoutine.deleteMany(), db.calendarEvent.deleteMany(),
    db.classSubject.deleteMany(), db.guardian.deleteMany(), db.enrollment.deleteMany(), db.student.deleteMany(), db.section.deleteMany(), db.class.deleteMany(),
    db.subject.deleteMany(), db.program.deleteMany(), db.employee.deleteMany(), db.department.deleteMany(), db.academicYear.deleteMany(),
    db.noticeImage.deleteMany(), db.notice.deleteMany(), db.newsPost.deleteMany(), db.event.deleteMany(), db.galleryImage.deleteMany(), db.galleryAlbum.deleteMany(),
    db.heroSlide.deleteMany(), db.announcement.deleteMany(), db.achievement.deleteMany(), db.committeeMember.deleteMany(), db.facility.deleteMany(),
    db.sitePage.deleteMany(), db.contactMessage.deleteMany(), db.socialLink.deleteMany(), db.pageSeo.deleteMany(),
  ], { maxWait: 10_000, timeout: 60_000 });
  await db.institutionSettings.update({ where: { id: "default" }, data: { logoId: null, faviconId: null, ogImageId: null, principalPhotoId: null } });
  await db.homeContent.update({ where: { id: "default" }, data: { introImageId: null } });
  await db.aboutContent.update({ where: { id: "default" }, data: { founderPhotoId: null } });
  await db.mediaAsset.deleteMany({ where: { storageKey: { startsWith: "public/demo/" } } });
  await fs.rm(path.join(STORAGE, "public", "demo"), { recursive: true, force: true });
}

async function main() {
  const roles = await db.role.count();
  if (!roles) throw new Error("Run `npm run db:seed` first.");
  await wipe();

  // ── Institution ──
  await db.institutionSettings.update({
    where: { id: "default" },
    data: {
      nameBn: "ডেমো দারুল উলূম আলিয়া মাদ্রাসা",
      nameEn: "Demo Darul Uloom Alia Madrasa",
      shortNameBn: "ডেমো মাদ্রাসা",
      shortNameEn: "Demo Madrasa",
      nameAr: "مدرسة دار العلوم العالية",
      taglineBn: "জ্ঞান, আদব ও আমলের সমন্বয়ে আলোকিত মানুষ গড়ার প্রতিষ্ঠান (নমুনা তথ্য)",
      taglineEn: "Nurturing knowledge, character and practice (sample content)",
      eiin: "000000",
      institutionCode: "0000",
      affiliationBn: "নমুনা শিক্ষা বোর্ড (ডেমো)",
      affiliationEn: "Sample Education Board (demo)",
      establishedYear: 1985,
      addressBn: "নমুনা রোড, সদর, ঢাকা (ডেমো ঠিকানা)",
      addressEn: "Sample Road, Sadar, Dhaka (demo address)",
      phone: "+880 1700-000000",
      email: "office@example.com",
      officeHoursBn: "শনি–বৃহস্পতি, সকাল ৮টা – বিকাল ৪টা",
      officeHoursEn: "Sat–Thu, 8:00 AM – 4:00 PM",
      mapLatitude: 23.7509,
      mapLongitude: 90.3935,
      principalNameBn: "অধ্যক্ষ (ডেমো)",
      principalNameEn: "Principal (Demo)",
      principalDesignationBn: "অধ্যক্ষ",
      principalDesignationEn: "Principal",
      principalMessageTitleBn: "অধ্যক্ষের বাণী",
      principalMessageTitleEn: "Message from the Principal",
      principalMessageBn: "<p>আলহামদুলিল্লাহ। আমাদের মাদ্রাসা দীনি ও আধুনিক শিক্ষার সমন্বয়ে শিক্ষার্থীদের নৈতিক, জ্ঞানী ও দায়িত্বশীল মানুষ হিসেবে গড়ে তোলার চেষ্টা করে। শিক্ষক, অভিভাবক ও শিক্ষার্থীদের সম্মিলিত প্রচেষ্টায় আমরা একটি শৃঙ্খলাপূর্ণ ও আন্তরিক শিক্ষা পরিবেশ বজায় রাখতে প্রতিশ্রুতিবদ্ধ।</p><p>এটি নমুনা বাণী — প্রকৃত বাণী অ্যাডমিন প্যানেল থেকে লিখুন।</p>",
      principalMessageEn: "<p>Alhamdulillah. Our madrasa combines religious and general education to nurture students who are knowledgeable, ethical and responsible. Together with teachers, guardians and students we are committed to a disciplined and caring learning environment.</p><p>This is a sample message — write the real one in the admin panel.</p>",
      footerAboutBn: "দীনি ও সাধারণ শিক্ষার সমন্বিত প্রতিষ্ঠান। (এই সাইটে প্রদর্শিত সকল তথ্য নমুনা।)",
      footerAboutEn: "An institution of integrated religious and general education. (All information shown is sample data.)",
      seoDescriptionEn: "Demo madrasa website — sample data for preview.",
      admissionFormEnabled: true,
    },
  });
  await db.socialLink.create({ data: { platform: "FACEBOOK", url: "https://www.facebook.com/", label: "Facebook" } });
  await db.socialLink.create({ data: { platform: "YOUTUBE", url: "https://www.youtube.com/", label: "YouTube" } });

  // ── Academic structure ──
  const y2026 = await db.academicYear.create({ data: { name: "2026", startsOn: d("2026-01-01"), endsOn: d("2026-12-31"), isCurrent: true } });
  await db.academicYear.create({ data: { name: "2025", startsOn: d("2025-01-01"), endsOn: d("2025-12-31") } });
  const deptGeneral = await db.department.create({ data: { slug: "general", nameBn: "সাধারণ বিভাগ", nameEn: "General", sortOrder: 0 } });
  const deptHifz = await db.department.create({ data: { slug: "hifz", nameBn: "হিফজ বিভাগ", nameEn: "Hifz", sortOrder: 1 } });
  const progEbt = await db.program.create({ data: { slug: "ebtedayee", nameBn: "ইবতেদায়ী", nameEn: "Ebtedayee", levelBn: "প্রাথমিক", levelEn: "Primary", durationBn: "৫ বছর", durationEn: "5 years", descriptionBn: "<p>প্রথম থেকে পঞ্চম শ্রেণি পর্যন্ত প্রাথমিক স্তর।</p>", descriptionEn: "<p>Primary level from class one to five.</p>", status: "PUBLISHED", sortOrder: 0 } });
  const progDakhil = await db.program.create({ data: { slug: "dakhil", nameBn: "দাখিল", nameEn: "Dakhil", levelBn: "মাধ্যমিক", levelEn: "Secondary", durationBn: "৫ বছর (৬ষ্ঠ–১০ম)", durationEn: "5 years (classes 6–10)", descriptionBn: "<p>ষষ্ঠ থেকে দশম শ্রেণি; কুরআন, হাদিস, আরবি ও সাধারণ বিষয়ের সমন্বিত পাঠ্যক্রম।</p>", descriptionEn: "<p>Classes six to ten; an integrated curriculum of Quran, Hadith, Arabic and general subjects.</p>", status: "PUBLISHED", sortOrder: 1 } });
  const progHifz = await db.program.create({ data: { slug: "hifz", nameBn: "হিফজুল কুরআন", nameEn: "Hifzul Quran", levelBn: "বিশেষ", levelEn: "Special", durationBn: "২–৩ বছর", durationEn: "2–3 years", descriptionBn: "<p>অভিজ্ঞ হাফেজ শিক্ষকের তত্ত্বাবধানে পবিত্র কুরআন হিফজ।</p>", descriptionEn: "<p>Memorisation of the Holy Quran under experienced hafiz teachers.</p>", status: "PUBLISHED", sortOrder: 2 } });

  const classDefs = [
    { code: "C5", nameBn: "পঞ্চম শ্রেণি", nameEn: "Class Five", level: 5, programId: progEbt.id },
    { code: "C6", nameBn: "ষষ্ঠ শ্রেণি", nameEn: "Class Six", level: 6, programId: progDakhil.id },
    { code: "C7", nameBn: "সপ্তম শ্রেণি", nameEn: "Class Seven", level: 7, programId: progDakhil.id },
    { code: "C8", nameBn: "অষ্টম শ্রেণি", nameEn: "Class Eight", level: 8, programId: progDakhil.id },
    { code: "D9", nameBn: "দাখিল নবম", nameEn: "Dakhil Class Nine", level: 9, programId: progDakhil.id },
    { code: "D10", nameBn: "দাখিল দশম", nameEn: "Dakhil Class Ten", level: 10, programId: progDakhil.id },
    { code: "HIFZ", nameBn: "হিফজ", nameEn: "Hifz", level: 20, programId: progHifz.id, departmentId: deptHifz.id },
  ];
  const classes = [];
  for (const c of classDefs) {
    classes.push(await db.class.create({ data: { departmentId: deptGeneral.id, ...c, sections: { create: c.code === "D9" ? [{ name: "A" }, { name: "B" }] : [{ name: "A" }] } }, include: { sections: true } }));
  }
  const class9 = classes.find((c) => c.code === "D9")!;
  const sec9A = class9.sections.find((s) => s.name === "A")!;

  const subjectDefs: [string, string, string, boolean?][] = [
    ["QUR", "কুরআন মাজিদ ও তাজবিদ", "Quran Majid & Tajweed"],
    ["HAD", "হাদিস শরিফ", "Hadith Sharif"],
    ["ARB1", "আরবি ১ম পত্র", "Arabic 1st Paper"],
    ["FIQ", "ফিকহ", "Fiqh"],
    ["BAN", "বাংলা", "Bangla"],
    ["ENG", "ইংরেজি", "English"],
    ["MATH", "গণিত", "Mathematics"],
    ["ICT", "তথ্য ও যোগাযোগ প্রযুক্তি", "ICT", true],
  ];
  const subjects: Subject[] = [];
  for (const [code, nameBn, nameEn] of subjectDefs) subjects.push(await db.subject.create({ data: { code, nameBn, nameEn, departmentId: deptGeneral.id } }));

  // ── People ──
  const teacherDefs: [string, string, string, string, string][] = [
    ["মাওলানা আব্দুর রহমান (ডেমো)", "Maulana Abdur Rahman (Demo)", "সহকারী অধ্যাপক, হাদিস", "Assistant Professor, Hadith", "কামিল (হাদিস), এম.এ"],
    ["মুফতি ইউসুফ আলী (ডেমো)", "Mufti Yusuf Ali (Demo)", "প্রভাষক, ফিকহ", "Lecturer, Fiqh", "কামিল (ফিকহ)"],
    ["হাফেজ নাজমুল হক (ডেমো)", "Hafiz Nazmul Haque (Demo)", "হিফজ শিক্ষক", "Hifz Teacher", "হাফেজ, দাওরায়ে হাদিস"],
    ["মোছাঃ ফাতেমা খাতুন (ডেমো)", "Mst. Fatema Khatun (Demo)", "সহকারী শিক্ষক, বাংলা", "Assistant Teacher, Bangla", "এম.এ (বাংলা)"],
    ["মোঃ আরিফুল ইসলাম (ডেমো)", "Md. Ariful Islam (Demo)", "সহকারী শিক্ষক, গণিত", "Assistant Teacher, Mathematics", "এম.এসসি (গণিত)"],
    ["মোঃ সাইফুল্লাহ (ডেমো)", "Md. Saifullah (Demo)", "সহকারী শিক্ষক, ইংরেজি", "Assistant Teacher, English", "এম.এ (ইংরেজি)"],
    ["মাওলানা হাবিবুর রহমান (ডেমো)", "Maulana Habibur Rahman (Demo)", "প্রভাষক, আরবি", "Lecturer, Arabic", "কামিল (আদব)"],
    ["মোঃ তানভীর আহমেদ (ডেমো)", "Md. Tanvir Ahmed (Demo)", "সহকারী শিক্ষক, আইসিটি", "Assistant Teacher, ICT", "বি.এসসি (সিএসই)"],
  ];
  const teachers: Employee[] = [];
  for (const [i, t] of teacherDefs.entries()) {
    const photo = await demoImage("Teacher", i, 800, 1000);
    teachers.push(await db.employee.create({ data: { type: "TEACHER", nameBn: t[0], nameEn: t[1], designationBn: t[2], designationEn: t[3], qualificationBn: t[4], qualificationEn: t[4], departmentId: deptGeneral.id, photoId: photo.id, sortOrder: i, joiningDate: d(`20${10 + i}-01-01`), email: `teacher${i + 1}@example.com` } }));
  }
  await db.employee.create({ data: { type: "STAFF", nameBn: "মোঃ কামাল হোসেন (ডেমো)", nameEn: "Md. Kamal Hossain (Demo)", designationBn: "অফিস সহকারী", designationEn: "Office Assistant", sortOrder: 20 } });

  for (const [i, s] of subjects.entries()) {
    await db.classSubject.create({ data: { classId: class9.id, subjectId: s.id, academicYearId: y2026.id, teacherId: teachers[i % teachers.length].id, isOptional: s.code === "ICT", sortOrder: i } });
  }

  const firstNames = ["আব্দুল্লাহ", "মুহাম্মদ", "আহমদ", "উমর", "ইব্রাহিম", "ইউসুফ", "হাসান", "হুসাইন", "আনাস", "সাদ", "যায়েদ", "তালহা", "মুসা", "ঈসা", "ইসমাইল"];
  const firstEn = ["Abdullah", "Muhammad", "Ahmad", "Umar", "Ibrahim", "Yusuf", "Hasan", "Husain", "Anas", "Saad", "Zayed", "Talha", "Musa", "Isa", "Ismail"];
  const studentIds: { enrollmentId: string; studentId: string; roll: number; reg: string; nameBn: string; nameEn: string }[] = [];
  for (let i = 0; i < 24; i++) {
    const roll = i + 1;
    const reg = `2026${String(9000 + roll)}`;
    const nameBn = `${firstNames[i % firstNames.length]} ${i >= 15 ? "রহমান" : "হক"} (ডেমো)`;
    const nameEn = `${firstEn[i % firstEn.length]} ${i >= 15 ? "Rahman" : "Haque"} (Demo)`;
    const s = await db.student.create({
      data: {
        studentCode: `S2026${String(roll).padStart(4, "0")}`,
        nameBn,
        nameEn,
        gender: "MALE",
        dateOfBirth: d(`2011-0${(i % 9) + 1}-1${i % 9}`),
        fatherNameBn: "পিতার নাম (ডেমো)",
        motherNameBn: "মাতার নাম (ডেমো)",
        phone: `0170000${String(1000 + i)}`,
        admissionDate: d("2026-01-05"),
        guardians: { create: { name: "Guardian (Demo)", relation: "Father", phone: `0170000${String(1000 + i)}`, isPrimary: true } },
        enrollments: { create: { academicYearId: y2026.id, classId: class9.id, sectionId: sec9A.id, roll, registrationNo: reg } },
      },
      include: { enrollments: true },
    });
    studentIds.push({ enrollmentId: s.enrollments[0].id, studentId: s.id, roll, reg, nameBn, nameEn });
  }

  // ── Results ──
  const scheme = await db.gradingScheme.findFirst({ include: { bands: true }, orderBy: { createdAt: "asc" } });
  if (!scheme) throw new Error("Grading template missing — run the seed.");
  await db.gradingScheme.update({ where: { id: scheme.id }, data: { isVerified: true, verifiedAt: new Date(), description: `${scheme.description} [Marked verified by the demo script for preview only.]` } });
  const rules: GradingRules = {
    calculatesGpa: scheme.calculatesGpa,
    maxGpa: scheme.maxGpa?.toNumber() ?? null,
    optionalSubjectThreshold: scheme.optionalSubjectThreshold?.toNumber() ?? null,
    failIfAnySubjectFails: scheme.failIfAnySubjectFails,
    overallGradeBasis: scheme.overallGradeBasis,
    bands: scheme.bands.map((b) => ({ label: b.label, minPercent: b.minPercent.toNumber(), point: b.point?.toNumber() ?? null, isFail: b.isFail })),
  };
  const half = await db.examination.create({ data: { nameBn: "অর্ধবার্ষিক পরীক্ষা ২০২৬", nameEn: "Half-yearly Examination 2026", type: "HALF_YEARLY", academicYearId: y2026.id, startsOn: d("2026-06-14"), endsOn: d("2026-06-25"), status: "COMPLETED" } });
  const ec = await db.examinationClass.create({ data: { examinationId: half.id, classId: class9.id, gradingSchemeId: scheme.id, publicationStatus: "PUBLISHED", publishedAt: d("2026-07-10"), showParentNames: true, showMeritPosition: true, resultNoteBn: "এটি নমুনা ফলাফল।", resultNoteEn: "This is a sample result." } });
  const examSubjects = [];
  for (const [i, s] of subjects.entries()) examSubjects.push(await db.examinationSubject.create({ data: { examinationClassId: ec.id, subjectId: s.id, nameBn: s.nameBn, nameEn: s.nameEn, code: s.code, fullMarks: 100, passMarks: 33, isOptional: s.code === "ICT", sortOrder: i } }));
  let seed = 7;
  const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  for (const st of studentIds) {
    const marks = examSubjects.map((es) => ({ es, obtained: st.roll === 7 && es.code === "MATH" ? 28 : Math.round(45 + rand() * 53), isAbsent: st.roll === 19 && es.code === "ENG" }));
    const computed = computeResult(rules, marks.map((m) => ({ fullMarks: 100, passMarks: 33, obtained: m.isAbsent ? null : m.obtained, isAbsent: m.isAbsent, isOptional: m.es.isOptional, includeInGpa: true })));
    await db.studentResult.create({
      data: {
        examinationClassId: ec.id, studentId: st.studentId, roll: String(st.roll), registrationNo: st.reg, studentNameBn: st.nameBn, studentNameEn: st.nameEn, fatherName: "পিতার নাম (ডেমো)", motherName: "মাতার নাম (ডেমো)", sectionName: "A",
        totalObtained: computed.totalObtained, totalFullMarks: computed.totalFullMarks, percentage: computed.percentage, gpa: computed.gpa, letterGrade: computed.letterGrade, outcome: computed.outcome, source: "MANUAL",
        marks: { create: marks.map((m, i) => ({ examSubjectId: m.es.id, obtained: m.isAbsent ? null : m.obtained, isAbsent: m.isAbsent, letterGrade: computed.subjects[i].letterGrade, gradePoint: computed.subjects[i].gradePoint, isPass: computed.subjects[i].isPass })) },
      },
    });
  }
  const passed = await db.studentResult.findMany({ where: { examinationClassId: ec.id, outcome: "PASS" }, orderBy: [{ gpa: "desc" }, { totalObtained: "desc" }] });
  for (const [i, r] of passed.entries()) await db.studentResult.update({ where: { id: r.id }, data: { meritPosition: i + 1 } });
  const annual = await db.examination.create({ data: { nameBn: "বার্ষিক পরীক্ষা ২০২৬", nameEn: "Annual Examination 2026", type: "ANNUAL", academicYearId: y2026.id, startsOn: daysFromNow(10), endsOn: daysFromNow(20), status: "SCHEDULED" } });
  const ecAnnual = await db.examinationClass.create({ data: { examinationId: annual.id, classId: class9.id, gradingSchemeId: scheme.id } });
  for (const [i, s] of subjects.slice(0, 6).entries()) await db.examinationSubject.create({ data: { examinationClassId: ecAnnual.id, subjectId: s.id, nameBn: s.nameBn, nameEn: s.nameEn, code: s.code, fullMarks: 100, passMarks: 33, sortOrder: i, examDate: d(daysFromNow(10 + i * 2).toISOString().slice(0, 10)), startTime: "10:00", endTime: "13:00" } });

  // ── Routine ──
  const routine = await db.classRoutine.create({ data: { academicYearId: y2026.id, sectionId: sec9A.id, status: "PUBLISHED", publishedAt: new Date() } });
  const times = [["08:00", "08:45"], ["08:45", "09:30"], ["09:30", "10:15"], ["10:15", "10:45"], ["10:45", "11:30"], ["11:30", "12:15"]];
  const days = ["SAT", "SUN", "MON", "TUE", "WED", "THU"] as const;
  const slots: Prisma.RoutineSlotCreateManyInput[] = [];
  days.forEach((day, di) => times.forEach(([startTime, endTime], ti) => {
    if (ti === 3) slots.push({ routineId: routine.id, day, startTime, endTime, labelBn: "বিরতি", labelEn: "Break" });
    else {
      const s = subjects[(di + ti) % subjects.length];
      slots.push({ routineId: routine.id, day, startTime, endTime, subjectId: s.id, teacherId: teachers[(di + ti) % teachers.length].id, room: "201" });
    }
  }));
  await db.routineSlot.createMany({ data: slots });

  // ── Calendar ──
  const cal: [string, string, string, "HOLIDAY" | "EXAM" | "ACADEMIC" | "EVENT", string?][] = [
    ["2026-01-01", "শিক্ষাবর্ষ শুরু", "Academic year begins", "ACADEMIC"],
    ["2026-02-21", "শহীদ দিবস ও আন্তর্জাতিক মাতৃভাষা দিবস", "Shaheed Day & International Mother Language Day", "HOLIDAY"],
    ["2026-03-26", "স্বাধীনতা ও জাতীয় দিবস", "Independence and National Day", "HOLIDAY"],
    ["2026-04-14", "পহেলা বৈশাখ", "Bangla New Year (Pohela Boishakh)", "HOLIDAY"],
    ["2026-06-14", "অর্ধবার্ষিক পরীক্ষা", "Half-yearly examination", "EXAM", "2026-06-25"],
    ["2026-12-16", "বিজয় দিবস", "Victory Day", "HOLIDAY"],
  ];
  for (const [start, bn, en, type, end] of cal) await db.calendarEvent.create({ data: { academicYearId: y2026.id, startsOn: d(start), endsOn: end ? d(end) : null, titleBn: bn, titleEn: en, type } });

  // ── Content ──
  const heroImgs = [await demoImage("Campus", 0), await demoImage("Library", 1), await demoImage("Prayer hall", 2)];
  for (const [i, img] of heroImgs.entries()) await db.heroSlide.create({ data: { imageId: img.id, captionBn: ["মাদ্রাসা ক্যাম্পাস (নমুনা ছবি)", "গ্রন্থাগার (নমুনা ছবি)", "নামাজের কক্ষ (নমুনা ছবি)"][i], captionEn: ["Campus (sample image)", "Library (sample image)", "Prayer hall (sample image)"][i], sortOrder: i } });
  const intro = await demoImage("Classroom", 3);
  await db.homeContent.update({
    where: { id: "default" },
    data: {
      heroEyebrowBn: "দীনি ও আধুনিক শিক্ষার সমন্বয়", heroEyebrowEn: "Religious and general education, together",
      heroSubtitleBn: "কুরআন-সুন্নাহর আলোকে জ্ঞান, আদব ও চরিত্র গঠনে নিবেদিত একটি শিক্ষা প্রতিষ্ঠান। (নমুনা লেখা)",
      heroSubtitleEn: "An institution devoted to knowledge, manners and character in the light of the Quran and Sunnah. (sample text)",
      introTitleBn: "আমাদের সম্পর্কে", introTitleEn: "About us",
      introBodyBn: "<p>১৯৮৫ সালে প্রতিষ্ঠিত এই নমুনা মাদ্রাসা ইবতেদায়ী থেকে দাখিল পর্যন্ত শিক্ষা প্রদান করে। এখানে অভিজ্ঞ শিক্ষকমণ্ডলী, সমৃদ্ধ গ্রন্থাগার ও শৃঙ্খলাপূর্ণ পরিবেশে শিক্ষার্থীরা দীনি ও সাধারণ শিক্ষা লাভ করে।</p>",
      introBodyEn: "<p>Founded in 1985, this sample madrasa offers education from Ebtedayee to Dakhil level, with experienced teachers, a well-stocked library and a disciplined environment.</p>",
      introImageId: intro.id,
    },
  });
  await db.aboutContent.update({
    where: { id: "default" },
    data: {
      historyBn: "<p>১৯৮৫ সালে স্থানীয় দানশীল ব্যক্তিদের উদ্যোগে মাদ্রাসাটির যাত্রা শুরু হয়। (নমুনা ইতিহাস)</p><p>শুরুতে একটি টিনশেড ঘরে মাত্র কয়েকজন শিক্ষার্থী নিয়ে পাঠদান শুরু হলেও বর্তমানে এটি একটি পূর্ণাঙ্গ দাখিল মাদ্রাসা।</p>",
      historyEn: "<p>The madrasa began in 1985 through the efforts of local benefactors. (sample history)</p><p>Starting with a handful of students in a tin-shed room, it has grown into a full Dakhil madrasa.</p>",
      missionBn: "<p>কুরআন-সুন্নাহর জ্ঞানে সমৃদ্ধ, নৈতিক ও দক্ষ মানুষ তৈরি করা।</p>", missionEn: "<p>To raise ethical, capable people grounded in the knowledge of the Quran and Sunnah.</p>",
      visionBn: "<p>দীনি ও আধুনিক শিক্ষার সমন্বয়ে একটি আদর্শ শিক্ষাপ্রতিষ্ঠান হিসেবে প্রতিষ্ঠিত হওয়া।</p>", visionEn: "<p>To be a model institution integrating religious and modern education.</p>",
      objectivesBn: "<ul><li>বিশুদ্ধ কুরআন তিলাওয়াত ও হিফজ শিক্ষা</li><li>হাদিস, ফিকহ ও আরবি ভাষায় দক্ষতা</li><li>বাংলা, ইংরেজি, গণিত ও বিজ্ঞানে মানসম্মত শিক্ষা</li><li>আদব, শৃঙ্খলা ও দেশপ্রেম</li></ul>",
      objectivesEn: "<ul><li>Correct Quran recitation and memorisation</li><li>Proficiency in Hadith, Fiqh and Arabic</li><li>Quality education in Bangla, English, mathematics and science</li><li>Manners, discipline and civic responsibility</li></ul>",
      founderNameBn: "প্রতিষ্ঠাতা (ডেমো)", founderNameEn: "Founder (Demo)", founderTitleBn: "প্রতিষ্ঠাতা সভাপতি", founderTitleEn: "Founding President",
      founderBioBn: "<p>নমুনা জীবনী।</p>", founderBioEn: "<p>Sample biography.</p>",
      recognitionBn: "<p>নমুনা তথ্য: প্রকৃত স্বীকৃতি ও অধিভুক্তির তথ্য এখানে লিখুন।</p>", recognitionEn: "<p>Sample text: enter the real recognition and affiliation details here.</p>",
    },
  });
  for (const [i, m] of [["সভাপতি", "President"], ["সদস্য সচিব", "Member Secretary"], ["অভিভাবক সদস্য", "Guardian Member"], ["শিক্ষক প্রতিনিধি", "Teacher Representative"], ["সদস্য", "Member"]].entries()) {
    await db.committeeMember.create({ data: { nameBn: `কমিটি সদস্য ${i + 1} (ডেমো)`, nameEn: `Committee Member ${i + 1} (Demo)`, roleBn: m[0], roleEn: m[1], sortOrder: i } });
  }
  for (const [i, f] of [["শ্রেণিকক্ষ", "Classrooms", "আলো-বাতাসপূর্ণ ২০টি শ্রেণিকক্ষ", "20 well-lit classrooms"], ["গ্রন্থাগার", "Library", "আরবি, বাংলা ও ইংরেজি বইয়ের সংগ্রহ", "Arabic, Bangla and English collection"], ["মসজিদ", "Mosque", "শিক্ষার্থী ও শিক্ষকদের জন্য মসজিদ", "Mosque for students and teachers"], ["কম্পিউটার ল্যাব", "Computer lab", "আইসিটি শিক্ষার জন্য কম্পিউটার ল্যাব", "Computer lab for ICT"]].entries()) {
    await db.facility.create({ data: { titleBn: f[0], titleEn: f[1], descriptionBn: f[2], descriptionEn: f[3], imageId: (await demoImage(f[1], i + 1, 1200, 750)).id, sortOrder: i } });
  }
  for (const [i, a] of [["অর্ধবার্ষিক পরীক্ষার ফলাফল প্রকাশিত হয়েছে — রোল ও রেজিস্ট্রেশন নম্বর দিয়ে দেখুন।", "Half-yearly results are published — search with roll and registration number.", "/results", "IMPORTANT"], ["২০২৭ শিক্ষাবর্ষে ভর্তি চলছে।", "Admission for the 2027 academic year is open.", "/admission", "INFO"], ["এটি নমুনা ঘোষণা।", "This is a sample announcement.", "", "INFO"]].entries()) {
    await db.announcement.create({ data: { textBn: a[0], textEn: a[1], href: a[2], tone: a[3] as "INFO" | "IMPORTANT", sortOrder: i } });
  }
  for (const [i, a] of [["দাখিল পরীক্ষায় শতভাগ পাস (নমুনা)", "100% pass rate in Dakhil examination (sample)", 2025], ["জেলা পর্যায়ে কেরাত প্রতিযোগিতায় প্রথম স্থান (নমুনা)", "First place in district qirat competition (sample)", 2024], ["বিজ্ঞান মেলায় অংশগ্রহণ (নমুনা)", "Participation in the science fair (sample)", 2023]].entries()) {
    await db.achievement.create({ data: { titleBn: String(a[0]), titleEn: String(a[1]), year: Number(a[2]), status: "PUBLISHED", sortOrder: i } });
  }

  const cats = Object.fromEntries((await db.category.findMany()).map((c) => [`${c.scope}:${c.slug}`, c.id]));
  const pdf = await demoPdf("Half-yearly result notice");
  const notices: [string, string, string, number, boolean, string?][] = [
    ["অর্ধবার্ষিক পরীক্ষার ফলাফল প্রকাশ", "Publication of half-yearly examination results", "result", -3, true, pdf.id],
    ["বার্ষিক পরীক্ষার সময়সূচি ২০২৬", "Annual examination schedule 2026", "examination", -6, false],
    ["২০২৭ শিক্ষাবর্ষে ভর্তি বিজ্ঞপ্তি", "Admission notice for the 2027 academic year", "admission", -9, false],
    ["বিজয় দিবস উপলক্ষে ছুটি", "Holiday for Victory Day", "holiday", -14, false],
    ["অভিভাবক সমাবেশ", "Guardian meeting", "general", -20, false],
    ["শীতকালীন ছুটির নোটিশ", "Winter vacation notice", "holiday", -30, false],
    ["নির্ধারিত নোটিশ (ভবিষ্যতে প্রকাশিত হবে)", "Scheduled notice (publishes in the future)", "general", 5, false],
  ];
  for (const [i, n] of notices.entries()) {
    await db.notice.create({
      data: {
        slug: `demo-notice-${i + 1}`, titleBn: n[0], titleEn: n[1], categoryId: cats[`NOTICE:${n[2]}`], status: "PUBLISHED", publishedAt: daysFromNow(n[3]), isPinned: n[4], attachmentId: n[5] ?? null,
        summaryBn: "এটি একটি নমুনা নোটিশ। প্রকৃত নোটিশ অ্যাডমিন প্যানেল থেকে প্রকাশ করুন।", summaryEn: "This is a sample notice. Publish real notices from the admin panel.",
        bodyBn: "<p>সংশ্লিষ্ট সকলের অবগতির জন্য জানানো যাচ্ছে যে, এটি একটি নমুনা নোটিশ।</p><ul><li>বিষয় ১</li><li>বিষয় ২</li></ul>", bodyEn: "<p>All concerned are informed that this is a sample notice.</p><ul><li>Point one</li><li>Point two</li></ul>",
      },
    });
  }
  await db.notice.create({ data: { slug: "demo-draft-notice", titleEn: "Draft notice (not public)", titleBn: "খসড়া নোটিশ", status: "DRAFT" } });

  const newsCovers = [await demoImage("Annual prize giving", 4), await demoImage("Tree plantation", 5), await demoImage("Qirat competition", 0)];
  for (const [i, n] of [["বার্ষিক পুরস্কার বিতরণী অনুষ্ঠিত", "Annual prize-giving ceremony held"], ["বৃক্ষরোপণ কর্মসূচি", "Tree plantation programme"], ["কেরাত প্রতিযোগিতায় সাফল্য", "Success in the qirat competition"]].entries()) {
    await db.newsPost.create({ data: { slug: `demo-news-${i + 1}`, titleBn: n[0], titleEn: n[1], excerptBn: "নমুনা সংবাদের সারসংক্ষেপ।", excerptEn: "Summary of a sample news item.", bodyBn: "<p>এটি নমুনা সংবাদ।</p>", bodyEn: "<p>This is a sample news article.</p>", coverImageId: newsCovers[i].id, status: "PUBLISHED", publishedAt: daysFromNow(-(i * 7 + 2)), categoryId: cats["NEWS:institution"] } });
  }

  const album = await db.galleryAlbum.create({ data: { slug: "demo-campus", titleBn: "মাদ্রাসা ক্যাম্পাস", titleEn: "Madrasa campus", descriptionEn: "Sample images", status: "PUBLISHED", publishedAt: daysFromNow(-10), eventDate: d("2026-03-01"), categoryId: cats["GALLERY:campus"] } });
  for (let i = 0; i < 8; i++) await db.galleryImage.create({ data: { albumId: album.id, mediaId: (await demoImage(`Campus ${i + 1}`, i)).id, captionBn: `ক্যাম্পাসের ছবি ${i + 1} (নমুনা)`, captionEn: `Campus photo ${i + 1} (sample)`, sortOrder: i } });
  const album2 = await db.galleryAlbum.create({ data: { slug: "demo-prize-giving", titleBn: "পুরস্কার বিতরণী ২০২৬", titleEn: "Prize giving 2026", status: "PUBLISHED", publishedAt: daysFromNow(-20), categoryId: cats["GALLERY:events"] } });
  for (let i = 0; i < 5; i++) await db.galleryImage.create({ data: { albumId: album2.id, mediaId: (await demoImage(`Ceremony ${i + 1}`, i + 2)).id, captionEn: `Ceremony ${i + 1} (sample)`, sortOrder: i } });

  await db.event.create({ data: { slug: "demo-annual-sports", titleBn: "বার্ষিক ক্রীড়া প্রতিযোগিতা", titleEn: "Annual sports day", summaryEn: "Sample upcoming event", startsAt: daysFromNow(12), venueBn: "মাদ্রাসা মাঠ", venueEn: "Madrasa field", status: "PUBLISHED", publishedAt: new Date(), coverImageId: (await demoImage("Sports day", 1)).id, categoryId: cats["EVENT:cultural"] } });
  await db.event.create({ data: { slug: "demo-seerat-conference", titleBn: "সীরাতুন্নবী (সা.) আলোচনা সভা", titleEn: "Seerat conference", startsAt: daysFromNow(25), venueBn: "মাদ্রাসা মিলনায়তন", venueEn: "Madrasa auditorium", status: "PUBLISHED", publishedAt: new Date(), categoryId: cats["EVENT:religious"] } });
  await db.event.create({ data: { slug: "demo-prize-giving", titleBn: "বার্ষিক পুরস্কার বিতরণী", titleEn: "Annual prize giving", startsAt: daysFromNow(-20), status: "PUBLISHED", publishedAt: daysFromNow(-21), albumId: album2.id, coverImageId: newsCovers[0].id } });

  await db.sitePage.create({ data: { slug: "rules", titleBn: "নিয়মাবলি", titleEn: "Rules & regulations", bodyBn: "<p>নমুনা নিয়মাবলি।</p>", bodyEn: "<p>Sample rules.</p>", status: "PUBLISHED", publishedAt: new Date(), showInFooter: true } });

  // ── Admission ──
  const adm = await db.admissionSession.create({
    data: {
      titleBn: "ভর্তি বিজ্ঞপ্তি ২০২৭", titleEn: "Admission 2027", summaryBn: "ষষ্ঠ শ্রেণি, দাখিল নবম ও হিফজ বিভাগে ভর্তি চলছে। (নমুনা)", summaryEn: "Admission is open for Class Six, Dakhil Nine and Hifz. (sample)",
      eligibilityBn: "<ul><li>পূর্ববর্তী শ্রেণিতে উত্তীর্ণ</li><li>বয়স অনুযায়ী যোগ্যতা</li></ul>", eligibilityEn: "<ul><li>Passed the previous class</li><li>Age-appropriate</li></ul>",
      requiredDocumentsBn: "<ul><li>জন্ম নিবন্ধনের কপি</li><li>২ কপি ছবি</li><li>পূর্ববর্তী প্রতিষ্ঠানের ছাড়পত্র</li></ul>", requiredDocumentsEn: "<ul><li>Birth registration copy</li><li>Two photographs</li><li>Transfer certificate</li></ul>",
      procedureBn: "<ol><li>অনলাইনে অথবা অফিসে আবেদন</li><li>ভর্তি পরীক্ষা</li><li>ফলাফল ও ভর্তি</li></ol>", procedureEn: "<ol><li>Apply online or at the office</li><li>Admission test</li><li>Result and admission</li></ol>",
      applicationOpensAt: daysFromNow(-5), applicationClosesAt: daysFromNow(30), acceptOnlineApplications: true, status: "PUBLISHED", publishedAt: daysFromNow(-5),
      classes: { create: [{ classId: classes[1].id, seats: 60 }, { classId: class9.id, seats: 20 }, { classId: classes[6].id, seats: 25 }] },
      dates: { create: [{ labelBn: "আবেদনের শেষ তারিখ", labelEn: "Application deadline", date: d(daysFromNow(30).toISOString().slice(0, 10)), sortOrder: 0 }, { labelBn: "ভর্তি পরীক্ষা", labelEn: "Admission test", date: d(daysFromNow(35).toISOString().slice(0, 10)), sortOrder: 1 }] },
    },
  });
  await db.academicDocument.create({ data: { type: "ADMISSION_FORM", titleBn: "ভর্তি ফরম (নমুনা)", titleEn: "Admission form (sample)", fileId: (await demoPdf("Admission form")).id, status: "PUBLISHED", publishedAt: new Date(), admissionSessionId: adm.id } });
  await db.academicDocument.create({ data: { type: "SYLLABUS", titleBn: "দাখিল নবম শ্রেণির সিলেবাস (নমুনা)", titleEn: "Dakhil Class Nine syllabus (sample)", fileId: (await demoPdf("Syllabus")).id, classId: class9.id, academicYearId: y2026.id, status: "PUBLISHED", publishedAt: new Date() } });
  await db.admissionApplication.create({ data: { applicationNo: "ADM-2027-DEMO01", sessionId: adm.id, classId: classes[1].id, applicantNameEn: "Sample Applicant (Demo)", applicantNameBn: "নমুনা আবেদনকারী", dateOfBirth: d("2015-05-05"), gender: "MALE", fatherName: "Father (Demo)", motherName: "Mother (Demo)", guardianName: "Father (Demo)", guardianRelation: "Father", guardianPhone: "01700000999", presentAddress: "Sample address" } });

  // ── Fees ──
  const tuition = await db.feeCategory.create({ data: { code: "TUITION", nameBn: "মাসিক বেতন", nameEn: "Monthly tuition", defaultAmount: 800, frequency: "MONTHLY" } });
  await db.feeCategory.create({ data: { code: "EXAM", nameBn: "পরীক্ষার ফি", nameEn: "Examination fee", defaultAmount: 500, frequency: "PER_EXAM" } });
  for (const st of studentIds.slice(0, 10)) {
    const rec = await db.feeRecord.create({ data: { studentId: st.studentId, enrollmentId: st.enrollmentId, categoryId: tuition.id, academicYearId: y2026.id, periodLabel: "November 2026", amount: 800, dueDate: d("2026-11-10"), status: st.roll % 3 === 0 ? "UNPAID" : "PAID" } });
    if (st.roll % 3 !== 0) await db.feePayment.create({ data: { feeRecordId: rec.id, receiptNo: `RCT-20261105-DEMO${st.roll}`, amount: 800, paidOn: d("2026-11-05"), method: "CASH" } });
  }

  await db.contactMessage.create({ data: { name: "Visitor (Demo)", email: "visitor@example.com", subject: "Admission enquiry", message: "Assalamu alaikum. I would like to know the admission date for Class Six. (sample message)" } });

  // ── Demo administrator (local only) ──
  const superRole = await db.role.findUniqueOrThrow({ where: { key: "SUPER_ADMIN" } });
  const existing = await db.user.findUnique({ where: { email: DEMO_ADMIN.email } });
  if (!existing) {
    await db.user.create({ data: { email: DEMO_ADMIN.email, name: DEMO_ADMIN.name, passwordHash: await hashPasswordCore(DEMO_ADMIN.password), roles: { create: { roleId: superRole.id } } } });
  }
  const editorRole = await db.role.findUniqueOrThrow({ where: { key: "EDITOR" } });
  if (!(await db.user.findUnique({ where: { email: "editor@example.com" } }))) {
    await db.user.create({ data: { email: "editor@example.com", name: "Demo Editor", passwordHash: await hashPasswordCore(DEMO_ADMIN.password), roles: { create: { roleId: editorRole.id } } } });
  }

  console.log("Demo data loaded.");
  console.log(`Demo sign-in (local only): ${DEMO_ADMIN.email} / ${DEMO_ADMIN.password}  (editor@example.com has the Editor role)`);
  console.log(`Sample result: Half-yearly Examination 2026 · 2026 · Dakhil Class Nine · roll 1 · registration 20269001`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
