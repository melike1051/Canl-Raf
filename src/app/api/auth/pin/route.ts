import { timingSafeEqual } from "node:crypto";

import { NextResponse, type NextRequest } from "next/server";

import {
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  createSessionToken,
  type Role,
} from "@/lib/session-token";

// Basit kaba kuvvet koruması (demo): IP başına dakikada 5 yanlış deneme.
const WINDOW_MS = 60_000;
const MAX_FAILURES = 5;
const failures = new Map<string, { count: number; resetAt: number }>();

function clientIp(req: NextRequest): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

function isLocked(ip: string): boolean {
  const entry = failures.get(ip);
  if (!entry) return false;
  if (entry.resetAt < Date.now()) {
    failures.delete(ip);
    return false;
  }
  return entry.count >= MAX_FAILURES;
}

function recordFailure(ip: string) {
  const now = Date.now();
  const entry = failures.get(ip);
  if (!entry || entry.resetAt < now) {
    failures.set(ip, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function pinMatches(input: string, expected: string): boolean {
  const a = Buffer.from(input);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  const ip = clientIp(req);
  if (isLocked(ip)) {
    return NextResponse.json(
      { error: "Çok fazla yanlış deneme. Bir dakika sonra tekrar deneyin." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz istek." }, { status: 400 });
  }

  const { role, pin } = (body ?? {}) as { role?: unknown; pin?: unknown };
  if ((role !== "owner" && role !== "staff") || typeof pin !== "string" || !/^\d{4}$/.test(pin)) {
    return NextResponse.json({ error: "Geçersiz istek." }, { status: 400 });
  }

  const expected = role === "owner" ? process.env.OWNER_PIN : process.env.STAFF_PIN;
  if (!expected || !/^\d{4}$/.test(expected)) {
    return NextResponse.json(
      { error: "Sunucuda PIN ayarlanmamış (OWNER_PIN / STAFF_PIN)." },
      { status: 500 },
    );
  }

  if (!pinMatches(pin, expected)) {
    recordFailure(ip);
    return NextResponse.json({ error: "PIN yanlış." }, { status: 401 });
  }

  failures.delete(ip);
  const token = await createSessionToken(role as Role);
  const res = NextResponse.json({ ok: true, role });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
  return res;
}
