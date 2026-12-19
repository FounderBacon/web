import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { isBeforeLaunch } from "@/lib/landing"

const LOCALES = ["en", "fr"]
const DEFAULT_LOCALE = "en"

const AUTH_ROUTES = ["/dashboard", "/settings", "/profile", "/login"]

function stripLocale(pathname: string): string {
  for (const locale of LOCALES) {
    if (pathname.startsWith(`/${locale}/`)) return pathname.slice(locale.length + 1)
    if (pathname === `/${locale}`) return "/"
  }
  return pathname
}

function hasLocale(pathname: string): boolean {
  return LOCALES.some((locale) => pathname.startsWith(`/${locale}/`) || pathname === `/${locale}`)
}

function isAuthRoute(pathname: string): boolean {
  const clean = stripLocale(pathname)
  return AUTH_ROUTES.some((route) => clean === route || clean.startsWith(`${route}/`))
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Mode landing (avant date de launch) : seuls /en et /fr sont accessibles,
  // tout le reste redirect vers /{DEFAULT_LOCALE}
  if (isBeforeLaunch()) {
    if (LOCALES.some((locale) => pathname === `/${locale}`)) {
      return NextResponse.next()
    }
    return NextResponse.redirect(new URL(`/${DEFAULT_LOCALE}`, request.url))
  }

  if (!hasLocale(pathname)) {
    request.nextUrl.pathname = `/${DEFAULT_LOCALE}${pathname}`
    // Permanente : "/" et les chemins sans langue n'ont qu'une destination, et un
    // 307 (temporaire) laisse Google garder l'ancienne adresse a l'index.
    return NextResponse.redirect(request.nextUrl, 308)
  }

  const authEnabled = process.env.NEXT_PUBLIC_ENABLE_AUTH === "true"

  if (!authEnabled && isAuthRoute(pathname)) {
    const locale = pathname.split("/")[1]
    return NextResponse.redirect(new URL(`/${locale}`, request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|icon|apple-icon|svg|card|image|bg_plan.jpg|opengraph_image.png|manifest.webmanifest|robots.txt|sitemap.xml).*)"],
}
