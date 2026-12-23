import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/server/db";
import { TAGS } from "@/server/cache";
import { imageDto } from "./media-dto";

export type SiteSettings = Awaited<ReturnType<typeof getSiteSettings>>;

/** Institution identity, contact details, branding and feature switches. */
export async function getSiteSettings() {
  "use cache";
  cacheLife("content");
  cacheTag(TAGS.settings);
  const s = await db.institutionSettings.findUnique({
    where: { id: "default" },
    include: { logo: true, favicon: true, ogImage: true, principalPhoto: true, socialLinks: { orderBy: { sortOrder: "asc" } } },
  });
  const placeholder = !s || s.nameEn.includes("(Setup Required)") || !s.nameBn.trim();
  return {
    nameBn: s?.nameBn ?? "",
    nameEn: s?.nameEn ?? "",
    shortNameBn: s?.shortNameBn ?? "",
    shortNameEn: s?.shortNameEn ?? "",
    nameAr: s?.nameAr ?? "",
    taglineBn: s?.taglineBn ?? "",
    taglineEn: s?.taglineEn ?? "",
    eiin: s?.eiin ?? "",
    institutionCode: s?.institutionCode ?? "",
    affiliationBn: s?.affiliationBn ?? "",
    affiliationEn: s?.affiliationEn ?? "",
    establishedYear: s?.establishedYear ?? null,
    addressBn: s?.addressBn ?? "",
    addressEn: s?.addressEn ?? "",
    phone: s?.phone ?? "",
    phoneAlt: s?.phoneAlt ?? "",
    email: s?.email ?? "",
    website: s?.website ?? "",
    officeHoursBn: s?.officeHoursBn ?? "",
    officeHoursEn: s?.officeHoursEn ?? "",
    mapLatitude: s?.mapLatitude ?? null,
    mapLongitude: s?.mapLongitude ?? null,
    logo: imageDto(s?.logo),
    favicon: imageDto(s?.favicon),
    ogImage: imageDto(s?.ogImage),
    principal: {
      nameBn: s?.principalNameBn ?? "",
      nameEn: s?.principalNameEn ?? "",
      designationBn: s?.principalDesignationBn ?? "",
      designationEn: s?.principalDesignationEn ?? "",
      photo: imageDto(s?.principalPhoto),
      messageTitleBn: s?.principalMessageTitleBn ?? "",
      messageTitleEn: s?.principalMessageTitleEn ?? "",
      messageBn: s?.principalMessageBn ?? "",
      messageEn: s?.principalMessageEn ?? "",
    },
    footerAboutBn: s?.footerAboutBn ?? "",
    footerAboutEn: s?.footerAboutEn ?? "",
    copyrightBn: s?.copyrightBn ?? "",
    copyrightEn: s?.copyrightEn ?? "",
    defaultLocale: s?.defaultLocale ?? "bn",
    seoTitleBn: s?.seoTitleBn ?? "",
    seoTitleEn: s?.seoTitleEn ?? "",
    seoDescriptionBn: s?.seoDescriptionBn ?? "",
    seoDescriptionEn: s?.seoDescriptionEn ?? "",
    seoKeywords: s?.seoKeywords ?? "",
    resultSearchEnabled: s?.resultSearchEnabled ?? true,
    admissionFormEnabled: s?.admissionFormEnabled ?? false,
    contactFormEnabled: s?.contactFormEnabled ?? true,
    showBismillah: s?.showBismillah ?? true,
    socialLinks: (s?.socialLinks ?? []).map((l) => ({ platform: l.platform, url: l.url, label: l.label })),
    isPlaceholder: placeholder,
  };
}

export async function getPageSeo(routeKey: string) {
  "use cache";
  cacheLife("content");
  cacheTag(TAGS.seo);
  const row = await db.pageSeo.findUnique({ where: { routeKey }, include: { ogImage: true } });
  if (!row) return null;
  return { titleBn: row.titleBn, titleEn: row.titleEn, descriptionBn: row.descriptionBn, descriptionEn: row.descriptionEn, ogImage: imageDto(row.ogImage) };
}

/** Custom pages flagged for the footer. */
export async function getFooterPages() {
  "use cache";
  cacheLife("content");
  cacheTag(TAGS.pages);
  const rows = await db.sitePage.findMany({
    where: { status: "PUBLISHED", deletedAt: null, showInFooter: true, publishedAt: { lte: new Date() } },
    orderBy: [{ sortOrder: "asc" }, { titleEn: "asc" }],
    select: { slug: true, titleBn: true, titleEn: true },
    take: 8,
  });
  return rows;
}
