import { z } from "zod";
import { dateTimeLocal, html, optionalId, publishStatus, requireOneLanguage, slugField, text } from "./common";

export const noticeSchema = requireOneLanguage(
  z.object({
    id: z.string().optional(),
    titleBn: text(300),
    titleEn: text(300),
    summaryBn: text(600),
    summaryEn: text(600),
    bodyBn: html,
    bodyEn: html,
    slug: slugField,
    categoryId: optionalId,
    status: publishStatus,
    publishAt: dateTimeLocal,
    expiresAt: dateTimeLocal,
    isFeatured: z.boolean(),
    isPinned: z.boolean(),
    attachmentId: optionalId,
    imageIds: z.array(z.string().max(64)).max(12).default([]),
  }),
  "title",
);
export type NoticeInput = z.input<typeof noticeSchema>;

export const newsSchema = requireOneLanguage(
  z.object({
    id: z.string().optional(),
    titleBn: text(300),
    titleEn: text(300),
    excerptBn: text(600),
    excerptEn: text(600),
    bodyBn: html,
    bodyEn: html,
    slug: slugField,
    categoryId: optionalId,
    coverImageId: optionalId,
    status: publishStatus,
    publishAt: dateTimeLocal,
    isFeatured: z.boolean(),
  }),
  "title",
);

export const eventSchema = requireOneLanguage(
  z
    .object({
      id: z.string().optional(),
      titleBn: text(300),
      titleEn: text(300),
      summaryBn: text(600),
      summaryEn: text(600),
      descriptionBn: html,
      descriptionEn: html,
      slug: slugField,
      startsAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Choose the start date and time"),
      endsAt: dateTimeLocal,
      isAllDay: z.boolean(),
      venueBn: text(200),
      venueEn: text(200),
      categoryId: optionalId,
      coverImageId: optionalId,
      albumId: optionalId,
      status: publishStatus,
      publishAt: dateTimeLocal,
      isFeatured: z.boolean(),
    })
    .refine((v) => !v.endsAt || v.endsAt >= v.startsAt, { path: ["endsAt"], message: "End must be after the start" }),
  "title",
);

export const albumSchema = requireOneLanguage(
  z.object({
    id: z.string().optional(),
    titleBn: text(300),
    titleEn: text(300),
    descriptionBn: text(1000),
    descriptionEn: text(1000),
    slug: slugField,
    categoryId: optionalId,
    coverImageId: optionalId,
    eventDate: z.string().max(10).default(""),
    status: publishStatus,
    publishAt: dateTimeLocal,
  }),
  "title",
);

export const sitePageSchema = requireOneLanguage(
  z.object({
    id: z.string().optional(),
    titleBn: text(300),
    titleEn: text(300),
    summaryBn: text(600),
    summaryEn: text(600),
    bodyBn: html,
    bodyEn: html,
    slug: slugField,
    status: publishStatus,
    publishAt: dateTimeLocal,
    showInFooter: z.boolean(),
    sortOrder: z.union([z.number(), z.string()]).transform((v) => Number(v) || 0),
    seoTitleBn: text(200),
    seoTitleEn: text(200),
    seoDescriptionBn: text(400),
    seoDescriptionEn: text(400),
  }),
  "title",
);

export const categorySchema = requireOneLanguage(
  z.object({
    id: z.string().optional(),
    scope: z.enum(["NOTICE", "NEWS", "EVENT", "GALLERY"]),
    nameBn: text(100),
    nameEn: text(100),
    slug: slugField,
    sortOrder: z.union([z.number(), z.string()]).transform((v) => Number(v) || 0),
  }),
  "name",
);
