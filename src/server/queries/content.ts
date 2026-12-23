import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { TAGS } from "@/server/cache";
import { sanitizeRichText } from "@/server/security/sanitize";
import { fileDto, imageDto, livePublished } from "./media-dto";

export const PAGE_SIZE = 12;

function searchFilter(q: string | undefined) {
  const term = q?.trim().slice(0, 100);
  if (!term) return {};
  return {
    OR: [
      { titleBn: { contains: term, mode: "insensitive" as const } },
      { titleEn: { contains: term, mode: "insensitive" as const } },
    ],
  };
}

function categoryDto(c: { slug: string; nameBn: string; nameEn: string } | null) {
  return c ? { slug: c.slug, nameBn: c.nameBn, nameEn: c.nameEn } : null;
}

// ───────────────────────── Notices ─────────────────────────

export async function getNoticeCategories() {
  "use cache";
  cacheLife("content");
  cacheTag(TAGS.notices);
  return db.category.findMany({
    where: { scope: "NOTICE" },
    orderBy: { sortOrder: "asc" },
    select: { slug: true, nameBn: true, nameEn: true },
  });
}

export async function listNotices(params: { page?: number; q?: string; category?: string; limit?: number }) {
  "use cache";
  cacheLife("content");
  cacheTag(TAGS.notices);
  const now = new Date();
  const limit = params.limit ?? PAGE_SIZE;
  const page = Math.max(1, params.page ?? 1);
  const where: Prisma.NoticeWhereInput = {
    ...livePublished(now),
    OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    ...(params.category ? { category: { slug: params.category } } : {}),
    ...(params.q ? { AND: [searchFilter(params.q)] } : {}),
  };
  const [total, rows] = await Promise.all([
    db.notice.count({ where }),
    db.notice.findMany({
      where,
      orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
      include: { category: true, attachment: true },
    }),
  ]);
  return {
    total,
    page,
    pageCount: Math.max(1, Math.ceil(total / limit)),
    items: rows.map((n) => ({
      slug: n.slug,
      titleBn: n.titleBn,
      titleEn: n.titleEn,
      summaryBn: n.summaryBn,
      summaryEn: n.summaryEn,
      publishedAt: n.publishedAt!,
      isFeatured: n.isFeatured,
      isPinned: n.isPinned,
      category: categoryDto(n.category),
      hasAttachment: Boolean(fileDto(n.attachment)),
    })),
  };
}

export async function getNotice(slug: string) {
  "use cache";
  cacheLife("content");
  cacheTag(TAGS.notices);
  const n = await db.notice.findFirst({
    where: { slug, ...livePublished() },
    include: { category: true, attachment: true, images: { include: { media: true }, orderBy: { sortOrder: "asc" } } },
  });
  if (!n || (n.expiresAt && n.expiresAt < new Date())) return null;
  return {
    slug: n.slug,
    titleBn: n.titleBn,
    titleEn: n.titleEn,
    summaryBn: n.summaryBn,
    summaryEn: n.summaryEn,
    bodyBn: sanitizeRichText(n.bodyBn),
    bodyEn: sanitizeRichText(n.bodyEn),
    publishedAt: n.publishedAt!,
    updatedAt: n.updatedAt,
    category: categoryDto(n.category),
    attachment: fileDto(n.attachment),
    images: n.images
      .map((i) => ({ image: imageDto(i.media), captionBn: i.captionBn, captionEn: i.captionEn }))
      .filter((i) => i.image !== null),
  };
}

// ───────────────────────── News ─────────────────────────

