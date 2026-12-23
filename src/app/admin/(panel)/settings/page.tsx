import { Pencil, Plus, Trash2 } from "lucide-react";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { CrudDialog, type FieldDef } from "@/components/admin/crud-dialog";
import { DataTable } from "@/components/admin/data-table";
import { DeclarativeForm } from "@/components/admin/declarative-form";
import { AdminPage, Panel } from "@/components/admin/page";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { deleteSocialLink, saveSettings, saveSocialLink } from "@/server/actions/admin/site-actions";
import { requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";
import { media } from "@/server/queries/admin";

export const metadata = { title: "Institution settings" };

const SOCIAL: FieldDef[] = [
  { type: "select", name: "platform", label: "Platform", options: ["FACEBOOK", "YOUTUBE", "X", "INSTAGRAM", "WHATSAPP", "TELEGRAM", "LINKEDIN", "OTHER"].map((p) => ({ value: p, label: p.charAt(0) + p.slice(1).toLowerCase() })) },
  { type: "text", name: "url", label: "Link (https://…)", required: true, inputType: "url" },
  { type: "text", name: "label", label: "Label (optional)" },
  { type: "number", name: "sortOrder", label: "Order", step: "1" },
];

export default async function SettingsPage() {
  await requirePagePermission("settings.manage");
  const s = await db.institutionSettings.findUnique({ where: { id: "default" }, include: { logo: true, favicon: true, ogImage: true, principalPhoto: true, socialLinks: { orderBy: { sortOrder: "asc" } } } });
  if (!s) throw new Error("Settings row missing — run the database seed.");
  const placeholder = s.nameEn.includes("(Setup Required)");
  return (
    <AdminPage title="Institution settings" description="Official identity, contact details and branding used across the public website." crumbs={[{ label: "Settings" }]}>
      {placeholder ? (
        <Alert tone="warning" title="Setup required" className="mb-5">
          The institution name is still a placeholder. Enter the official Bangla and English names exactly as registered. Do not enter an EIIN, affiliation or logo you are not authorised to use.
        </Alert>
      ) : null}
      <div className="space-y-6">
        <DeclarativeForm
          action={saveSettings}
          successMessage="Settings saved — the website is updated"
          sections={[
            {
              title: "Identity",
              description: "Official names and identification.",
              fields: [
                { type: "bilingual", name: "name", label: "Institution name", required: true },
                { type: "bilingual", name: "shortName", label: "Short name" },
                { type: "text", name: "nameAr", label: "Arabic name (optional)" },
                { type: "number", name: "establishedYear", label: "Established (year)", step: "1" },
                { type: "text", name: "eiin", label: "EIIN", hint: "Educational Institution Identification Number, if issued." },
                { type: "text", name: "institutionCode", label: "Madrasa / board code" },
                { type: "bilingual", name: "affiliation", label: "Affiliation / board", hint: "e.g. the education board the madrasa is affiliated with." },
                { type: "bilingual", name: "tagline", label: "Tagline" },
              ],
            },
            {
              title: "Contact & location",
              fields: [
                { type: "bilingual", name: "address", label: "Address", multiline: true, rows: 2 },
                { type: "text", name: "phone", label: "Phone", inputType: "tel" },
                { type: "text", name: "phoneAlt", label: "Alternative phone", inputType: "tel" },
                { type: "text", name: "email", label: "Email", inputType: "email" },
                { type: "text", name: "website", label: "Website", inputType: "url" },
                { type: "bilingual", name: "officeHours", label: "Office hours" },
                { type: "text", name: "mapLatitude", label: "Map latitude", hint: "e.g. 23.8103 — shows a map on the contact page." },
                { type: "text", name: "mapLongitude", label: "Map longitude", hint: "e.g. 90.4125" },
              ],
            },
            {
              title: "Branding",
              description: "Use only official branding provided by the madrasa.",
              fields: [
                { type: "media", name: "logoId", label: "Logo", purpose: "branding", initial: media(s.logo), aspect: "square" },
                { type: "media", name: "faviconId", label: "Favicon (square)", purpose: "branding", initial: media(s.favicon), aspect: "square" },
                { type: "media", name: "ogImageId", label: "Social sharing image", purpose: "branding", initial: media(s.ogImage), aspect: "wide", hint: "1200×630 recommended." },
                { type: "switch", name: "showBismillah", label: "Show Bismillah in the header" },
              ],
            },
            {
              title: "Principal",
              fields: [
                { type: "bilingual", name: "principalName", label: "Name" },
                { type: "bilingual", name: "principalDesignation", label: "Designation" },
                { type: "media", name: "principalPhotoId", label: "Photo", purpose: "staff-photo", initial: media(s.principalPhoto), aspect: "portrait" },
                { type: "bilingual", name: "principalMessageTitle", label: "Message title" },
                { type: "richtext", name: "principalMessage", label: "Principal’s message" },
              ],
            },
            {
              title: "Footer",
              fields: [
                { type: "bilingual", name: "footerAbout", label: "Short description", multiline: true, rows: 2 },
                { type: "bilingual", name: "copyright", label: "Copyright line" },
              ],
            },
            {
              title: "Search engines (SEO)",
              fields: [
                { type: "bilingual", name: "seoTitle", label: "Default page title" },
                { type: "bilingual", name: "seoDescription", label: "Default description", multiline: true, rows: 2 },
                { type: "text", name: "seoKeywords", label: "Keywords (comma separated)", span: 2 },
              ],
            },
            {
              title: "Language & features",
              fields: [
                { type: "select", name: "defaultLocale", label: "Primary display language", options: [{ value: "bn", label: "বাংলা (Bangla)" }, { value: "en", label: "English" }], hint: "Visitors arriving at the root address see this language first." },
                { type: "switch", name: "resultSearchEnabled", label: "Public result search", hint: "Allow visitors to look up published results." },
                { type: "switch", name: "admissionFormEnabled", label: "Online admission applications", hint: "Also requires an admission session that accepts applications." },
                { type: "switch", name: "contactFormEnabled", label: "Contact form" },
              ],
            },
          ]}
          defaults={{
            nameBn: placeholder ? "" : s.nameBn,
            nameEn: placeholder ? "" : s.nameEn,
            shortNameBn: s.shortNameBn,
            shortNameEn: s.shortNameEn,
            nameAr: s.nameAr,
            taglineBn: s.taglineBn,
            taglineEn: s.taglineEn,
            eiin: s.eiin,
            institutionCode: s.institutionCode,
            affiliationBn: s.affiliationBn,
            affiliationEn: s.affiliationEn,
            establishedYear: s.establishedYear ?? "",
            addressBn: s.addressBn,
            addressEn: s.addressEn,
            phone: s.phone,
            phoneAlt: s.phoneAlt,
            email: s.email,
            website: s.website,
            officeHoursBn: s.officeHoursBn,
            officeHoursEn: s.officeHoursEn,
            mapLatitude: s.mapLatitude ?? "",
            mapLongitude: s.mapLongitude ?? "",
            logoId: s.logoId,
            faviconId: s.faviconId,
            ogImageId: s.ogImageId,
            principalNameBn: s.principalNameBn,
            principalNameEn: s.principalNameEn,
            principalDesignationBn: s.principalDesignationBn,
            principalDesignationEn: s.principalDesignationEn,
            principalPhotoId: s.principalPhotoId,
            principalMessageTitleBn: s.principalMessageTitleBn,
            principalMessageTitleEn: s.principalMessageTitleEn,
            principalMessageBn: s.principalMessageBn,
            principalMessageEn: s.principalMessageEn,
            footerAboutBn: s.footerAboutBn,
            footerAboutEn: s.footerAboutEn,
            copyrightBn: s.copyrightBn,
            copyrightEn: s.copyrightEn,
            defaultLocale: s.defaultLocale,
            seoTitleBn: s.seoTitleBn,
            seoTitleEn: s.seoTitleEn,
            seoDescriptionBn: s.seoDescriptionBn,
            seoDescriptionEn: s.seoDescriptionEn,
            seoKeywords: s.seoKeywords,
            resultSearchEnabled: s.resultSearchEnabled,
            admissionFormEnabled: s.admissionFormEnabled,
            contactFormEnabled: s.contactFormEnabled,
            showBismillah: s.showBismillah,
          }}
        />
        <Panel title="Social links" actions={<CrudDialog title="Add social link" size="md" fields={SOCIAL} action={saveSocialLink} defaults={{ platform: "FACEBOOK", url: "", label: "", sortOrder: s.socialLinks.length }} trigger={<Button size="sm"><Plus aria-hidden /> Add link</Button>} />}>
          <DataTable
            caption="Social links"
            rows={s.socialLinks}
            rowKey={(r) => r.id}
            empty="No social links."
            columns={[
              { key: "platform", header: "Platform", mobile: "primary", cell: (r) => r.platform },
              { key: "url", header: "Link", cell: (r) => <span className="break-all text-sand-700">{r.url}</span> },
            ]}
            actions={(r) => (
              <>
                <CrudDialog title="Edit social link" size="md" fields={SOCIAL} action={saveSocialLink} defaults={{ id: r.id, platform: r.platform, url: r.url, label: r.label, sortOrder: r.sortOrder }} trigger={<Button size="sm" variant="ghost"><Pencil aria-hidden /> Edit</Button>} />
                <ConfirmAction action={deleteSocialLink.bind(null, { id: r.id })} title="Remove this link?" description="It will disappear from the website footer." confirmLabel="Remove" trigger={<Button size="sm" variant="ghost" className="text-danger-700"><Trash2 aria-hidden /> Remove</Button>} />
              </>
            )}
          />
        </Panel>
      </div>
    </AdminPage>
  );
}
