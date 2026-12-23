"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LOCALE_COOKIE, localeLabels, locales, type Locale } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";

function swapLocale(pathname: string, target: Locale) {
  const parts = pathname.split("/");
  parts[1] = target;
  return parts.join("/") || `/${target}`;
}

type Props = { locale: Locale; label: string; className?: string; tone?: "dark" | "light" };

export function LanguageSwitch(props: Props) {
  return <LanguageSwitchView {...props} pathname={usePathname() ?? `/${props.locale}`} />;
}

export function LanguageSwitchView({ locale, label, className, tone = "dark", pathname }: Props & { pathname: string }) {
  return (
    <nav aria-label={label} className={cn("flex items-center gap-0.5 text-[0.8125rem]", className)}>
      {locales.map((l) => {
        const active = l === locale;
        return (
          <Link
            key={l}
            href={swapLocale(pathname, l)}
            hrefLang={localeLabels[l].htmlLang}
            lang={localeLabels[l].htmlLang}
            aria-current={active ? "true" : undefined}
            onClick={() => {
              document.cookie = `${LOCALE_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
            }}
            className={cn(
              "inline-flex min-h-8 items-center rounded-xs px-2 font-medium transition-colors",
              tone === "dark"
                ? active
                  ? "bg-white/12 text-white"
                  : "text-white/70 hover:text-white"
                : active
                  ? "bg-brand-50 text-brand-800"
                  : "text-sand-600 hover:text-sand-900",
            )}
          >
            {localeLabels[l].native}
          </Link>
        );
      })}
    </nav>
  );
}
