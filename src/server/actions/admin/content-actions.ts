"use server";

import { z } from "zod";
import { fromDateInputValue, fromDateTimeLocalValue } from "@/lib/i18n/format";
import { ActionError, adminAction, idSchema } from "@/server/action";
import { audit, changedFields } from "@/server/audit";
import { invalidate, TAGS } from "@/server/cache";
import { db } from "@/server/db";
import { sanitizeRichText } from "@/server/security/sanitize";
import { resolvePublication, uniqueSlug } from "@/server/services/publishing";
import { albumSchema, categorySchema, eventSchema, newsSchema, noticeSchema, sitePageSchema } from "@/validation/admin/content";

// ───────────────────────── Notices ─────────────────────────

export const saveNotice = adminAction({
  permission: "notices.manage",
  schema: noticeSchema,
  handler: async (input, { user }) => {
    const existing = input.id ? await db.notice.findFirst({ where: { id: input.id, deletedAt: null } }) : null;
    if (input.id && !existing) throw new ActionError("This notice no longer exists.");
    const slug =
      existing && (!input.slug || input.slug === existing.slug)
        ? existing.slug
        : await uniqueSlug(input.slug, input.titleEn, input.titleBn, async (s) => Boolean(await db.notice.findFirst({ where: { slug: s, NOT: { id: input.id ?? "" } } })));
    const publication = resolvePublication(input.status, input.publishAt, existing?.publishedAt);
    const data = {
      titleBn: input.titleBn,
      titleEn: input.titleEn,
      summaryBn: input.summaryBn,
      summaryEn: input.summaryEn,
      bodyBn: sanitizeRichText(input.bodyBn),
      bodyEn: sanitizeRichText(input.bodyEn),
      slug,
      categoryId: input.categoryId,
      status: publication.status,
      publishedAt: publication.publishedAt,
      expiresAt: input.expiresAt ? fromDateTimeLocalValue(input.expiresAt) : null,
      isFeatured: input.isFeatured,
      isPinned: input.isPinned,
      attachmentId: input.attachmentId,
      updatedById: user.id,
    };
    const notice = await db.$transaction(async (tx) => {
      const saved = existing
        ? await tx.notice.update({ where: { id: existing.id }, data })
        : await tx.notice.create({ data: { ...data, createdById: user.id } });
      await tx.noticeImage.deleteMany({ where: { noticeId: saved.id } });
      if (input.imageIds.length) {
        await tx.noticeImage.createMany({ data: input.imageIds.map((mediaId, i) => ({ noticeId: saved.id, mediaId, sortOrder: i })) });
      }
      return saved;
    });
    await audit({
      actor: user,
      action: existing ? "notice.update" : "notice.create",
      entityType: "Notice",
      entityId: notice.id,
      summary: `${existing ? "Updated" : "Created"} notice “${notice.titleEn || notice.titleBn}” (${notice.status})`,
      metadata: existing ? { changed: changedFields(existing, data) } : undefined,
    });
    invalidate(TAGS.notices);
    return { id: notice.id, slug: notice.slug };
  },
});

export const setNoticeStatus = adminAction({
  permission: "notices.manage",
  schema: z.object({ id: z.string().min(1), status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]) }),
  handler: async ({ id, status }, { user }) => {
    const n = await db.notice.findFirst({ where: { id, deletedAt: null } });
    if (!n) throw new ActionError("Notice not found.");
    await db.notice.update({ where: { id }, data: { status, publishedAt: status === "PUBLISHED" ? (n.publishedAt ?? new Date()) : n.publishedAt, updatedById: user.id } });
    await audit({ actor: user, action: status === "PUBLISHED" ? "notice.publish" : "notice.unpublish", entityType: "Notice", entityId: id, summary: `Set notice “${n.titleEn || n.titleBn}” to ${status}` });
    invalidate(TAGS.notices);
  },
});

export const deleteNotice = adminAction({
  permission: "notices.manage",
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    const n = await db.notice.update({ where: { id }, data: { deletedAt: new Date(), status: "ARCHIVED", isFeatured: false, isPinned: false } });
    await audit({ actor: user, action: "notice.delete", entityType: "Notice", entityId: id, summary: `Deleted notice “${n.titleEn || n.titleBn}”` });
    invalidate(TAGS.notices);
  },
});

// ───────────────────────── News ─────────────────────────

