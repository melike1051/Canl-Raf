import "server-only";

import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import {
  SESSION_COOKIE,
  roleAllows,
  verifySessionToken,
  type Role,
  type SessionPayload,
} from "@/lib/session-token";

/** Route handler ve server component'lerde geçerli oturumu döner (yoksa null). */
export async function getSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  return verifySessionToken(store.get(SESSION_COOKIE)?.value);
}

/**
 * Route handler'larda kullanım:
 *   const auth = await requireRole(["owner"]);
 *   if (auth instanceof NextResponse) return auth;
 */
export async function requireRole(
  roles: Role[],
): Promise<SessionPayload | NextResponse> {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Giriş yapmanız gerekiyor." }, { status: 401 });
  }
  if (!roleAllows(session.role, roles)) {
    return NextResponse.json({ error: "Bu işlem için yetkiniz yok." }, { status: 403 });
  }
  return session;
}
