"use server";

import { fromDateTimeLocalValue } from "@/lib/i18n/format";
import { toAsciiDigits } from "@/lib/utils";
import { adminAction, idSchema } from "@/server/action";
import { audit, changedFields } from "@/server/audit";
import { invalidate, TAGS } from "@/server/cache";
import { db } from "@/server/db";
import { sanitizeRichText } from "@/server/security/sanitize";
import {
  aboutSchema,
  achievementSchema,
  announcementSchema,
  committeeSchema,
  facilitySchema,
  heroSlideSchema,
  homeContentSchema,
  homeSectionsSchema,
  pageSeoSchema,
  settingsSchema,
  socialLinkSchema,
} from "@/validation/admin/site";

const RICH = /(Message|history|mission|vision|objectives|values|Bio|recognition|infrastructure|introBody)(Bn|En)$/;

function sanitizeRich<T extends Record<string, unknown>>(data: T): T {
  const out: Record<string, unknown> = { ...data };
  for (const [k, v] of Object.entries(out)) if (typeof v === "string" && RICH.test(k)) out[k] = sanitizeRichText(v);
  return out as T;
}

// ───────────────────────── Institution settings ─────────────────────────

export const saveSettings = adminAction({
  permission: "settings.manage",
  schema: settingsSchema,
  handler: async (input, { user }) => {
    const before = await db.institutionSettings.findUnique({ where: { id: "default" } });
    const data = sanitizeRich({ ...input, eiin: toAsciiDigits(input.eiin), updatedById: user.id });
    await db.institutionSettings.upsert({ where: { id: "default" }, update: data, create: { id: "default", ...data } });
    await audit({
      actor: user,
      action: "settings.update",
      entityType: "InstitutionSettings",
      entityId: "default",
      summary: "Updated institution settings",
      metadata: before ? { changed: changedFields(before, data) } : undefined,
    });
    invalidate(TAGS.settings, TAGS.home, TAGS.about, TAGS.seo);
  },
});

export const saveSocialLink = adminAction({
  permission: "settings.manage",
  schema: socialLinkSchema,
  handler: async ({ id, ...data }, { user }) => {
    const row = id ? await db.socialLink.update({ where: { id }, data }) : await db.socialLink.create({ data: { ...data, settingsId: "default" } });
    await audit({ actor: user, action: "settings.social.save", entityType: "SocialLink", entityId: row.id, summary: `Saved ${row.platform} link` });
    invalidate(TAGS.settings);
  },
});

export const deleteSocialLink = adminAction({
  permission: "settings.manage",
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    await db.socialLink.delete({ where: { id } });
    await audit({ actor: user, action: "settings.social.delete", entityType: "SocialLink", entityId: id, summary: "Removed a social link" });
    invalidate(TAGS.settings);
  },
});

// ───────────────────────── Homepage ─────────────────────────

export const saveHomeContent = adminAction({
  permission: "homepage.manage",
  schema: homeContentSchema,
  handler: async (input, { user }) => {
    const data = sanitizeRich({ ...input, updatedById: user.id });
    await db.homeContent.upsert({ where: { id: "default" }, update: data, create: { id: "default", ...data } });
    await audit({ actor: user, action: "homepage.content.update", entityType: "HomeContent", entityId: "default", summary: "Updated homepage content" });
    invalidate(TAGS.home);
  },
});

export const saveHomeSections = adminAction({
  permission: "homepage.manage",
  schema: homeSectionsSchema,
  handler: async ({ sections }, { user }) => {
    await db.$transaction(
      sections.map((s, index) =>
        db.homeSection.upsert({
          where: { key: s.key },
          update: { ...s, sortOrder: index },
          create: { ...s, sortOrder: index },
        }),
      ),
    );
    await audit({ actor: user, action: "homepage.sections.update", entityType: "HomeSection", summary: `Updated homepage section order and visibility (${sections.filter((s) => s.isVisible).length} visible)` });
    invalidate(TAGS.home);
  },
});

export const saveHeroSlide = adminAction({
  permission: "homepage.manage",
  schema: heroSlideSchema,
  handler: async ({ id, ...data }, { user }) => {
    const row = id ? await db.heroSlide.update({ where: { id }, data }) : await db.heroSlide.create({ data });
    await audit({ actor: user, action: id ? "homepage.slide.update" : "homepage.slide.create", entityType: "HeroSlide", entityId: row.id, summary: "Saved a hero slide" });
    invalidate(TAGS.home);
  },
});

export const deleteHeroSlide = adminAction({
  permission: "homepage.manage",
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    await db.heroSlide.delete({ where: { id } });
    await audit({ actor: user, action: "homepage.slide.delete", entityType: "HeroSlide", entityId: id, summary: "Deleted a hero slide" });
    invalidate(TAGS.home);
  },
});

