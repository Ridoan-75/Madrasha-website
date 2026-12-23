import Link from "next/link";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { CrudDialog, type FieldDef } from "@/components/admin/crud-dialog";
import { DataTable, PublishBadge, RowLink, StatusBadge } from "@/components/admin/data-table";
import { DeclarativeForm } from "@/components/admin/declarative-form";
import { AdminPage, Panel } from "@/components/admin/page";
import { TabsNav } from "@/components/admin/tabs-nav";
import { Button } from "@/components/ui/button";
import { deleteSitePage } from "@/server/actions/admin/content-actions";
import { deleteCommitteeMember, deleteFacility, saveAbout, saveCommitteeMember, saveFacility, savePageSeo } from "@/server/actions/admin/site-actions";
import { requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { bilingual, media } from "@/server/queries/admin";

export const metadata = { title: "Pages & About" };

const TABS = [
  { value: "about", label: "About content" },
  { value: "committee", label: "Governing committee" },
  { value: "facilities", label: "Facilities" },
  { value: "custom", label: "Custom pages" },
  { value: "seo", label: "Page SEO" },
];

export default async function PagesAdmin(props: PageProps<"/admin/pages">) {
  await requirePagePermission("pages.manage");
  const sp = await props.searchParams;
  const tab = TABS.some((t) => t.value === sp.tab) ? String(sp.tab) : "about";
  return (
    <AdminPage title="Pages & About" crumbs={[{ label: "Pages" }]}>
      <TabsNav tabs={TABS} current={tab} basePath="/admin/pages" />
      {tab === "about" ? <AboutTab /> : null}
      {tab === "committee" ? <CommitteeTab /> : null}
      {tab === "facilities" ? <FacilitiesTab /> : null}
      {tab === "custom" ? <CustomTab /> : null}
      {tab === "seo" ? <SeoTab /> : null}
    </AdminPage>
  );
}

async function AboutTab() {
  const a = await db.aboutContent.findUnique({ where: { id: "default" }, include: { founderPhoto: true } });
  const defaults = {
    founderPhotoId: a?.founderPhotoId ?? null,
    historyBn: a?.historyBn ?? "",
    historyEn: a?.historyEn ?? "",
    missionBn: a?.missionBn ?? "",
    missionEn: a?.missionEn ?? "",
    visionBn: a?.visionBn ?? "",
    visionEn: a?.visionEn ?? "",
    objectivesBn: a?.objectivesBn ?? "",
    objectivesEn: a?.objectivesEn ?? "",
    valuesBn: a?.valuesBn ?? "",
    valuesEn: a?.valuesEn ?? "",
    founderNameBn: a?.founderNameBn ?? "",
    founderNameEn: a?.founderNameEn ?? "",
    founderTitleBn: a?.founderTitleBn ?? "",
    founderTitleEn: a?.founderTitleEn ?? "",
    founderBioBn: a?.founderBioBn ?? "",
    founderBioEn: a?.founderBioEn ?? "",
    recognitionBn: a?.recognitionBn ?? "",
    recognitionEn: a?.recognitionEn ?? "",
    infrastructureBn: a?.infrastructureBn ?? "",
    infrastructureEn: a?.infrastructureEn ?? "",
  };
  return (
    <DeclarativeForm
      action={saveAbout}
      successMessage="About page saved"
      defaults={defaults}
      sections={[
        { title: "History & establishment", fields: [{ type: "richtext", name: "history", label: "History" }] },
        { title: "Mission & vision", fields: [{ type: "richtext", name: "mission", label: "Mission" }, { type: "richtext", name: "vision", label: "Vision" }] },
        { title: "Objectives & values", fields: [{ type: "richtext", name: "objectives", label: "Objectives" }, { type: "richtext", name: "values", label: "Institutional values" }] },
        {
          title: "Founder",
          fields: [
            { type: "bilingual", name: "founderName", label: "Name" },
            { type: "bilingual", name: "founderTitle", label: "Title / description" },
            { type: "media", name: "founderPhotoId", label: "Photo", purpose: "staff-photo", initial: media(a?.founderPhoto), aspect: "portrait" },
            { type: "richtext", name: "founderBio", label: "Biography" },
          ],
        },
        { title: "Recognition & affiliation", description: "Only official, verifiable recognition.", fields: [{ type: "richtext", name: "recognition", label: "Recognition" }] },
        { title: "Infrastructure", fields: [{ type: "richtext", name: "infrastructure", label: "Infrastructure overview" }] },
      ]}
    />
  );
}

async function CommitteeTab() {
  const rows = await db.committeeMember.findMany({ orderBy: { sortOrder: "asc" }, include: { photo: true } });
  const fields = (initial: ReturnType<typeof media>): FieldDef[] => [
    { type: "bilingual", name: "name", label: "Name", required: true },
    { type: "bilingual", name: "role", label: "Committee role", hint: "e.g. President, Member Secretary" },
    { type: "bilingual", name: "occupation", label: "Occupation" },
    { type: "text", name: "phone", label: "Phone", inputType: "tel" },
    { type: "switch", name: "showPhone", label: "Show phone publicly" },
    { type: "media", name: "photoId", label: "Photo", purpose: "staff-photo", initial, aspect: "portrait" },
    { type: "number", name: "sortOrder", label: "Order", step: "1" },
    { type: "switch", name: "isActive", label: "Active member" },
  ];
  return (
    <Panel title="Governing committee" actions={<CrudDialog title="Add member" fields={fields(null)} action={saveCommitteeMember} defaults={{ nameBn: "", nameEn: "", roleBn: "", roleEn: "", occupationBn: "", occupationEn: "", phone: "", showPhone: false, photoId: null, sortOrder: rows.length, isActive: true }} trigger={<Button size="sm"><Plus aria-hidden /> Add member</Button>} />}>
      <DataTable
        caption="Committee members"
        rows={rows}
        rowKey={(r) => r.id}
        empty="No committee members."
        columns={[
          { key: "name", header: "Name", mobile: "primary", cell: (r) => bilingual(r.nameBn, r.nameEn) },
          { key: "role", header: "Role", cell: (r) => r.roleEn || r.roleBn || "—" },
          { key: "status", header: "Status", cell: (r) => <StatusBadge status={r.isActive ? "ACTIVE" : "INACTIVE"} /> },
        ]}
        actions={(r) => (
          <>
            <CrudDialog title="Edit member" fields={fields(media(r.photo))} action={saveCommitteeMember} defaults={{ id: r.id, nameBn: r.nameBn, nameEn: r.nameEn, roleBn: r.roleBn, roleEn: r.roleEn, occupationBn: r.occupationBn, occupationEn: r.occupationEn, phone: r.phone, showPhone: r.showPhone, photoId: r.photoId, sortOrder: r.sortOrder, isActive: r.isActive }} trigger={<Button size="sm" variant="ghost"><Pencil aria-hidden /> Edit</Button>} />
            <ConfirmAction action={deleteCommitteeMember.bind(null, { id: r.id })} title="Remove this member?" description="They will be removed from the About page." confirmLabel="Remove" trigger={<Button size="sm" variant="ghost" className="text-danger-700"><Trash2 aria-hidden /> Remove</Button>} />
          </>
        )}
      />
    </Panel>
  );
}

async function FacilitiesTab() {
  const rows = await db.facility.findMany({ orderBy: { sortOrder: "asc" }, include: { image: true } });
  const fields = (initial: ReturnType<typeof media>): FieldDef[] => [
    { type: "bilingual", name: "title", label: "Facility", required: true },
    { type: "bilingual", name: "description", label: "Description", multiline: true, rows: 3 },
    { type: "media", name: "imageId", label: "Photo", purpose: "content-image", initial, aspect: "wide" },
    { type: "number", name: "sortOrder", label: "Order", step: "1" },
    { type: "switch", name: "isActive", label: "Shown on website" },
  ];
  return (
    <Panel title="Facilities" description="Classrooms, library, mosque, hostel, laboratory and other infrastructure." actions={<CrudDialog title="Add facility" fields={fields(null)} action={saveFacility} defaults={{ titleBn: "", titleEn: "", descriptionBn: "", descriptionEn: "", imageId: null, sortOrder: rows.length, isActive: true }} trigger={<Button size="sm"><Plus aria-hidden /> Add facility</Button>} />}>
      <DataTable
        caption="Facilities"
        rows={rows}
        rowKey={(r) => r.id}
        empty="No facilities listed."
        columns={[
          { key: "title", header: "Facility", mobile: "primary", cell: (r) => bilingual(r.titleBn, r.titleEn) },
          { key: "status", header: "Status", cell: (r) => <StatusBadge status={r.isActive ? "ACTIVE" : "INACTIVE"} /> },
        ]}
        actions={(r) => (
          <>
            <CrudDialog title="Edit facility" fields={fields(media(r.image))} action={saveFacility} defaults={{ id: r.id, titleBn: r.titleBn, titleEn: r.titleEn, descriptionBn: r.descriptionBn, descriptionEn: r.descriptionEn, imageId: r.imageId, sortOrder: r.sortOrder, isActive: r.isActive }} trigger={<Button size="sm" variant="ghost"><Pencil aria-hidden /> Edit</Button>} />
            <ConfirmAction action={deleteFacility.bind(null, { id: r.id })} title="Remove this facility?" description="It will be removed from the About page." confirmLabel="Remove" trigger={<Button size="sm" variant="ghost" className="text-danger-700"><Trash2 aria-hidden /> Remove</Button>} />
          </>
        )}
      />
    </Panel>
  );
}

async function CustomTab() {
  const rows = await db.sitePage.findMany({ where: { deletedAt: null }, orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }] });
  const now = new Date();
  return (
    <Panel title="Custom pages" description="Extra pages such as rules, hostel information or code of conduct, at /bn/pages/… and /en/pages/…" actions={<Button asChild size="sm"><Link href="/admin/pages/custom/new"><Plus aria-hidden /> New page</Link></Button>}>
      <DataTable
        caption="Custom pages"
        rows={rows}
        rowKey={(r) => r.id}
        empty="No custom pages."
        columns={[
          { key: "title", header: "Title", mobile: "primary", cell: (r) => <RowLink href={`/admin/pages/custom/${r.id}`} sub={`/pages/${r.slug}`}>{bilingual(r.titleBn, r.titleEn)}</RowLink> },
          { key: "status", header: "Status", cell: (r) => <PublishBadge status={r.status} publishedAt={r.publishedAt} now={now} /> },
          { key: "footer", header: "In footer", cell: (r) => (r.showInFooter ? "Yes" : "No") },
        ]}
        actions={(r) => (
          <>
            <Button asChild size="sm" variant="ghost"><Link href={`/admin/pages/custom/${r.id}`}><Pencil aria-hidden /> Edit</Link></Button>
            <ConfirmAction action={deleteSitePage.bind(null, { id: r.id })} title="Delete this page?" description="Its URL will stop working." confirmLabel="Delete" trigger={<Button size="sm" variant="ghost" className="text-danger-700"><Trash2 aria-hidden /> Delete</Button>} />
          </>
        )}
      />
    </Panel>
  );
}