export async function listNews(params: { page?: number; limit?: number; featuredFirst?: boolean }) {
  "use cache";
  cacheLife("content");
  cacheTag(TAGS.news);
  const limit = params.limit ?? PAGE_SIZE;
  const page = Math.max(1, params.page ?? 1);
  const where = livePublished();
  const [total, rows] = await Promise.all([
    db.newsPost.count({ where }),
    db.newsPost.findMany({
      where,
      orderBy: params.featuredFirst ? [{ isFeatured: "desc" }, { publishedAt: "desc" }] : [{ publishedAt: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
      include: { coverImage: true, category: true },
    }),
  ]);
  return {
    total,
    page,
    pageCount: Math.max(1, Math.ceil(total / limit)),
    items: rows.map((p) => ({
      slug: p.slug,
      titleBn: p.titleBn,
      titleEn: p.titleEn,
      excerptBn: p.excerptBn,
      excerptEn: p.excerptEn,
      publishedAt: p.publishedAt!,
      isFeatured: p.isFeatured,
      cover: imageDto(p.coverImage),
      category: categoryDto(p.category),
    })),
  };
}

export async function getNewsPost(slug: string) {
  "use cache";
  cacheLife("content");
  cacheTag(TAGS.news);
  const p = await db.newsPost.findFirst({ where: { slug, ...livePublished() }, include: { coverImage: true, category: true } });
  if (!p) return null;
  return {
    slug: p.slug,
    titleBn: p.titleBn,
    titleEn: p.titleEn,
    excerptBn: p.excerptBn,
    excerptEn: p.excerptEn,
    bodyBn: sanitizeRichText(p.bodyBn),
    bodyEn: sanitizeRichText(p.bodyEn),
    publishedAt: p.publishedAt!,
    updatedAt: p.updatedAt,
    cover: imageDto(p.coverImage),
    category: categoryDto(p.category),
  };
}

// ───────────────────────── Events ─────────────────────────

function eventDto(e: Prisma.EventGetPayload<{ include: { coverImage: true; category: true } }>) {
  return {
    slug: e.slug,
    titleBn: e.titleBn,
    titleEn: e.titleEn,
    summaryBn: e.summaryBn,
    summaryEn: e.summaryEn,
    startsAt: e.startsAt,
    endsAt: e.endsAt,
    isAllDay: e.isAllDay,
    venueBn: e.venueBn,
    venueEn: e.venueEn,
    isFeatured: e.isFeatured,
    cover: imageDto(e.coverImage),
    category: categoryDto(e.category),
  };
}

export async function listEvents(params: { when: "upcoming" | "past"; page?: number; limit?: number }) {
  "use cache";
  cacheLife("content");
  cacheTag(TAGS.events);
  const now = new Date();
  const limit = params.limit ?? PAGE_SIZE;
  const page = Math.max(1, params.page ?? 1);
  const where: Prisma.EventWhereInput = {
    ...livePublished(now),
    ...(params.when === "upcoming"
      ? { OR: [{ startsAt: { gte: now } }, { endsAt: { gte: now } }] }
      : { startsAt: { lt: now }, OR: [{ endsAt: null }, { endsAt: { lt: now } }] }),
  };
  const [total, rows] = await Promise.all([
    db.event.count({ where }),
    db.event.findMany({
      where,
      orderBy: { startsAt: params.when === "upcoming" ? "asc" : "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: { coverImage: true, category: true },
    }),
  ]);
  return { total, page, pageCount: Math.max(1, Math.ceil(total / limit)), items: rows.map(eventDto) };
}

export async function getEvent(slug: string) {
  "use cache";
  cacheLife("content");
  cacheTag(TAGS.events, TAGS.gallery);
  const e = await db.event.findFirst({
    where: { slug, ...livePublished() },
    include: {
      coverImage: true,
      category: true,
      album: { include: { images: { include: { media: true }, orderBy: { sortOrder: "asc" }, take: 24 } } },
    },
  });
  if (!e) return null;
  const albumLive = e.album && e.album.status === "PUBLISHED" && !e.album.deletedAt;
  return {
    ...eventDto(e),
    descriptionBn: sanitizeRichText(e.descriptionBn),
    descriptionEn: sanitizeRichText(e.descriptionEn),
    album: albumLive
      ? {
          slug: e.album!.slug,
          images: e.album!.images
            .map((i) => ({ image: imageDto(i.media), captionBn: i.captionBn, captionEn: i.captionEn }))
            .filter((i) => i.image !== null),
        }
      : null,
  };
}

// ───────────────────────── Gallery ─────────────────────────

export async function listAlbums(params: { page?: number; limit?: number }) {
  "use cache";
  cacheLife("content");
  cacheTag(TAGS.gallery);
  const limit = params.limit ?? PAGE_SIZE;
  const page = Math.max(1, params.page ?? 1);
  const where = livePublished();
  const [total, rows] = await Promise.all([
    db.galleryAlbum.count({ where }),
    db.galleryAlbum.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { eventDate: "desc" }, { publishedAt: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
      include: {
        coverImage: true,
        category: true,
        images: { take: 1, orderBy: { sortOrder: "asc" }, include: { media: true } },
        _count: { select: { images: true } },
      },
    }),
  ]);
  return {
    total,
    page,
    pageCount: Math.max(1, Math.ceil(total / limit)),
    items: rows.map((a) => ({
      slug: a.slug,
      titleBn: a.titleBn,
      titleEn: a.titleEn,
      eventDate: a.eventDate,
      cover: imageDto(a.coverImage) ?? imageDto(a.images[0]?.media),
      imageCount: a._count.images,
      category: categoryDto(a.category),
    })),
  };
}

export async function getAlbum(slug: string) {
  "use cache";
  cacheLife("content");
  cacheTag(TAGS.gallery);
  const a = await db.galleryAlbum.findFirst({
    where: { slug, ...livePublished() },
    include: { category: true, images: { include: { media: true }, orderBy: { sortOrder: "asc" } } },
  });
  if (!a) return null;
  return {
    slug: a.slug,
    titleBn: a.titleBn,
    titleEn: a.titleEn,
    descriptionBn: a.descriptionBn,
    descriptionEn: a.descriptionEn,
    eventDate: a.eventDate,
    publishedAt: a.publishedAt!,
    category: categoryDto(a.category),
    images: a.images
      .map((i) => ({
        id: i.id,
        image: imageDto(i.media),
        captionBn: i.captionBn,
        captionEn: i.captionEn,
        altBn: i.altBn || i.captionBn,
        altEn: i.altEn || i.captionEn,
      }))
      .filter((i) => i.image !== null),
  };
}

// ───────────────────────── Custom pages ─────────────────────────

export async function getSitePage(slug: string) {
  "use cache";
  cacheLife("content");
  cacheTag(TAGS.pages);
  const p = await db.sitePage.findFirst({ where: { slug, ...livePublished() } });
  if (!p) return null;
  return {
    slug: p.slug,
    titleBn: p.titleBn,
    titleEn: p.titleEn,
    summaryBn: p.summaryBn,
    summaryEn: p.summaryEn,
    bodyBn: sanitizeRichText(p.bodyBn),
    bodyEn: sanitizeRichText(p.bodyEn),
    seoTitleBn: p.seoTitleBn,
    seoTitleEn: p.seoTitleEn,
    seoDescriptionBn: p.seoDescriptionBn,
    seoDescriptionEn: p.seoDescriptionEn,
    updatedAt: p.updatedAt,
  };
}

/** Everything the sitemap needs, in one cached call. */
export async function getSitemapEntries() {
  "use cache";
  cacheLife("content");
  cacheTag(TAGS.notices, TAGS.news, TAGS.events, TAGS.gallery, TAGS.pages);
  const where = livePublished();
  const select = { slug: true, updatedAt: true } as const;
  const [notices, news, events, albums, pages] = await Promise.all([
    db.notice.findMany({ where, select, take: 2000, orderBy: { publishedAt: "desc" } }),
    db.newsPost.findMany({ where, select, take: 2000, orderBy: { publishedAt: "desc" } }),
    db.event.findMany({ where, select, take: 2000, orderBy: { startsAt: "desc" } }),
    db.galleryAlbum.findMany({ where, select, take: 2000 }),
    db.sitePage.findMany({ where, select }),
  ]);
  return { notices, news, events, albums, pages };
}