export const saveNews = adminAction({
  permission: "news.manage",
  schema: newsSchema,
  handler: async (input, { user }) => {
    const existing = input.id ? await db.newsPost.findFirst({ where: { id: input.id, deletedAt: null } }) : null;
    if (input.id && !existing) throw new ActionError("This post no longer exists.");
    const slug =
      existing && (!input.slug || input.slug === existing.slug)
        ? existing.slug
        : await uniqueSlug(input.slug, input.titleEn, input.titleBn, async (s) => Boolean(await db.newsPost.findFirst({ where: { slug: s, NOT: { id: input.id ?? "" } } })));
    const publication = resolvePublication(input.status, input.publishAt, existing?.publishedAt);
    const data = {
      titleBn: input.titleBn,
      titleEn: input.titleEn,
      excerptBn: input.excerptBn,
      excerptEn: input.excerptEn,
      bodyBn: sanitizeRichText(input.bodyBn),
      bodyEn: sanitizeRichText(input.bodyEn),
      slug,
      categoryId: input.categoryId,
      coverImageId: input.coverImageId,
      status: publication.status,
      publishedAt: publication.publishedAt,
      isFeatured: input.isFeatured,
      updatedById: user.id,
    };
    const post = existing ? await db.newsPost.update({ where: { id: existing.id }, data }) : await db.newsPost.create({ data: { ...data, createdById: user.id } });
    await audit({ actor: user, action: existing ? "news.update" : "news.create", entityType: "NewsPost", entityId: post.id, summary: `${existing ? "Updated" : "Created"} news “${post.titleEn || post.titleBn}” (${post.status})`, metadata: existing ? { changed: changedFields(existing, data) } : undefined });
    invalidate(TAGS.news);
    return { id: post.id };
  },
});

export const deleteNews = adminAction({
  permission: "news.manage",
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    const p = await db.newsPost.update({ where: { id }, data: { deletedAt: new Date(), status: "ARCHIVED" } });
    await audit({ actor: user, action: "news.delete", entityType: "NewsPost", entityId: id, summary: `Deleted news “${p.titleEn || p.titleBn}”` });
    invalidate(TAGS.news);
  },
});

// ───────────────────────── Events ─────────────────────────

export const saveEvent = adminAction({
  permission: "news.manage",
  schema: eventSchema,
  handler: async (input, { user }) => {
    const existing = input.id ? await db.event.findFirst({ where: { id: input.id, deletedAt: null } }) : null;
    if (input.id && !existing) throw new ActionError("This event no longer exists.");
    const slug =
      existing && (!input.slug || input.slug === existing.slug)
        ? existing.slug
        : await uniqueSlug(input.slug, input.titleEn, input.titleBn, async (s) => Boolean(await db.event.findFirst({ where: { slug: s, NOT: { id: input.id ?? "" } } })));
    const publication = resolvePublication(input.status, input.publishAt, existing?.publishedAt);
    const startsAt = fromDateTimeLocalValue(input.startsAt);
    if (!startsAt) throw new ActionError("Invalid start time", { startsAt: "Invalid date and time" });
    const data = {
      titleBn: input.titleBn,
      titleEn: input.titleEn,
      summaryBn: input.summaryBn,
      summaryEn: input.summaryEn,
      descriptionBn: sanitizeRichText(input.descriptionBn),
      descriptionEn: sanitizeRichText(input.descriptionEn),
      slug,
      startsAt,
      endsAt: input.endsAt ? fromDateTimeLocalValue(input.endsAt) : null,
      isAllDay: input.isAllDay,
      venueBn: input.venueBn,
      venueEn: input.venueEn,
      categoryId: input.categoryId,
      coverImageId: input.coverImageId,
      albumId: input.albumId,
      status: publication.status,
      publishedAt: publication.publishedAt,
      isFeatured: input.isFeatured,
      updatedById: user.id,
    };
    const event = existing ? await db.event.update({ where: { id: existing.id }, data }) : await db.event.create({ data: { ...data, createdById: user.id } });
    await audit({ actor: user, action: existing ? "event.update" : "event.create", entityType: "Event", entityId: event.id, summary: `${existing ? "Updated" : "Created"} event “${event.titleEn || event.titleBn}” (${event.status})` });
    invalidate(TAGS.events);
    return { id: event.id };
  },
});

