import { NextResponse } from "next/server";
import { z } from "zod";

import { readJson, jsonError, serverError } from "@/lib/api";
import { getWholesaler, runDriveImportBatch } from "@/lib/catalog-import";
import { DriveClient, DriveError, extractFolderId } from "@/lib/drive";
import { compressImage } from "@/lib/image";
import { requireRole } from "@/lib/session";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export const maxDuration = 60;

const Body = z.object({
  // İlk çağrıda link + onay; "Yeniden tara" ve devam çağrılarında kayıtlı klasör kullanılır.
  link: z.string().trim().max(500).optional(),
  consent: z.boolean().optional(),
  cursor: z.number().int().min(0).default(0),
});

export async function POST(req: Request) {
  const auth = await requireRole(["owner"]);
  if (auth instanceof NextResponse) return auth;

  const parsed = await readJson(req, Body);
  if ("response" in parsed) return parsed.response;
  const { link, consent, cursor } = parsed.data;

  try {
    const db = getSupabaseAdmin();
    const w = await getWholesaler(db);

    let folderId = w.drive_folder_id;
    if (link) {
      if (!consent) {
        return jsonError("Fotoğrafların müşteri kataloğunda gösterilmesini onaylamanız gerekiyor.", 400);
      }
      folderId = extractFolderId(link);
      if (!folderId) throw new DriveError("bad_link");
    }
    if (!folderId) return jsonError("Önce bir Drive klasör linki yapıştırın.", 400);

    const drive = new DriveClient(process.env.GOOGLE_API_KEY);
    const listing = await drive.listFolder(folderId);

    // Klasör erişilebilir çıktıysa kaydet ("Yeniden tara" için).
    if (folderId !== w.drive_folder_id) {
      const { error } = await db.from("wholesalers").update({ drive_folder_id: folderId }).eq("id", w.id);
      if (error) throw new Error(`Klasör kaydedilemedi: ${error.message}`);
    }

    const result = await runDriveImportBatch(
      { db, download: (id) => drive.download(id), compress: compressImage },
      { ...w, drive_folder_id: folderId },
      listing,
      cursor,
    );
    return NextResponse.json({ ...result, folderName: listing.folderName });
  } catch (err) {
    if (err instanceof DriveError) return jsonError(err.message, 400);
    return serverError(err, "İçe aktarma sırasında bir hata oldu. Tekrar deneyin.");
  }
}
