import "server-only";
import { lang } from "next/root-params";
import { fallbackLocale, isLocale, type Locale } from "./config";
import { getDictionary } from "./index";

/** Current locale from the [lang] root segment (Server Components only). */
export async function getLocale(): Promise<Locale> {
  const value = await lang();
  return isLocale(value) ? value : fallbackLocale;
}

export async function getI18n() {
  const locale = await getLocale();
  return { locale, t: getDictionary(locale) };
}