export const deleteEvent = adminAction({
  permission: "news.manage",
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    const e = await db.event.update({ where: { id }, data: { deletedAt: new Date(), status: "ARCHIVED" } });
    await audit({ actor: user, action: "event.delete", entityType: "Event", entityId: id, summary: `Deleted event “${e.titleEn || e.titleBn}”` });
    invalidate(TAGS.events);
  },
});

// ───────────────────────── Gallery ─────────────────────────

export const saveAlbum = adminAction({
  permission: "gallery.manage",
  schema: albumSchema,
  handler: async (input, { user }) => {
    const existing = input.id ? await db.galleryAlbum.findFirst({ where: { id: input.id, deletedAt: null } }) : null;
    if (input.id && !existing) throw new ActionError("This album no longer exists.");
    const slug =
      existing && (!input.slug || input.slug === existing.slug)
        ? existing.slug
        : await uniqueSlug(input.slug, input.titleEn, input.titleBn, async (s) => Boolean(await db.galleryAlbum.findFirst({ where: { slug: s, NOT: { id: input.id ?? "" } } })));
    const publication = resolvePublication(input.status, input.publishAt, existing?.publishedAt);
    const data = {
      titleBn: input.titleBn,
      titleEn: input.titleEn,
      descriptionBn: input.descriptionBn,
      descriptionEn: input.descriptionEn,
      slug,
      categoryId: input.categoryId,
      coverImageId: input.coverImageId,
      eventDate: input.eventDate ? fromDateInputValue(input.eventDate) : null,
      status: publication.status,
      publishedAt: publication.publishedAt,
    };
    const album = existing ? await db.galleryAlbum.update({ where: { id: existing.id }, data }) : await db.galleryAlbum.create({ data: { ...data, createdById: user.id } });
    await audit({ actor: user, action: existing ? "gallery.album.update" : "gallery.album.create", entityType: "GalleryAlbum", entityId: album.id, summary: `${existing ? "Updated" : "Created"} album “${album.titleEn || album.titleBn}”` });
    invalidate(TAGS.gallery, TAGS.events);
    return { id: album.id };
  },
});

export const addAlbumImages = adminAction({
  permission: "gallery.manage",
  schema: z.object({ albumId: z.string().min(1), mediaIds: z.array(z.string().min(1).max(64)).min(1).max(50) }),
  handler: async ({ albumId, mediaIds }, { user }) => {
    const album = await db.galleryAlbum.findFirst({ where: { id: albumId, deletedAt: null } });
    if (!album) throw new ActionError("Album not found.");
    const count = await db.galleryImage.count({ where: { albumId } });
    const assets = await db.mediaAsset.findMany({ where: { id: { in: mediaIds }, kind: "IMAGE", visibility: "PUBLIC" }, select: { id: true } });
    await db.galleryImage.createMany({ data: assets.map((a, i) => ({ albumId, mediaId: a.id, sortOrder: count + i })) });
    await audit({ actor: user, action: "gallery.images.add", entityType: "GalleryAlbum", entityId: albumId, summary: `Added ${assets.length} image(s) to “${album.titleEn || album.titleBn}”` });
    invalidate(TAGS.gallery, TAGS.events);
  },
});

export const updateAlbumImage = adminAction({
  permission: "gallery.manage",
  schema: z.object({ id: z.string().min(1), captionBn: z.string().max(300), captionEn: z.string().max(300), altBn: z.string().max(300), altEn: z.string().max(300) }),
  handler: async ({ id, ...data }) => {
    await db.galleryImage.update({ where: { id }, data });
    invalidate(TAGS.gallery, TAGS.events);
  },
});

export const reorderAlbumImages = adminAction({
  permission: "gallery.manage",
  schema: z.object({ albumId: z.string().min(1), orderedIds: z.array(z.string().min(1)).max(1000) }),
  handler: async ({ albumId, orderedIds }) => {
    await db.$transaction(orderedIds.map((id, i) => db.galleryImage.updateMany({ where: { id, albumId }, data: { sortOrder: i } })));
    invalidate(TAGS.gallery, TAGS.events);
  },
});

export const removeAlbumImage = adminAction({
  permission: "gallery.manage",
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    const img = await db.galleryImage.delete({ where: { id } });
    await audit({ actor: user, action: "gallery.image.remove", entityType: "GalleryAlbum", entityId: img.albumId, summary: "Removed an image from an album" });
    invalidate(TAGS.gallery, TAGS.events);
  },
});

