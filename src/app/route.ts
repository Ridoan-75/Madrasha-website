import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { isLocale, LOCALE_COOKIE } from "@/lib/i18n/config";
import { getSiteSettings } from "@/server/queries/site";

/**
 * "/" → "/bn" or "/en". The visitor's previous choice (cookie) wins; otherwise
 * the primary display language chosen by administrators in Settings.
 * Also resolves unprefixed paths forwarded by the proxy (?to=/notices).
 */
export async function GET(request: NextRequest) {
  const store = await cookies();
  const preferred = store.get(LOCALE_COOKIE)?.value;
  const locale = isLocale(preferred) ? preferred : (await getSiteSettings()).defaultLocale;
  const to = request.nextUrl.searchParams.get("to") ?? "";
  const safeTo = to.startsWith("/") && !to.startsWith("//") && !to.includes("\\") ? to : "";
  return NextResponse.redirect(new URL(`/${locale}${safeTo === "/" ? "" : safeTo}`, request.url), 307);
}
