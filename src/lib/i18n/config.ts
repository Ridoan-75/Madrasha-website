export const locales = ["bn", "en"] as const;
export type Locale = (typeof locales)[number];
export const fallbackLocale: Locale = "bn";
export const LOCALE_COOKIE = "madrasa_locale";
export const TIME_ZONE = "Asia/Dhaka";

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (locales as readonly string[]).includes(value);
}

export const localeLabels: Record<Locale, { native: string; short: string; htmlLang: string; intl: string }> = {
  bn: { native: "বাংলা", short: "বাং", htmlLang: "bn", intl: "bn-BD" },
  en: { native: "English", short: "EN", htmlLang: "en", intl: "en-GB" },
};

/** Choose the value for a locale, falling back to the other language when empty. */
export function pick(locale: Locale, bn: string | null | undefined, en: string | null | undefined): string {
  const primary = locale === "bn" ? bn : en;
  const secondary = locale === "bn" ? en : bn;
  return (primary && primary.trim()) || (secondary && secondary.trim()) || "";
}

type Bilingual<K extends string> = { [P in `${K}Bn` | `${K}En`]: string | null | undefined };

/** pickField(locale, notice, "title") → notice.titleBn / notice.titleEn */
export function pickField<K extends string>(locale: Locale, obj: Bilingual<K>, key: K): string {
  const record = obj as Record<string, string | null | undefined>;
  return pick(locale, record[`${key}Bn`], record[`${key}En`]);
}

/** Prefix an app path with the locale segment. */
export function localePath(locale: Locale, path = "/"): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  return clean === "/" ? `/${locale}` : `/${locale}${clean}`;
}