export const deleteAlbum = adminAction({
  permission: "gallery.manage",
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    const a = await db.galleryAlbum.update({ where: { id }, data: { deletedAt: new Date(), status: "ARCHIVED" } });
    await audit({ actor: user, action: "gallery.album.delete", entityType: "GalleryAlbum", entityId: id, summary: `Deleted album “${a.titleEn || a.titleBn}”` });
    invalidate(TAGS.gallery, TAGS.events);
  },
});

// ───────────────────────── Custom pages ─────────────────────────

export const saveSitePage = adminAction({
  permission: "pages.manage",
  schema: sitePageSchema,
  handler: async (input, { user }) => {
    const existing = input.id ? await db.sitePage.findFirst({ where: { id: input.id, deletedAt: null } }) : null;
    if (input.id && !existing) throw new ActionError("This page no longer exists.");
    const slug =
      existing && (!input.slug || input.slug === existing.slug)
        ? existing.slug
        : await uniqueSlug(input.slug, input.titleEn, input.titleBn, async (s) => Boolean(await db.sitePage.findFirst({ where: { slug: s, NOT: { id: input.id ?? "" } } })));
    const publication = resolvePublication(input.status, input.publishAt, existing?.publishedAt);
    const { id: _id, publishAt: _p, ...rest } = input;
    void _id;
    void _p;
    const data = { ...rest, slug, bodyBn: sanitizeRichText(input.bodyBn), bodyEn: sanitizeRichText(input.bodyEn), status: publication.status, publishedAt: publication.publishedAt, updatedById: user.id };
    const page = existing ? await db.sitePage.update({ where: { id: existing.id }, data }) : await db.sitePage.create({ data: { ...data, createdById: user.id } });
    await audit({ actor: user, action: existing ? "page.update" : "page.create", entityType: "SitePage", entityId: page.id, summary: `${existing ? "Updated" : "Created"} page “${page.titleEn || page.titleBn}”` });
    invalidate(TAGS.pages);
    return { id: page.id };
  },
});

export const deleteSitePage = adminAction({
  permission: "pages.manage",
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    const p = await db.sitePage.update({ where: { id }, data: { deletedAt: new Date(), status: "ARCHIVED", showInFooter: false } });
    await audit({ actor: user, action: "page.delete", entityType: "SitePage", entityId: id, summary: `Deleted page “${p.titleEn || p.titleBn}”` });
    invalidate(TAGS.pages);
  },
});

// ───────────────────────── Categories ─────────────────────────

const scopePermission = { NOTICE: "notices.manage", NEWS: "news.manage", EVENT: "news.manage", GALLERY: "gallery.manage" } as const;
const scopeTag = { NOTICE: TAGS.notices, NEWS: TAGS.news, EVENT: TAGS.events, GALLERY: TAGS.gallery } as const;

export const saveCategory = adminAction({
  permission: ["notices.manage", "news.manage", "gallery.manage"],
  schema: categorySchema,
  handler: async (input, { user }) => {
    if (!user.permissions.includes(scopePermission[input.scope])) throw new ActionError("You cannot manage these categories.");
    const slug = await uniqueSlug(input.slug, input.nameEn, input.nameBn, async (s) => Boolean(await db.category.findFirst({ where: { scope: input.scope, slug: s, NOT: { id: input.id ?? "" } } })));
    const data = { scope: input.scope, nameBn: input.nameBn, nameEn: input.nameEn, slug, sortOrder: input.sortOrder };
    const c = input.id ? await db.category.update({ where: { id: input.id }, data }) : await db.category.create({ data });
    await audit({ actor: user, action: input.id ? "category.update" : "category.create", entityType: "Category", entityId: c.id, summary: `${input.id ? "Updated" : "Created"} ${input.scope.toLowerCase()} category “${c.nameEn || c.nameBn}”` });
    invalidate(scopeTag[input.scope]);
    return { id: c.id };
  },
});

export const deleteCategory = adminAction({
  permission: ["notices.manage", "news.manage", "gallery.manage"],
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    const c = await db.category.findUnique({ where: { id } });
    if (!c) throw new ActionError("Category not found.");
    if (!user.permissions.includes(scopePermission[c.scope])) throw new ActionError("You cannot manage these categories.");
    await db.category.delete({ where: { id } });
    await audit({ actor: user, action: "category.delete", entityType: "Category", entityId: id, summary: `Deleted category “${c.nameEn || c.nameBn}” (items keep their content, without a category)` });
    invalidate(scopeTag[c.scope]);
  },
});
