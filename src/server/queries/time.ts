import "server-only";
import { cacheLife } from "next/cache";
import { TIME_ZONE } from "@/lib/i18n/config";

/** Current year in Bangladesh, cached so it can be part of prerendered output. */
export async function getCurrentYear(): Promise<number> {
  "use cache";
  cacheLife("days");
  return Number(new Intl.DateTimeFormat("en", { timeZone: TIME_ZONE, year: "numeric" }).format(new Date()));
}
