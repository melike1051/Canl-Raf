import "server-only";

import { NextResponse } from "next/server";
import { z } from "zod";

import { jsonError } from "./api";
import { loadPanelContext } from "./panel-data";
import { requireRole } from "./session";
import { resolveStaff } from "./staff-data";
import { getSupabaseAdmin } from "./supabase-admin";

/**
 * Çalışan route'ları için: staff (ya da owner) çerezi + geçerli staff_id.
 * Dönen `staff` sunucuda bulunur; adı ve şubesi istemciye güvenilmeden kullanılır.
 */
export async function withStaff(staffId: unknown) {
  const auth = await requireRole(["staff", "owner"]);
  if (auth instanceof NextResponse) return { response: auth } as const;
  const id = z.uuid().safeParse(staffId);
  if (!id.success) return { response: jsonError("Önce kim olduğunuzu seçin.", 400) } as const;
  const db = getSupabaseAdmin();
  const ctx = await loadPanelContext(db);
  const staff = await resolveStaff(db, ctx, id.data);
  if (!staff) return { response: jsonError("Çalışan bulunamadı. Listeden tekrar seçin.", 404) } as const;
  return { db, ctx, staff } as const;
}
