import { NextResponse, type NextRequest } from "next/server";

const LOCALES = ["bn", "en"];
const ADMIN_SESSION_COOKIES = ["__Host-madrasa_session", "madrasa_session"];

/**
 * Runs before routing:
 *  • Unprefixed public paths (e.g. /notices) go through "/" which picks the
 *    visitor's language (cookie) or the institution's default language.
 *  • Admin pages without a session cookie are sent to the sign-in page. This
 *    is only an optimisation — every admin page, action and route handler
 *    verifies the session and permissions on the server.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    const isPublicAdminPath = pathname === "/admin/login";
    const hasSession = ADMIN_SESSION_COOKIES.some((name) => request.cookies.has(name));
    if (!isPublicAdminPath && !hasSession) {
      return NextResponse.redirect(new URL("/admin/login", request.url));
    }
    return NextResponse.next();
  }

  const first = pathname.split("/")[1] ?? "";
  if (pathname !== "/" && !LOCALES.includes(first)) {
    const url = new URL("/", request.url);
    url.searchParams.set("to", `${pathname}${search}`);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    // Everything except API routes, media, Next internals and static files.
    "/((?!api|media|_next|images|favicon\.ico|robots\.txt|sitemap\.xml|manifest\.webmanifest|.*\.[a-zA-Z0-9]{2,5}$).*)",
  ],
};
