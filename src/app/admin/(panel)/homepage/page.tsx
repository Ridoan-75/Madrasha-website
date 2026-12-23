import Image from "next/image";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { HomeSectionsEditor } from "@/components/admin/content/home-sections-editor";
import { STATUS_OPTIONS } from "@/components/admin/content/field-sets";
import { CrudDialog, type FieldDef } from "@/components/admin/crud-dialog";
import { DataTable, StatusBadge } from "@/components/admin/data-table";
import { DeclarativeForm } from "@/components/admin/declarative-form";
import { AdminPage, Panel } from "@/components/admin/page";
import { TabsNav } from "@/components/admin/tabs-nav";
import { Button } from "@/components/ui/button";
import { formatDateTime, toDateTimeLocalValue } from "@/lib/i18n/format";
import { deleteAchievement, deleteAnnouncement, deleteHeroSlide, saveAchievement, saveAnnouncement, saveHeroSlide, saveHomeContent } from "@/server/actions/admin/site-actions";
import { requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { media } from "@/server/queries/admin";

export const metadata = { title: "Homepage" };

const TABS = [
  { value: "layout", label: "Layout" },
  { value: "content", label: "Hero & content" },
  { value: "slides", label: "Hero images" },
  { value: "announcements", label: "Announcements" },
  { value: "achievements", label: "Achievements" },
];

export default async function HomepageAdmin(props: PageProps<"/admin/homepage">) {
  await requirePagePermission("homepage.manage");
  const sp = await props.searchParams;
  const tab = TABS.some((t) => t.value === sp.tab) ? String(sp.tab) : "layout";
  return (
    <AdminPage title="Homepage" description="Arrange sections and manage homepage content. Sections without content are hidden automatically — nothing fake is ever shown." crumbs={[{ label: "Homepage" }]}>
      <TabsNav tabs={TABS} current={tab} basePath="/admin/homepage" />
      {tab === "layout" ? <LayoutTab /> : null}
      {tab === "content" ? <ContentTab /> : null}
      {tab === "slides" ? <SlidesTab /> : null}
      {tab === "announcements" ? <AnnouncementsTab /> : null}
      {tab === "achievements" ? <AchievementsTab /> : null}
    </AdminPage>
  );
}

async function LayoutTab() {
  const sections = await db.homeSection.findMany({ orderBy: { sortOrder: "asc" } });
  return (
    <Panel title="Section order & visibility" description="The hero always appears first.">
      <HomeSectionsEditor initial={sections.map((s) => ({ key: s.key, isVisible: s.isVisible, titleBn: s.titleBn, titleEn: s.titleEn, subtitleBn: s.subtitleBn, subtitleEn: s.subtitleEn, itemLimit: s.itemLimit }))} />
    </Panel>
  );
}

async function ContentTab() {
  const c = await db.homeContent.findUnique({ where: { id: "default" }, include: { introImage: true } });
  return (
    <DeclarativeForm
      action={saveHomeContent}
      successMessage="Homepage content saved"
      sections={[
        {
          title: "Hero",
          description: "When empty, the hero shows the institution name and tagline from Settings.",
          fields: [
            { type: "bilingual", name: "heroEyebrow", label: "Small label above the title" },
            { type: "bilingual", name: "heroTitle", label: "Hero title" },
            { type: "bilingual", name: "heroSubtitle", label: "Hero text", multiline: true, rows: 2 },
            { type: "bilingual", name: "heroPrimaryCtaLabel", label: "Primary button label" },
            { type: "text", name: "heroPrimaryCtaHref", label: "Primary button link", hint: "Site path such as /admission or a full https:// link." },
            { type: "bilingual", name: "heroSecondaryCtaLabel", label: "Secondary button label" },
            { type: "text", name: "heroSecondaryCtaHref", label: "Secondary button link" },
          ],
        },
        {
          title: "Introduction",
          fields: [
            { type: "bilingual", name: "introTitle", label: "Title" },
            { type: "richtext", name: "introBody", label: "Text" },
            { type: "media", name: "introImageId", label: "Image", purpose: "content-image", initial: media(c?.introImage), aspect: "wide" },
          ],
        },
        {
          title: "Admission band",
          description: "Overrides the title and text from the current admission session.",
          fields: [
            { type: "bilingual", name: "admissionTitle", label: "Title" },
            { type: "bilingual", name: "admissionBody", label: "Text", multiline: true, rows: 2 },
          ],
        },
      ]}
      defaults={{
        heroEyebrowBn: c?.heroEyebrowBn ?? "",
        heroEyebrowEn: c?.heroEyebrowEn ?? "",
        heroTitleBn: c?.heroTitleBn ?? "",
        heroTitleEn: c?.heroTitleEn ?? "",
        heroSubtitleBn: c?.heroSubtitleBn ?? "",
        heroSubtitleEn: c?.heroSubtitleEn ?? "",
        heroPrimaryCtaLabelBn: c?.heroPrimaryCtaLabelBn ?? "",
        heroPrimaryCtaLabelEn: c?.heroPrimaryCtaLabelEn ?? "",
        heroPrimaryCtaHref: c?.heroPrimaryCtaHref ?? "",
        heroSecondaryCtaLabelBn: c?.heroSecondaryCtaLabelBn ?? "",
        heroSecondaryCtaLabelEn: c?.heroSecondaryCtaLabelEn ?? "",
        heroSecondaryCtaHref: c?.heroSecondaryCtaHref ?? "",
        introTitleBn: c?.introTitleBn ?? "",
        introTitleEn: c?.introTitleEn ?? "",
        introBodyBn: c?.introBodyBn ?? "",
        introBodyEn: c?.introBodyEn ?? "",
        introImageId: c?.introImageId ?? null,
        admissionTitleBn: c?.admissionTitleBn ?? "",
        admissionTitleEn: c?.admissionTitleEn ?? "",
        admissionBodyBn: c?.admissionBodyBn ?? "",
        admissionBodyEn: c?.admissionBodyEn ?? "",
      }}
    />
  );
}

async function SlidesTab() {
  const slides = await db.heroSlide.findMany({ orderBy: { sortOrder: "asc" }, include: { image: true } });
  const fields = (initial: ReturnType<typeof media>): FieldDef[] => [
    { type: "media", name: "imageId", label: "Image", purpose: "content-image", initial, aspect: "wide", span: 2 },
    { type: "bilingual", name: "caption", label: "Caption" },
    { type: "bilingual", name: "alt", label: "Alternative text", hint: "Describe the image for screen-reader users." },
    { type: "number", name: "sortOrder", label: "Order", step: "1" },
    { type: "switch", name: "isActive", label: "Active" },
  ];
  return (
    <Panel title="Hero images" description="Real photographs of the madrasa work best. Up to 6 active images are shown." actions={<CrudDialog title="Add hero image" fields={fields(null)} action={saveHeroSlide} defaults={{ imageId: "", captionBn: "", captionEn: "", altBn: "", altEn: "", sortOrder: slides.length, isActive: true }} trigger={<Button size="sm"><Plus aria-hidden /> Add image</Button>} />}>
      <DataTable
        caption="Hero images"
        rows={slides}
        rowKey={(r) => r.id}
        empty="No hero images. The hero shows a geometric placeholder panel until one is added."
        columns={[
          { key: "img", header: "Image", mobile: "primary", cell: (r) => { const m = media(r.image); return m ? <Image src={m.url} alt="" width={160} height={90} className="h-14 w-24 rounded-xs object-cover" /> : "—"; } },
          { key: "caption", header: "Caption", cell: (r) => r.captionEn || r.captionBn || "—" },
          { key: "status", header: "Status", cell: (r) => <StatusBadge status={r.isActive ? "ACTIVE" : "INACTIVE"} /> },
        ]}
        actions={(r) => (
          <>
            <CrudDialog title="Edit hero image" fields={fields(media(r.image))} action={saveHeroSlide} defaults={{ id: r.id, imageId: r.imageId, captionBn: r.captionBn, captionEn: r.captionEn, altBn: r.altBn, altEn: r.altEn, sortOrder: r.sortOrder, isActive: r.isActive }} trigger={<Button size="sm" variant="ghost"><Pencil aria-hidden /> Edit</Button>} />
            <ConfirmAction action={deleteHeroSlide.bind(null, { id: r.id })} title="Remove this hero image?" description="The file stays in the media library." confirmLabel="Remove" trigger={<Button size="sm" variant="ghost" className="text-danger-700"><Trash2 aria-hidden /> Remove</Button>} />
          </>
        )}
      />
    </Panel>
  );
}

const ANNOUNCEMENT_FIELDS: FieldDef[] = [
  { type: "bilingual", name: "text", label: "Announcement", required: true },
  { type: "text", name: "href", label: "Link (optional)", hint: "e.g. /notices/… or https://…" },
  { type: "select", name: "tone", label: "Importance", options: [{ value: "INFO", label: "Normal" }, { value: "IMPORTANT", label: "Important" }, { value: "URGENT", label: "Urgent" }] },
  { type: "date", name: "startsAt", label: "Show from", dateType: "datetime-local" },
  { type: "date", name: "endsAt", label: "Show until", dateType: "datetime-local" },
  { type: "number", name: "sortOrder", label: "Order", step: "1" },
  { type: "switch", name: "isActive", label: "Active" },
];

async function AnnouncementsTab() {
  const rows = await db.announcement.findMany({ orderBy: [{ isActive: "desc" }, { sortOrder: "asc" }] });
  return (
    <Panel title="Announcements" description="Short messages in the scrolling strip below the hero." actions={<CrudDialog title="New announcement" fields={ANNOUNCEMENT_FIELDS} action={saveAnnouncement} defaults={{ textBn: "", textEn: "", href: "", tone: "INFO", startsAt: "", endsAt: "", sortOrder: rows.length, isActive: true }} trigger={<Button size="sm"><Plus aria-hidden /> New</Button>} />}>
      <DataTable
        caption="Announcements"
        rows={rows}
        rowKey={(r) => r.id}
        empty="No announcements."
        columns={[
          { key: "text", header: "Text", mobile: "primary", cell: (r) => r.textEn || r.textBn },
          { key: "tone", header: "Importance", cell: (r) => r.tone.toLowerCase() },
          { key: "window", header: "Visible", cell: (r) => [r.startsAt ? formatDateTime(r.startsAt, "en", { month: "short" }) : "now", r.endsAt ? formatDateTime(r.endsAt, "en", { month: "short" }) : "no end"].join(" → ") },
          { key: "status", header: "Status", cell: (r) => <StatusBadge status={r.isActive ? "ACTIVE" : "INACTIVE"} /> },
        ]}
        actions={(r) => (
          <>
            <CrudDialog title="Edit announcement" fields={ANNOUNCEMENT_FIELDS} action={saveAnnouncement} defaults={{ id: r.id, textBn: r.textBn, textEn: r.textEn, href: r.href, tone: r.tone, startsAt: r.startsAt ? toDateTimeLocalValue(r.startsAt) : "", endsAt: r.endsAt ? toDateTimeLocalValue(r.endsAt) : "", sortOrder: r.sortOrder, isActive: r.isActive }} trigger={<Button size="sm" variant="ghost"><Pencil aria-hidden /> Edit</Button>} />
            <ConfirmAction action={deleteAnnouncement.bind(null, { id: r.id })} title="Delete this announcement?" description="It will stop showing immediately." confirmLabel="Delete" trigger={<Button size="sm" variant="ghost" className="text-danger-700"><Trash2 aria-hidden /> Delete</Button>} />
          </>
        )}
      />
    </Panel>
  );
}

async function AchievementsTab() {
  const rows = await db.achievement.findMany({ orderBy: { sortOrder: "asc" }, include: { image: true } });
  const fields = (initial: ReturnType<typeof media>): FieldDef[] => [
    { type: "bilingual", name: "title", label: "Achievement", required: true },
    { type: "bilingual", name: "description", label: "Details", multiline: true, rows: 2 },
    { type: "number", name: "year", label: "Year", step: "1" },
    { type: "select", name: "status", label: "Status", options: STATUS_OPTIONS },
    { type: "number", name: "sortOrder", label: "Order", step: "1" },
    { type: "media", name: "imageId", label: "Image (optional)", purpose: "content-image", initial, span: 2 },
  ];
  return (
    <Panel title="Achievements" description="Verified institutional achievements only." actions={<CrudDialog title="New achievement" fields={fields(null)} action={saveAchievement} defaults={{ titleBn: "", titleEn: "", descriptionBn: "", descriptionEn: "", year: "", imageId: null, sortOrder: rows.length, status: "DRAFT" }} trigger={<Button size="sm"><Plus aria-hidden /> New</Button>} />}>
      <DataTable
        caption="Achievements"
        rows={rows}
        rowKey={(r) => r.id}
        empty="No achievements recorded."
        columns={[
          { key: "title", header: "Title", mobile: "primary", cell: (r) => r.titleEn || r.titleBn },
          { key: "year", header: "Year", cell: (r) => r.year ?? "—" },
          { key: "status", header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
        ]}
        actions={(r) => (
          <>
            <CrudDialog title="Edit achievement" fields={fields(media(r.image))} action={saveAchievement} defaults={{ id: r.id, titleBn: r.titleBn, titleEn: r.titleEn, descriptionBn: r.descriptionBn, descriptionEn: r.descriptionEn, year: r.year ?? "", imageId: r.imageId, sortOrder: r.sortOrder, status: r.status }} trigger={<Button size="sm" variant="ghost"><Pencil aria-hidden /> Edit</Button>} />
            <ConfirmAction action={deleteAchievement.bind(null, { id: r.id })} title="Delete this achievement?" description="It will be removed from the website." confirmLabel="Delete" trigger={<Button size="sm" variant="ghost" className="text-danger-700"><Trash2 aria-hidden /> Delete</Button>} />
          </>
        )}
      />
    </Panel>
  );
}
