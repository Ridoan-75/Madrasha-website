import { z } from "zod";
import { dateTimeLocal, html, optionalId, optionalInt, text, urlOrPath } from "./common";

const phone = z
  .string()
  .trim()
  .max(30)
  .refine((v) => v === "" || /^[+0-9০-৯\s()-]{5,30}$/.test(v), "Invalid phone number");

export const settingsSchema = z.object({
  nameBn: text(200).min(1, "Bangla name is required"),
  nameEn: text(200).min(1, "English name is required"),
  shortNameBn: text(80),
  shortNameEn: text(80),
  nameAr: text(200),
  taglineBn: text(300),
  taglineEn: text(300),
  eiin: z.string().trim().max(20).refine((v) => v === "" || /^[0-9০-৯]{3,20}$/.test(v), "EIIN contains digits only"),
  institutionCode: text(40),
  affiliationBn: text(200),
  affiliationEn: text(200),
  establishedYear: optionalInt(1000, 2100),
  addressBn: text(400),
  addressEn: text(400),
  phone,
  phoneAlt: phone,
  email: z.union([z.literal(""), z.email().max(150)]),
  website: z.union([z.literal(""), z.url().max(200)]),
  officeHoursBn: text(200),
  officeHoursEn: text(200),
  mapLatitude: z.union([z.string(), z.number(), z.null()]).transform((v) => (v === "" || v === null ? null : Number(v))).pipe(z.number().min(-90).max(90).nullable()),
  mapLongitude: z.union([z.string(), z.number(), z.null()]).transform((v) => (v === "" || v === null ? null : Number(v))).pipe(z.number().min(-180).max(180).nullable()),
  logoId: optionalId,
  faviconId: optionalId,
  ogImageId: optionalId,
  principalNameBn: text(150),
  principalNameEn: text(150),
  principalDesignationBn: text(150),
  principalDesignationEn: text(150),
  principalPhotoId: optionalId,
  principalMessageTitleBn: text(200),
  principalMessageTitleEn: text(200),
  principalMessageBn: html,
  principalMessageEn: html,
  footerAboutBn: text(600),
  footerAboutEn: text(600),
  copyrightBn: text(200),
  copyrightEn: text(200),
  defaultLocale: z.enum(["bn", "en"]),
  seoTitleBn: text(200),
  seoTitleEn: text(200),
  seoDescriptionBn: text(400),
  seoDescriptionEn: text(400),
  seoKeywords: text(400),
  resultSearchEnabled: z.boolean(),
  admissionFormEnabled: z.boolean(),
  contactFormEnabled: z.boolean(),
  showBismillah: z.boolean(),
});

