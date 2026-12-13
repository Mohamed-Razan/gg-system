import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_NAME, verifySessionToken } from "@/lib/session";

export async function middleware(req: NextRequest) {
  const ok = await verifySessionToken(req.cookies.get(COOKIE_NAME)?.value);
  const isLogin = req.nextUrl.pathname === "/login";
  if (!ok && !isLogin) return NextResponse.redirect(new URL("/login", req.url));
  if (ok && isLogin) return NextResponse.redirect(new URL("/", req.url));
  return NextResponse.next();
}

export const config = {
  // Static assets (logo, icons, images) must stay public so the login page and image optimizer can load them.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.jpg|.*\\.(?:jpg|jpeg|png|svg|ico|webp)$).*)"],
};
