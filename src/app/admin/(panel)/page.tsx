import Link from "next/link";
import { Award, BookOpen, CheckCircle2, Circle, ClipboardList, FileText, GraduationCap, ImagePlus, School, UserPlus, Users, UserSquare2 } from "lucide-react";
import { StatusBadge } from "@/components/admin/data-table";
import { AdminPage, Panel, StatCard } from "@/components/admin/page";
import { formatDateTime } from "@/lib/i18n/format";
import { can, requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { getPendingTasks } from "@/server/services/pending";

export const metadata = { title: "Dashboard" };

export default async function Dashboard() {
  const user = await requirePagePermission("dashboard.view");
  const now = new Date();
  const [students, teachers, staff, classes, notices, publishedExams, pending, settings, activity, applications, years] = await Promise.all([
    db.student.count({ where: { deletedAt: null, status: "ACTIVE" } }),
    db.employee.count({ where: { deletedAt: null, status: "ACTIVE", type: "TEACHER" } }),
    db.employee.count({ where: { deletedAt: null, status: "ACTIVE", type: "STAFF" } }),
    db.class.count({ where: { isActive: true } }),
    db.notice.count({ where: { deletedAt: null, status: "PUBLISHED", publishedAt: { lte: now } } }),
    db.examinationClass.count({ where: { publicationStatus: "PUBLISHED" } }),
    getPendingTasks(user),
    db.institutionSettings.findUnique({ where: { id: "default" } }),
    can(user, "audit.view") ? db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 8 }) : Promise.resolve([]),
    can(user, "admissions.review") ? db.admissionApplication.findMany({ orderBy: { submittedAt: "desc" }, take: 5, include: { class: true } }) : Promise.resolve([]),
    db.academicYear.count(),
  ]);

  const checklist = [
    { done: Boolean(settings && !settings.nameEn.includes("(Setup Required)")), label: "Official institution name", href: "/admin/settings", permission: "settings.manage" as const },
    { done: Boolean(settings?.logoId), label: "Logo uploaded", href: "/admin/settings", permission: "settings.manage" as const },
    { done: Boolean(settings?.phone && (settings.addressBn || settings.addressEn)), label: "Address and phone", href: "/admin/settings", permission: "settings.manage" as const },
    { done: years > 0, label: "Academic year created", href: "/admin/academics?tab=years", permission: "academics.manage" as const },
    { done: classes > 0, label: "Classes created", href: "/admin/academics?tab=classes", permission: "academics.manage" as const },
    { done: teachers > 0, label: "Teacher profiles added", href: "/admin/staff/new", permission: "staff.manage" as const },
    { done: notices > 0, label: "First notice published", href: "/admin/notices/new", permission: "notices.manage" as const },
  ].filter((c) => can(user, c.permission));
  const incomplete = checklist.filter((c) => !c.done);

  const quick = [
    { label: "New notice", href: "/admin/notices/new", icon: FileText, permission: "notices.manage" as const },
    { label: "Enter results", href: "/admin/results", icon: Award, permission: "results.manage" as const },
    { label: "Register student", href: "/admin/students/new", icon: UserPlus, permission: "students.manage" as const },
    { label: "Upload photos", href: "/admin/gallery", icon: ImagePlus, permission: "gallery.manage" as const },
    { label: "Review applications", href: "/admin/admissions/applications", icon: ClipboardList, permission: "admissions.review" as const },
    { label: "Edit homepage", href: "/admin/homepage", icon: BookOpen, permission: "homepage.manage" as const },
  ].filter((q) => can(user, q.permission));

  return (
    <AdminPage title={`Assalamu alaikum, ${user.name.split(" ")[0]}`} description={`${user.roleNames.join(", ")} · ${formatDateTime(now, "en", { weekday: "long", month: "long" })}`}>
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-3 xs:grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
          <StatCard label="Active students" value={students.toLocaleString("en-IN")} icon={Users} href={can(user, ["students.view", "students.manage"]) ? "/admin/students" : undefined} />
          <StatCard label="Teachers" value={teachers} icon={UserSquare2} href={can(user, "staff.manage") ? "/admin/staff?type=TEACHER" : undefined} />
          <StatCard label="Staff" value={staff} icon={UserSquare2} href={can(user, "staff.manage") ? "/admin/staff?type=STAFF" : undefined} />
          <StatCard label="Active classes" value={classes} icon={School} href={can(user, "academics.manage") ? "/admin/academics?tab=classes" : undefined} />
          <StatCard label="Published notices" value={notices} icon={FileText} href={can(user, "notices.manage") ? "/admin/notices?status=PUBLISHED" : undefined} />
          <StatCard label="Published results" value={publishedExams} hint="exam-classes" icon={GraduationCap} href={can(user, "results.manage") ? "/admin/results" : undefined} />
        </div>

        {quick.length ? (
          <nav aria-label="Quick actions" className="relative flex gap-2 overflow-x-auto pb-1">
            {quick.map((q) => (
              <Link key={q.href} href={q.href} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-sm border border-sand-200 bg-white px-4 text-sm font-medium text-brand-900 shadow-card hover:border-brand-300">
                <q.icon className="size-4 text-gold-600" aria-hidden />
                {q.label}
              </Link>
            ))}
          </nav>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="min-w-0 space-y-6 lg:col-span-7">
            <Panel title="Pending tasks">
              {pending.length ? (
                <ul className="divide-y divide-sand-100">
                  {pending.map((p) => (
                    <li key={p.label}>
                      <Link href={p.href} className="flex min-h-11 items-center justify-between gap-3 py-2 hover:text-brand-800">
                        <span className="min-w-0 [overflow-wrap:anywhere]">{p.label}</span>
                        <span className="rounded-full bg-gold-100 px-2.5 py-0.5 text-sm font-semibold text-gold-800">{p.count}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="flex items-center gap-2 text-sm text-success-700"><CheckCircle2 className="size-4" aria-hidden /> Nothing needs attention.</p>
              )}
            </Panel>
            {activity.length ? (
              <Panel title="Recent activity" actions={<Link href="/admin/audit" className="text-sm font-medium text-brand-700 hover:underline">Full log</Link>}>
                <ol className="space-y-3">
                  {activity.map((a) => (
                    <li key={a.id} className="flex gap-3 text-sm">
                      <span className="mt-1.5 size-2 shrink-0 rounded-full bg-gold-500" aria-hidden />
                      <span className="min-w-0">
                        <span className="text-sand-900 [overflow-wrap:anywhere]">{a.summary}</span>
                        <span className="block text-xs text-sand-500">{a.actorName ?? "System"} · {formatDateTime(a.createdAt, "en", { month: "short", hour: "numeric", minute: "2-digit" })}</span>
                      </span>
                    </li>
                  ))}
                </ol>
              </Panel>
            ) : null}
          </div>
          <div className="min-w-0 space-y-6 lg:col-span-5">
            {incomplete.length ? (
              <Panel title="Setup checklist" description={`${checklist.length - incomplete.length} of ${checklist.length} done`}>
                <ul className="space-y-1">
                  {checklist.map((c) => (
                    <li key={c.label}>
                      <Link href={c.href} className="flex min-h-10 items-center gap-2.5 text-sm hover:text-brand-800">
                        {c.done ? <CheckCircle2 className="size-4 text-success-700" aria-label="Done" /> : <Circle className="size-4 text-sand-400" aria-label="To do" />}
                        <span className={c.done ? "text-sand-500 line-through" : "text-sand-900"}>{c.label}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Panel>
            ) : null}
            {can(user, "admissions.review") ? (
              <Panel title="Recent admission applications" actions={<Link href="/admin/admissions/applications" className="text-sm font-medium text-brand-700 hover:underline">All</Link>}>
                {applications.length ? (
                  <ul className="divide-y divide-sand-100">
                    {applications.map((a) => (
                      <li key={a.id}>
                        <Link href={`/admin/admissions/applications/${a.id}`} className="flex items-center justify-between gap-3 py-2.5 text-sm hover:text-brand-800">
                          <span className="min-w-0">
                            <span className="block truncate font-medium">{a.applicantNameEn || a.applicantNameBn}</span>
                            <span className="text-xs text-sand-500">{a.class.nameEn || a.class.nameBn} · {a.applicationNo}</span>
                          </span>
                          <StatusBadge status={a.status} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-sand-600">No applications yet.</p>
                )}
              </Panel>
            ) : null}
          </div>
        </div>
      </div>
    </AdminPage>
  );
}
