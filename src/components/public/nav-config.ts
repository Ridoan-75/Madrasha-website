import type { Dictionary } from "@/lib/i18n";

export type NavItem = { label: string; href: string; description?: string };
export type NavGroup = { label: string; href?: string; children?: NavItem[] };

export function buildNavigation(t: Dictionary): NavGroup[] {
  return [
    { label: t.nav.home, href: "/" },
    {
      label: t.nav.about,
      children: [
        { label: t.nav.aboutOverview, href: "/about" },
        { label: t.nav.committee, href: "/about#committee" },
        { label: t.nav.infrastructure, href: "/about#infrastructure" },
      ],
    },
    {
      label: t.nav.academics,
      children: [
        { label: t.nav.programs, href: "/academics" },
        { label: t.nav.routine, href: "/academics/routine" },
        { label: t.nav.calendar, href: "/academics/calendar" },
        { label: t.nav.documents, href: "/academics/documents" },
      ],
    },
    { label: t.nav.teachers, href: "/teachers" },
    { label: t.nav.notices, href: "/notices" },
    {
      label: t.nav.newsEvents,
      children: [
        { label: t.nav.news, href: "/news" },
        { label: t.nav.events, href: "/events" },
        { label: t.nav.gallery, href: "/gallery" },
      ],
    },
    { label: t.nav.admission, href: "/admission" },
    { label: t.nav.results, href: "/results" },
    { label: t.nav.contact, href: "/contact" },
  ];
}