const ROUTES = [
  ["home", "Homepage"],
  ["about", "About"],
  ["academics", "Academics"],
  ["routine", "Class routine"],
  ["calendar", "Academic calendar"],
  ["documents", "Documents"],
  ["teachers", "Teachers & staff"],
  ["notices", "Notices"],
  ["news", "News"],
  ["events", "Events"],
  ["gallery", "Gallery"],
  ["admission", "Admission"],
  ["results", "Results"],
  ["contact", "Contact"],
] as const;

async function SeoTab() {
  const rows = await db.pageSeo.findMany({ include: { ogImage: true } });
  const byKey = new Map(rows.map((r) => [r.routeKey, r]));
  return (
    <Panel title="Page titles & descriptions" description="Optional overrides for search engines and social sharing. Empty values fall back to sensible defaults.">
      <DataTable
        caption="Page SEO"
        rows={ROUTES.map(([key, label]) => ({ key, label, row: byKey.get(key) }))}
        rowKey={(r) => r.key}
        columns={[
          { key: "page", header: "Page", mobile: "primary", cell: (r) => r.label },
          { key: "title", header: "Title override", cell: (r) => r.row?.titleEn || r.row?.titleBn || <span className="text-sand-400">default</span> },
        ]}
        actions={(r) => (
          <CrudDialog
            title={`SEO — ${r.label}`}
            action={savePageSeo}
            fields={[
              { type: "bilingual", name: "title", label: "Page title" },
              { type: "bilingual", name: "description", label: "Description", multiline: true, rows: 2 },
              { type: "media", name: "ogImageId", label: "Sharing image", purpose: "content-image", initial: media(r.row?.ogImage), aspect: "wide" },
            ]}
            defaults={{ routeKey: r.key, titleBn: r.row?.titleBn ?? "", titleEn: r.row?.titleEn ?? "", descriptionBn: r.row?.descriptionBn ?? "", descriptionEn: r.row?.descriptionEn ?? "", ogImageId: r.row?.ogImageId ?? null }}
            trigger={<Button size="sm" variant="ghost"><Pencil aria-hidden /> Edit</Button>}
          />
        )}
      />
    </Panel>
  );
}
