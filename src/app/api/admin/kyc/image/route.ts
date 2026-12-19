import { NextResponse } from "next/server";
import { getSession, hasRole } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase";
import { KYC_BUCKET, isValidKycPath } from "@/lib/kyc";

/**
 * GET /api/admin/kyc/image?path=kyc/{memberId}/{dosya}.jpg
 * Admin/support oturumu ile KYC belgesini imzalı URL'e yönlendirir.
 * Bucket özel (private) olduğu için doğrudan public URL yoktur.
 */

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return err("Oturum bulunamadı.", 401);
  if (!hasRole(session, ["admin", "support"])) return err("Bu görüntüleme için yetkiniz yok.", 403);

  const path = new URL(req.url).searchParams.get("path") ?? "";
  if (!isValidKycPath(path)) return err("Geçersiz belge yolu.", 400);

  const db = createServiceClient();
  if (!db) return err("Sunucu yapılandırması eksik.", 503);

  const { data, error } = await db.storage.from(KYC_BUCKET).createSignedUrl(path, 600);
  if (error || !data?.signedUrl) {
    console.error("[kyc-image] signed url:", error);
    return err("Belge bulunamadı.", 404);
  }

  return NextResponse.redirect(data.signedUrl, 307);
}
