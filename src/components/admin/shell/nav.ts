import {
  Award,
  BookOpen,
  CalendarDays,
  CalendarRange,
  ClipboardCheck,
  ClipboardList,
  Clock,
  FileText,
  FolderOpen,
  GraduationCap,
  History,
  Home,
  Images,
  Inbox,
  LayoutDashboard,
  Newspaper,
  Scale,
  School,
  Settings,
  ShieldCheck,
  UserSquare2,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { PermissionKey } from "@/lib/permissions";

export type AdminNavItem = { label: string; href: string; icon: LucideIcon; permission?: PermissionKey | PermissionKey[]; keywords?: string };
export type AdminNavGroup = { label: string; items: AdminNavItem[] };

export const ADMIN_NAV: AdminNavGroup[] = [
  { label: "Overview", items: [{ label: "Dashboard", href: "/admin", icon: LayoutDashboard, permission: "dashboard.view" }] },
  {
    label: "Website",
    items: [
      { label: "Homepage", href: "/admin/homepage", icon: Home, permission: "homepage.manage", keywords: "hero slides announcements achievements sections" },
      { label: "Notices", href: "/admin/notices", icon: FileText, permission: "notices.manage", keywords: "circular pdf notice board" },
      { label: "News", href: "/admin/news", icon: Newspaper, permission: "news.manage" },
      { label: "Events", href: "/admin/events", icon: CalendarDays, permission: "news.manage" },
      { label: "Gallery", href: "/admin/gallery", icon: Images, permission: "gallery.manage", keywords: "photos albums" },
      { label: "Pages & About", href: "/admin/pages", icon: BookOpen, permission: "pages.manage", keywords: "about history mission committee facilities custom pages seo" },
      { label: "Media library", href: "/admin/media", icon: FolderOpen, permission: "media.manage", keywords: "files uploads images" },
      { label: "Messages", href: "/admin/messages", icon: Inbox, permission: "messages.manage", keywords: "contact" },
    ],
  },
  {
    label: "Admission",
    items: [
      { label: "Admission sessions", href: "/admin/admissions", icon: GraduationCap, permission: "admissions.manage" },
      { label: "Applications", href: "/admin/admissions/applications", icon: ClipboardList, permission: "admissions.review" },
    ],
  },
  {
    label: "Academic",
    items: [
      { label: "Academic setup", href: "/admin/academics", icon: School, permission: "academics.manage", keywords: "years classes sections subjects departments programs" },
      { label: "Class routines", href: "/admin/academics/routines", icon: Clock, permission: "academics.manage", keywords: "timetable" },
      { label: "Calendar & holidays", href: "/admin/academics/calendar", icon: CalendarRange, permission: "academics.manage" },
      { label: "Academic documents", href: "/admin/academics/documents", icon: FolderOpen, permission: "academics.manage", keywords: "syllabus forms prospectus" },
      { label: "Attendance", href: "/admin/attendance", icon: ClipboardCheck, permission: "attendance.manage" },
    ],
  },
  {
    label: "People",
    items: [
      { label: "Students", href: "/admin/students", icon: Users, permission: ["students.view", "students.manage"], keywords: "enrollment guardian import" },
      { label: "Teachers & staff", href: "/admin/staff", icon: UserSquare2, permission: "staff.manage", keywords: "employees" },
    ],
  },
  {
    label: "Results",
    items: [
      { label: "Examinations", href: "/admin/results", icon: Award, permission: "results.manage", keywords: "marks gpa import publish" },
      { label: "Grading schemes", href: "/admin/results/grading", icon: Scale, permission: "grading.manage", keywords: "gpa grade" },
    ],
  },
  { label: "Finance", items: [{ label: "Fees", href: "/admin/fees", icon: Wallet, permission: "fees.manage", keywords: "payments dues receipts" }] },
  {
    label: "System",
    items: [
      { label: "Institution settings", href: "/admin/settings", icon: Settings, permission: "settings.manage", keywords: "name logo eiin address contact seo social" },
      { label: "Staff accounts", href: "/admin/users", icon: ShieldCheck, permission: ["users.manage", "roles.manage"], keywords: "users roles permissions" },
      { label: "Audit log", href: "/admin/audit", icon: History, permission: "audit.view", keywords: "activity" },
    ],
  },
];

export function allowed(item: AdminNavItem, permissions: string[]) {
  if (!item.permission) return true;
  const req = Array.isArray(item.permission) ? item.permission : [item.permission];
  return req.some((p) => permissions.includes(p));
}

export function visibleNav(permissions: string[]): AdminNavGroup[] {
  return ADMIN_NAV.map((g) => ({ ...g, items: g.items.filter((i) => allowed(i, permissions)) })).filter((g) => g.items.length);
}

export function isActivePath(pathname: string, href: string) {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Most specific matching nav item for the current path. */
export function activeItem(pathname: string, permissions: string[]) {
  const items = visibleNav(permissions).flatMap((g) => g.items);
  return items.filter((i) => isActivePath(pathname, i.href)).sort((a, b) => b.href.length - a.href.length)[0];
}