export const saveAnnouncement = adminAction({
  permission: "homepage.manage",
  schema: announcementSchema,
  handler: async ({ id, startsAt, endsAt, ...rest }, { user }) => {
    const data = { ...rest, startsAt: startsAt ? fromDateTimeLocalValue(startsAt) : null, endsAt: endsAt ? fromDateTimeLocalValue(endsAt) : null };
    const row = id ? await db.announcement.update({ where: { id }, data }) : await db.announcement.create({ data });
    await audit({ actor: user, action: id ? "announcement.update" : "announcement.create", entityType: "Announcement", entityId: row.id, summary: `Saved announcement “${(row.textEn || row.textBn).slice(0, 80)}”` });
    invalidate(TAGS.announcements);
  },
});

export const deleteAnnouncement = adminAction({
  permission: "homepage.manage",
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    await db.announcement.delete({ where: { id } });
    await audit({ actor: user, action: "announcement.delete", entityType: "Announcement", entityId: id, summary: "Deleted an announcement" });
    invalidate(TAGS.announcements);
  },
});

export const saveAchievement = adminAction({
  permission: "homepage.manage",
  schema: achievementSchema,
  handler: async ({ id, ...data }, { user }) => {
    const row = id ? await db.achievement.update({ where: { id }, data }) : await db.achievement.create({ data });
    await audit({ actor: user, action: id ? "achievement.update" : "achievement.create", entityType: "Achievement", entityId: row.id, summary: `Saved achievement “${row.titleEn || row.titleBn}”` });
    invalidate(TAGS.achievements);
  },
});

export const deleteAchievement = adminAction({
  permission: "homepage.manage",
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    await db.achievement.delete({ where: { id } });
    await audit({ actor: user, action: "achievement.delete", entityType: "Achievement", entityId: id, summary: "Deleted an achievement" });
    invalidate(TAGS.achievements);
  },
});

// ───────────────────────── About, committee, facilities, SEO ─────────────────────────

export const saveAbout = adminAction({
  permission: "pages.manage",
  schema: aboutSchema,
  handler: async (input, { user }) => {
    const data = sanitizeRich({ ...input, updatedById: user.id });
    await db.aboutContent.upsert({ where: { id: "default" }, update: data, create: { id: "default", ...data } });
    await audit({ actor: user, action: "about.update", entityType: "AboutContent", entityId: "default", summary: "Updated About page content" });
    invalidate(TAGS.about);
  },
});

export const saveCommitteeMember = adminAction({
  permission: "pages.manage",
  schema: committeeSchema,
  handler: async ({ id, ...data }, { user }) => {
    const row = id ? await db.committeeMember.update({ where: { id }, data }) : await db.committeeMember.create({ data });
    await audit({ actor: user, action: id ? "committee.update" : "committee.create", entityType: "CommitteeMember", entityId: row.id, summary: `Saved committee member ${row.nameEn || row.nameBn}` });
    invalidate(TAGS.about);
  },
});

export const deleteCommitteeMember = adminAction({
  permission: "pages.manage",
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    await db.committeeMember.delete({ where: { id } });
    await audit({ actor: user, action: "committee.delete", entityType: "CommitteeMember", entityId: id, summary: "Removed a committee member" });
    invalidate(TAGS.about);
  },
});

export const saveFacility = adminAction({
  permission: "pages.manage",
  schema: facilitySchema,
  handler: async ({ id, ...data }, { user }) => {
    const row = id ? await db.facility.update({ where: { id }, data }) : await db.facility.create({ data });
    await audit({ actor: user, action: id ? "facility.update" : "facility.create", entityType: "Facility", entityId: row.id, summary: `Saved facility ${row.titleEn || row.titleBn}` });
    invalidate(TAGS.about);
  },
});

export const deleteFacility = adminAction({
  permission: "pages.manage",
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    await db.facility.delete({ where: { id } });
    await audit({ actor: user, action: "facility.delete", entityType: "Facility", entityId: id, summary: "Removed a facility" });
    invalidate(TAGS.about);
  },
});

export const savePageSeo = adminAction({
  permission: ["pages.manage", "settings.manage"],
  schema: pageSeoSchema,
  handler: async ({ routeKey, ...data }, { user }) => {
    await db.pageSeo.upsert({ where: { routeKey }, update: data, create: { routeKey, ...data } });
    await audit({ actor: user, action: "seo.update", entityType: "PageSeo", entityId: routeKey, summary: `Updated SEO for ${routeKey}` });
    invalidate(TAGS.seo);
  },
});
