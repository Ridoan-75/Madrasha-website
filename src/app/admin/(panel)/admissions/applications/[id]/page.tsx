import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FileText, UserPlus } from "lucide-react";
import { CrudDialog } from "@/components/admin/crud-dialog";
import { StatusBadge } from "@/components/admin/data-table";
import { AdminPage, Panel } from "@/components/admin/page";
import { Button } from "@/components/ui/button";
import { formatDateOnly, formatDateTime } from "@/lib/i18n/format";
import { enrollApplicant, reviewApplicationDocument, updateApplicationStatus } from "@/server/actions/admin/admission-actions";
import { can, requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { media } from "@/server/queries/admin";
import { sectionOptions, yearOptions } from "@/server/queries/admin-options";

export const metadata = { title: "Application" };

const STATUS_OPTIONS = ["SUBMITTED", "UNDER_REVIEW", "DOCUMENTS_REQUIRED", "ACCEPTED", "WAITLISTED", "REJECTED", "WITHDRAWN"].map((s) => ({ value: s, label: s.replace("_", " ").toLowerCase() }));

export default async function ApplicationDetail(props: PageProps<"/admin/admissions/applications/[id]">) {
  const user = await requirePagePermission("admissions.review");
  const { id } = await props.params;
  const a = await db.admissionApplication.findUnique({ where: { id }, include: { class: true, session: { include: { academicYear: true } }, photo: true, documents: { include: { media: true } }, student: true } });
  if (!a) notFound();
  const photo = media(a.photo);
  const rows: [string, string][] = [
    ["Name (Bangla)", a.applicantNameBn], ["Name (English)", a.applicantNameEn], ["Date of birth", formatDateOnly(a.dateOfBirth, "en")], ["Gender", a.gender.toLowerCase()],
    ["Birth registration", a.birthRegNo], ["Father", a.fatherName], ["Mother", a.motherName], ["Guardian", `${a.guardianName} (${a.guardianRelation})`],
    ["Guardian phone", a.guardianPhone], ["Guardian email", a.guardianEmail], ["Address", a.presentAddress], ["Previous institution", a.previousInstitution],
    ["Previous class", a.previousClass], ["Previous result", a.previousResult], ["Additional information", a.additionalInfo],
  ];
  const canEnroll = can(user, "students.manage") && a.status === "ACCEPTED" && !a.studentId;
  const [years, sections] = canEnroll ? await Promise.all([yearOptions(), sectionOptions()]) : [[], []];
  return (
    <AdminPage
      title={a.applicantNameEn || a.applicantNameBn}
      description={<span className="flex flex-wrap items-center gap-2"><code>{a.applicationNo}</code> · {a.class.nameEn || a.class.nameBn} · submitted {formatDateTime(a.submittedAt, "en", { month: "short", hour: "numeric", minute: "2-digit" })} <StatusBadge status={a.status} /></span>}
      crumbs={[{ label: "Admissions", href: "/admin/admissions" }, { label: "Applications", href: "/admin/admissions/applications" }, { label: a.applicationNo }]}
      actions={
        <>
          <CrudDialog title="Update status" size="md" fields={[{ type: "select", name: "status", label: "Status", options: STATUS_OPTIONS }, { type: "textarea", name: "reviewNote", label: "Internal note", rows: 3, span: 2 }]} action={updateApplicationStatus} defaults={{ id: a.id, status: a.status === "ENROLLED" ? "ACCEPTED" : a.status, reviewNote: a.reviewNote }} trigger={<Button variant="outline">Update status</Button>} />
          {canEnroll ? (
            <CrudDialog
              title="Enroll as student"
              description="Creates a student record with this applicant’s details and a guardian."
              fields={[{ type: "select", name: "academicYearId", label: "Academic year", options: years, required: true }, { type: "select", name: "sectionId", label: "Class & section", options: sections.filter((s) => s.classId === a.classId).length ? sections.filter((s) => s.classId === a.classId) : sections, required: true }, { type: "number", name: "roll", label: "Roll", required: true, step: "1" }, { type: "text", name: "registrationNo", label: "Registration no." }]}
              action={enrollApplicant}
              defaults={{ id: a.id, academicYearId: a.session.academicYearId ?? years[0]?.value ?? "", sectionId: sections.find((s) => s.classId === a.classId)?.value ?? "", roll: "", registrationNo: "" }}
              submitLabel="Enroll"
              trigger={<Button><UserPlus aria-hidden /> Enroll</Button>}
            />
          ) : null}
          {a.student ? <Button asChild variant="outline"><Link href={`/admin/students/${a.student.id}`}>Student record</Link></Button> : null}
        </>
      }
    >
      <div className="grid gap-6 lg:grid-cols-12">
        <Panel title="Applicant" className="lg:col-span-8">
          <div className="flex flex-col gap-5 sm:flex-row">
            {photo ? <Image src={photo.url} alt="" width={120} height={150} unoptimized className="h-36 w-28 shrink-0 rounded-xs object-cover ring-1 ring-sand-200" /> : null}
            <dl className="grid flex-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              {rows.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt className="text-sand-500">{k}</dt><dd className="font-medium text-sand-900">{v}</dd></div>)}
            </dl>
          </div>
          {a.reviewNote ? <p className="mt-4 rounded-sm bg-sand-50 p-3 text-sm"><span className="text-sand-500">Review note:</span> {a.reviewNote}</p> : null}
        </Panel>
        <Panel title="Documents" className="lg:col-span-4">
          {a.documents.length ? (
            <ul className="space-y-3">
              {a.documents.map((d) => (
                <li key={d.id} className="rounded-sm border border-sand-200 p-3 text-sm">
                  <a href={media(d.media)?.url} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 font-medium text-brand-800 hover:underline"><FileText className="size-4" aria-hidden />{d.label}</a>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <StatusBadge status={d.reviewStatus === "VERIFIED" ? "ACCEPTED" : d.reviewStatus === "REJECTED" ? "REJECTED" : "SUBMITTED"} label={d.reviewStatus.toLowerCase()} />
                    <CrudDialog title="Review document" size="md" fields={[{ type: "select", name: "reviewStatus", label: "Status", options: [{ value: "PENDING", label: "Pending" }, { value: "VERIFIED", label: "Verified" }, { value: "REJECTED", label: "Rejected" }] }, { type: "text", name: "reviewNote", label: "Note" }]} action={reviewApplicationDocument} defaults={{ id: d.id, reviewStatus: d.reviewStatus, reviewNote: d.reviewNote }} trigger={<Button size="sm" variant="ghost">Review</Button>} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-sand-600">No documents uploaded.</p>
          )}
        </Panel>
      </div>
    </AdminPage>
  );
}
