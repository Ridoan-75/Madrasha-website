import { notFound } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { ActionButton } from "@/components/admin/confirm-action";
import { AdminPage } from "@/components/admin/page";
import { GradingEditor } from "@/components/admin/results/grading-editor";
import { Alert } from "@/components/ui/alert";
import { formatDateTime } from "@/lib/i18n/format";
import { verifyGradingScheme } from "@/server/actions/admin/results-actions";
import { requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";

export const metadata = { title: "Grading scheme" };

export default async function GradingSchemePage(props: PageProps<"/admin/results/grading/[id]">) {
  await requirePagePermission("grading.manage");
  const { id } = await props.params;
  if (id === "new") {
    return (
      <AdminPage title="New grading scheme" crumbs={[{ label: "Results", href: "/admin/results" }, { label: "Grading", href: "/admin/results/grading" }, { label: "New" }]} width="narrow">
        <GradingEditor locked={false} initial={{ name: "", description: "", calculatesGpa: true, maxGpa: "5", optionalSubjectThreshold: "2", failIfAnySubjectFails: true, overallGradeBasis: "GPA", bands: [{ label: "Pass", labelBn: "", minPercent: "33", point: "1", isFail: false }, { label: "F", labelBn: "এফ", minPercent: "0", point: "0", isFail: true }] }} />
      </AdminPage>
    );
  }
  const s = await db.gradingScheme.findUnique({ where: { id }, include: { bands: { orderBy: { sortOrder: "asc" } } } });
  if (!s) notFound();
  const locked = (await db.examinationClass.count({ where: { gradingSchemeId: id, publicationStatus: "PUBLISHED" } })) > 0;
  const verifier = s.verifiedById ? await db.user.findUnique({ where: { id: s.verifiedById }, select: { name: true } }) : null;
  return (
    <AdminPage
      title={s.name}
      crumbs={[{ label: "Results", href: "/admin/results" }, { label: "Grading", href: "/admin/results/grading" }, { label: "Scheme" }]}
      width="narrow"
      actions={!locked ? <ActionButton variant={s.isVerified ? "outline" : "primary"} size="md" action={verifyGradingScheme.bind(null, { id: s.id, verified: !s.isVerified })} successMessage={s.isVerified ? "Verification withdrawn" : "Scheme verified"}><ShieldCheck aria-hidden /> {s.isVerified ? "Withdraw verification" : "Mark as verified"}</ActionButton> : null}
    >
      {s.isVerified ? (
        <Alert tone="success" className="mb-4" title="Verified">Verified by {verifier?.name ?? "an administrator"} on {s.verifiedAt ? formatDateTime(s.verifiedAt, "en", { month: "short" }) : "—"}.</Alert>
      ) : (
        <Alert tone="warning" className="mb-4" title="Not verified">Check these bands and rules against the official rules for the examination (board circular or the madrasa’s own regulations). Only then mark the scheme as verified.</Alert>
      )}
      <GradingEditor
        locked={locked}
        initial={{ id: s.id, name: s.name, description: s.description, calculatesGpa: s.calculatesGpa, maxGpa: s.maxGpa?.toString() ?? "", optionalSubjectThreshold: s.optionalSubjectThreshold?.toString() ?? "", failIfAnySubjectFails: s.failIfAnySubjectFails, overallGradeBasis: s.overallGradeBasis, bands: s.bands.map((b) => ({ label: b.label, labelBn: b.labelBn, minPercent: b.minPercent.toString(), point: b.point?.toString() ?? "", isFail: b.isFail })) }}
      />
    </AdminPage>
  );
}
