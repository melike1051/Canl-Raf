import { NextResponse, type NextRequest } from "next/server";

import { SESSION_COOKIE, roleAllows, verifySessionToken, type Role } from "@/lib/session-token";

// Korunan sayfalar. API route'ları kendi içinde requireRole ile ayrıca korunur.
const PROTECTED: { prefix: string; roles: Role[]; loginRole: Role }[] = [
  { prefix: "/panel", roles: ["owner"], loginRole: "owner" },
  { prefix: "/calisan", roles: ["staff", "owner"], loginRole: "staff" },
  { prefix: "/sahne", roles: ["owner"], loginRole: "owner" },
];

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const rule = PROTECTED.find(
    (r) => pathname === r.prefix || pathname.startsWith(`${r.prefix}/`),
  );
  if (!rule) return NextResponse.next();

  const session = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (session && roleAllows(session.role, rule.roles)) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = "/giris";
  url.search = "";
  url.searchParams.set("rol", rule.loginRole);
  url.searchParams.set("sonra", pathname + search);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/panel/:path*", "/calisan/:path*", "/sahne/:path*"],
};
