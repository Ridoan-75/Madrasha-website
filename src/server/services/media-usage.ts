import "server-only";
import { db } from "@/server/db";

const USAGE = {
  settingsLogo: true, settingsFavicon: true, settingsOgImage: true, settingsPrincipal: true, homeIntroImage: true, heroSlides: true,
  achievements: true, aboutFounder: true, committeeMembers: true, facilities: true, employees: true, students: true,
  noticeAttachments: true, noticeImages: true, newsCovers: true, eventCovers: true, albumCovers: true, galleryImages: true,
  academicDocuments: true, resultImports: true, resultDocuments: true, admissionPhotos: true, admissionDocuments: true, pageSeoImages: true,
} as const;

export async function mediaUsageCount(id: string): Promise<number> {
  const row = await db.mediaAsset.findUnique({ where: { id }, include: { _count: { select: USAGE } } });
  if (!row) return 0;
  return Object.values(row._count).reduce((a, b) => a + b, 0);
}
