import { NextResponse } from "next/server";

import { serverError } from "@/lib/api";
import { getWholesaler } from "@/lib/catalog-import";
import { requireRole } from "@/lib/session";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

/** Katalog sekmesinin özeti: ürün sayıları ve bağlı Drive klasörü. */
export async function GET() {
  const auth = await requireRole(["owner"]);
  if (auth instanceof NextResponse) return auth;

  try {
    const db = getSupabaseAdmin();
    const w = await getWholesaler(db);
    const { data, error } = await db
      .from("products")
      .select("source, is_active")
      .eq("wholesaler_id", w.id);
    if (error) throw error;

    const active = (data ?? []).filter((p) => p.is_active);
    return NextResponse.json({
      slug: w.slug,
      name: w.name,
      activeCount: active.length,
      inactiveCount: (data ?? []).length - active.length,
      bySource: {
        drive: active.filter((p) => p.source === "drive").length,
        upload: active.filter((p) => p.source === "upload").length,
        seed: active.filter((p) => p.source === "seed").length,
      },
      driveFolderId: w.drive_folder_id,
      driveFolderUrl: w.drive_folder_id
        ? `https://drive.google.com/drive/folders/${w.drive_folder_id}`
        : null,
    });
  } catch (err) {
    return serverError(err);
  }
}
