/**
 * Permission catalogue — the single source of truth for authorization.
 * The seed script syncs these keys into the Permission table. The server
 * enforces them in every admin page, Server Action and Route Handler; the UI
 * only uses them to hide navigation the user cannot open.
 */
export const PERMISSIONS = {
  "dashboard.view": { group: "General", description: "View the dashboard overview" },
  "settings.manage": { group: "General", description: "Institution settings, branding and SEO" },
  "homepage.manage": { group: "Website", description: "Homepage sections, hero, announcements and achievements" },
  "pages.manage": { group: "Website", description: "About content, committee, facilities and custom pages" },
  "notices.manage": { group: "Website", description: "Create, edit, publish and delete notices" },
  "news.manage": { group: "Website", description: "News and events" },
  "gallery.manage": { group: "Website", description: "Photo albums and images" },
  "media.manage": { group: "Website", description: "Upload and manage media files" },
  "messages.manage": { group: "Website", description: "Read and handle contact messages" },
  "admissions.manage": { group: "Admission", description: "Admission sessions, information and forms" },
  "admissions.review": { group: "Admission", description: "Review admission applications and documents" },
  "academics.manage": { group: "Academic", description: "Years, classes, sections, subjects, routines, calendar and documents" },
  "students.view": { group: "Students", description: "View student records" },
  "students.manage": { group: "Students", description: "Create, edit and import student records" },
  "students.export": { group: "Students", description: "Export student data" },
  "staff.manage": { group: "Staff", description: "Teacher and staff employee records" },
  "attendance.manage": { group: "Academic", description: "Take and review attendance" },
  "fees.manage": { group: "Finance", description: "Fee categories, dues and payment records" },
  "results.manage": { group: "Results", description: "Examinations, subjects, marks entry and imports" },
  "results.publish": { group: "Results", description: "Publish, withhold and unpublish results" },
  "results.export": { group: "Results", description: "Export result data" },
  "grading.manage": { group: "Results", description: "Create and verify grading schemes" },
  "users.manage": { group: "Security", description: "Create, edit and deactivate staff accounts" },
  "roles.manage": { group: "Security", description: "Edit role permissions" },
  "audit.view": { group: "Security", description: "View audit logs" },
} as const;

export type PermissionKey = keyof typeof PERMISSIONS;
export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as PermissionKey[];

export const SYSTEM_ROLES = {
  SUPER_ADMIN: {
    name: "Super Admin",
    description: "Full administrative authority, including staff accounts and security.",
    permissions: ALL_PERMISSIONS,
  },
  ADMIN: {
    name: "Admin",
    description: "Manages all institutional modules except staff accounts and roles.",
    permissions: ALL_PERMISSIONS.filter((p) => p !== "users.manage" && p !== "roles.manage"),
  },
  EDITOR: {
    name: "Editor",
    description: "Manages website content. No access to security, results or student records.",
    permissions: [
      "dashboard.view",
      "homepage.manage",
      "pages.manage",
      "notices.manage",
      "news.manage",
      "gallery.manage",
      "media.manage",
      "messages.manage",
      "admissions.manage",
    ] satisfies PermissionKey[],
  },
  ACADEMIC_MANAGER: {
    name: "Academic Manager",
    description: "Manages classes, subjects, routines, students and attendance.",
    permissions: [
      "dashboard.view",
      "academics.manage",
      "students.view",
      "students.manage",
      "attendance.manage",
      "staff.manage",
      "media.manage",
      "admissions.review",
    ] satisfies PermissionKey[],
  },
  RESULT_MANAGER: {
    name: "Result Manager",
    description: "Manages examinations and results. Cannot manage staff accounts.",
    permissions: [
      "dashboard.view",
      "results.manage",
      "results.publish",
      "results.export",
      "grading.manage",
      "students.view",
    ] satisfies PermissionKey[],
  },
} as const;

export type SystemRoleKey = keyof typeof SYSTEM_ROLES;
export const SUPER_ADMIN_ROLE: SystemRoleKey = "SUPER_ADMIN";

export function isPermissionKey(value: string): value is PermissionKey {
  return value in PERMISSIONS;
}
