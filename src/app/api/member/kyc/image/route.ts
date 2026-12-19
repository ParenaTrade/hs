import { NextResponse } from "next/server";
import { getCurrentMember } from "@/lib/member-auth";
import { createServiceClient } from "@/lib/supabase";
import { KYC_BUCKET, isValidKycPath } from "@/lib/kyc";

/**
 * GET /api/member/kyc/image?path=kyc/{memberId}/{dosya}.jpg
 * Üye oturumu ile kendi belgesini imzalı URL'e yönlendirir.
 * Yalnızca üyenin kendi klasörüne (kyc/{member.id}/) erişilebilir.
 */

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function GET(req: Request) {
  const member = await getCurrentMember();
  if (!member) return err("Oturum bulunamadı.", 401);

  const path = new URL(req.url).searchParams.get("path") ?? "";
  if (!isValidKycPath(path, `kyc/${member.id}/`)) return err("Geçersiz belge yolu.", 400);

  const db = createServiceClient();
  if (!db) return err("Sunucu yapılandırması eksik.", 503);

  const { data, error } = await db.storage.from(KYC_BUCKET).createSignedUrl(path, 600);
  if (error || !data?.signedUrl) {
    console.error("[kyc-image-member] signed url:", error);
    return err("Belge bulunamadı.", 404);
  }

  return NextResponse.redirect(data.signedUrl, 307);
}
