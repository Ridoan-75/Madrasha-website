/**
 * Baseline seed — safe to run repeatedly in every environment.
 *
 * Creates only structural data the application needs to function:
 *   • the permission catalogue and the five system roles
 *   • singleton settings rows with clearly marked setup placeholders
 *   • homepage section rows, default content categories
 *   • a Bangladesh 5-point GPA grading template marked UNVERIFIED
 *
 * It never creates user accounts (see `npm run admin:create`) and never
 * creates fake institutional content.
 *
 *   npm run db:seed               # idempotent
 *   npm run db:seed -- --reset-roles   # restore default permissions of system roles
 */
import { ALL_PERMISSIONS, PERMISSIONS, SYSTEM_ROLES, type SystemRoleKey } from "../src/lib/permissions";
import { createScriptClient } from "../scripts/script-db";
import type { CategoryScope, HomeSectionKey } from "../src/generated/prisma/client";

const db = createScriptClient();
const resetRoles = process.argv.includes("--reset-roles");

const HOME_SECTIONS: HomeSectionKey[] = [
  "ANNOUNCEMENTS",
  "NOTICES",
  "PRINCIPAL_MESSAGE",
  "INTRODUCTION",
  "AT_A_GLANCE",
  "ADMISSION",
  "ACADEMICS",
  "TEACHERS",
  "ACHIEVEMENTS",
  "NEWS_EVENTS",
  "GALLERY",
  "CONTACT",
];

const CATEGORIES: Array<{ scope: CategoryScope; slug: string; nameBn: string; nameEn: string }> = [
  { scope: "NOTICE", slug: "general", nameBn: "সাধারণ", nameEn: "General" },
  { scope: "NOTICE", slug: "academic", nameBn: "একাডেমিক", nameEn: "Academic" },
  { scope: "NOTICE", slug: "examination", nameBn: "পরীক্ষা", nameEn: "Examination" },
  { scope: "NOTICE", slug: "admission", nameBn: "ভর্তি", nameEn: "Admission" },
  { scope: "NOTICE", slug: "holiday", nameBn: "ছুটি", nameEn: "Holiday" },
  { scope: "NOTICE", slug: "result", nameBn: "ফলাফল", nameEn: "Result" },
  { scope: "NEWS", slug: "institution", nameBn: "প্রতিষ্ঠান", nameEn: "Institution" },
  { scope: "NEWS", slug: "achievement", nameBn: "অর্জন", nameEn: "Achievement" },
  { scope: "EVENT", slug: "religious", nameBn: "ধর্মীয়", nameEn: "Religious" },
  { scope: "EVENT", slug: "cultural", nameBn: "সাংস্কৃতিক", nameEn: "Cultural" },
  { scope: "EVENT", slug: "academic", nameBn: "একাডেমিক", nameEn: "Academic" },
  { scope: "GALLERY", slug: "campus", nameBn: "ক্যাম্পাস", nameEn: "Campus" },
  { scope: "GALLERY", slug: "events", nameBn: "অনুষ্ঠান", nameEn: "Events" },
];

async function seedPermissionsAndRoles() {
  for (const key of ALL_PERMISSIONS) {
    const def = PERMISSIONS[key];
    await db.permission.upsert({
      where: { key },
      update: { group: def.group, description: def.description },
      create: { key, group: def.group, description: def.description },
    });
  }
  // Remove permissions that no longer exist in the catalogue.
  await db.permission.deleteMany({ where: { key: { notIn: ALL_PERMISSIONS } } });

  const permissionRows = await db.permission.findMany();
  const idByKey = new Map(permissionRows.map((p) => [p.key, p.id]));

  for (const [key, def] of Object.entries(SYSTEM_ROLES) as Array<[SystemRoleKey, (typeof SYSTEM_ROLES)[SystemRoleKey]]>) {
    const existing = await db.role.findUnique({ where: { key } });
    const role = await db.role.upsert({
      where: { key },
      update: { name: def.name, description: def.description, isSystem: true },
      create: { key, name: def.name, description: def.description, isSystem: true },
    });
    const shouldAssign = !existing || resetRoles || key === "SUPER_ADMIN";
    if (shouldAssign) {
      await db.rolePermission.deleteMany({ where: { roleId: role.id } });
      await db.rolePermission.createMany({
        data: def.permissions.map((p) => ({ roleId: role.id, permissionId: idByKey.get(p)! })),
        skipDuplicates: true,
      });
    }
  }
}

async function seedSingletons() {
  await db.institutionSettings.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      // Clearly identified setup placeholders — replace in Admin → Settings.
      nameBn: "মাদ্রাসার নাম (সেটআপ প্রয়োজন)",
      nameEn: "Madrasa Name (Setup Required)",
      defaultLocale: "bn",
    },
  });
  await db.homeContent.upsert({ where: { id: "default" }, update: {}, create: { id: "default" } });
  await db.aboutContent.upsert({ where: { id: "default" }, update: {}, create: { id: "default" } });

  for (const [index, key] of HOME_SECTIONS.entries()) {
    await db.homeSection.upsert({ where: { key }, update: {}, create: { key, sortOrder: index, isVisible: true } });
  }

  for (const [index, c] of CATEGORIES.entries()) {
    await db.category.upsert({
      where: { scope_slug: { scope: c.scope, slug: c.slug } },
      update: {},
      create: { ...c, sortOrder: index },
    });
  }
}

async function seedGradingTemplate() {
  const name = "Bangladesh 5-point GPA scale (template)";
  const exists = await db.gradingScheme.findFirst({ where: { name } });
  if (exists) return;
  await db.gradingScheme.create({
    data: {
      name,
      description:
        "Standard 5.00 GPA scale used by Bangladesh secondary boards (A+ 80–100 … F 0–32), with optional-subject points above 2.00 added to the total. Verify that it matches the rules of your examination before publishing results with it.",
      calculatesGpa: true,
      maxGpa: 5,
      optionalSubjectThreshold: 2,
      failIfAnySubjectFails: true,
      overallGradeBasis: "GPA",
      isVerified: false,
      bands: {
        create: [
          { label: "A+", labelBn: "এ+", minPercent: 80, point: 5, sortOrder: 0 },
          { label: "A", labelBn: "এ", minPercent: 70, point: 4, sortOrder: 1 },
          { label: "A-", labelBn: "এ-", minPercent: 60, point: 3.5, sortOrder: 2 },
          { label: "B", labelBn: "বি", minPercent: 50, point: 3, sortOrder: 3 },
          { label: "C", labelBn: "সি", minPercent: 40, point: 2, sortOrder: 4 },
          { label: "D", labelBn: "ডি", minPercent: 33, point: 1, sortOrder: 5 },
          { label: "F", labelBn: "এফ", minPercent: 0, point: 0, isFail: true, sortOrder: 6 },
        ],
      },
    },
  });
}

async function main() {
  await seedPermissionsAndRoles();
  await seedSingletons();
  await seedGradingTemplate();
  console.log("Seed complete: permissions, roles, settings placeholders, homepage sections, categories, grading template.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