export const socialLinkSchema = z.object({
  id: z.string().optional(),
  platform: z.enum(["FACEBOOK", "YOUTUBE", "X", "INSTAGRAM", "WHATSAPP", "TELEGRAM", "LINKEDIN", "OTHER"]),
  url: z.url().max(300).refine((v) => /^https:\/\//i.test(v), "Use an https:// link"),
  label: text(60),
  sortOrder: z.union([z.number(), z.string()]).transform((v) => Number(v) || 0),
});

export const homeContentSchema = z.object({
  heroEyebrowBn: text(150),
  heroEyebrowEn: text(150),
  heroTitleBn: text(200),
  heroTitleEn: text(200),
  heroSubtitleBn: text(500),
  heroSubtitleEn: text(500),
  heroPrimaryCtaLabelBn: text(60),
  heroPrimaryCtaLabelEn: text(60),
  heroPrimaryCtaHref: urlOrPath,
  heroSecondaryCtaLabelBn: text(60),
  heroSecondaryCtaLabelEn: text(60),
  heroSecondaryCtaHref: urlOrPath,
  introTitleBn: text(200),
  introTitleEn: text(200),
  introBodyBn: html,
  introBodyEn: html,
  introImageId: optionalId,
  admissionTitleBn: text(200),
  admissionTitleEn: text(200),
  admissionBodyBn: text(500),
  admissionBodyEn: text(500),
});

export const homeSectionsSchema = z.object({
  sections: z
    .array(
      z.object({
        key: z.enum(["ANNOUNCEMENTS", "AT_A_GLANCE", "PRINCIPAL_MESSAGE", "INTRODUCTION", "NOTICES", "ADMISSION", "ACADEMICS", "TEACHERS", "ACHIEVEMENTS", "GALLERY", "NEWS_EVENTS", "CONTACT"]),
        isVisible: z.boolean(),
        titleBn: text(150),
        titleEn: text(150),
        subtitleBn: text(300),
        subtitleEn: text(300),
        itemLimit: optionalInt(1, 24),
      }),
    )
    .max(20),
});

export const heroSlideSchema = z.object({
  id: z.string().optional(),
  imageId: z.string().min(1, "Upload an image"),
  captionBn: text(200),
  captionEn: text(200),
  altBn: text(200),
  altEn: text(200),
  sortOrder: z.union([z.number(), z.string()]).transform((v) => Number(v) || 0),
  isActive: z.boolean(),
});

export const announcementSchema = z
  .object({
    id: z.string().optional(),
    textBn: text(300),
    textEn: text(300),
    href: urlOrPath,
    tone: z.enum(["INFO", "IMPORTANT", "URGENT"]),
    startsAt: dateTimeLocal,
    endsAt: dateTimeLocal,
    isActive: z.boolean(),
    sortOrder: z.union([z.number(), z.string()]).transform((v) => Number(v) || 0),
  })
  .refine((v) => v.textBn.trim() || v.textEn.trim(), { path: ["textBn"], message: "Enter the announcement text" });

export const achievementSchema = z
  .object({
    id: z.string().optional(),
    titleBn: text(200),
    titleEn: text(200),
    descriptionBn: text(800),
    descriptionEn: text(800),
    year: optionalInt(1900, 2100),
    imageId: optionalId,
    sortOrder: z.union([z.number(), z.string()]).transform((v) => Number(v) || 0),
    status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
  })
  .refine((v) => v.titleBn.trim() || v.titleEn.trim(), { path: ["titleBn"], message: "Enter a title" });

export const aboutSchema = z.object({
  historyBn: html,
  historyEn: html,
  missionBn: html,
  missionEn: html,
  visionBn: html,
  visionEn: html,
  objectivesBn: html,
  objectivesEn: html,
  valuesBn: html,
  valuesEn: html,
  founderNameBn: text(150),
  founderNameEn: text(150),
  founderTitleBn: text(200),
  founderTitleEn: text(200),
  founderBioBn: html,
  founderBioEn: html,
  founderPhotoId: optionalId,
  recognitionBn: html,
  recognitionEn: html,
  infrastructureBn: html,
  infrastructureEn: html,
});

export const committeeSchema = z
  .object({
    id: z.string().optional(),
    nameBn: text(150),
    nameEn: text(150),
    roleBn: text(150),
    roleEn: text(150),
    occupationBn: text(150),
    occupationEn: text(150),
    phone,
    showPhone: z.boolean(),
    photoId: optionalId,
    sortOrder: z.union([z.number(), z.string()]).transform((v) => Number(v) || 0),
    isActive: z.boolean(),
  })
  .refine((v) => v.nameBn.trim() || v.nameEn.trim(), { path: ["nameBn"], message: "Enter a name" });

export const facilitySchema = z
  .object({
    id: z.string().optional(),
    titleBn: text(150),
    titleEn: text(150),
    descriptionBn: text(800),
    descriptionEn: text(800),
    imageId: optionalId,
    sortOrder: z.union([z.number(), z.string()]).transform((v) => Number(v) || 0),
    isActive: z.boolean(),
  })
  .refine((v) => v.titleBn.trim() || v.titleEn.trim(), { path: ["titleBn"], message: "Enter a title" });

export const pageSeoSchema = z.object({
  routeKey: z.enum(["home", "about", "academics", "routine", "calendar", "documents", "teachers", "notices", "news", "events", "gallery", "admission", "results", "contact"]),
  titleBn: text(200),
  titleEn: text(200),
  descriptionBn: text(400),
  descriptionEn: text(400),
  ogImageId: optionalId,
});
