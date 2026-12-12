import { NextResponse } from "next/server";

import { SESSION_COOKIE, SESSION_TTL_SECONDS, createSessionToken } from "@/lib/session-token";

// Demo girişi: şifre/PIN istemeden toptancı (owner) oturumu açar.
// Kapatmak için DEMO_LOGIN=off ayarlayın.
export async function POST() {
  if (process.env.DEMO_LOGIN === "off") {
    return NextResponse.json({ error: "Demo girişi kapalı." }, { status: 403 });
  }
  const token = await createSessionToken("owner");
  const res = NextResponse.json({ ok: true, role: "owner" });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
  return res;
}
