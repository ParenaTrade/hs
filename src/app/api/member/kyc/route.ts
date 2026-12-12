import { NextResponse } from "next/server";
import sharp from "sharp";
import { createServiceClient } from "@/lib/supabase";
import { getCurrentMember } from "@/lib/member-auth";

/**
 * POST /api/member/kyc — kimlik ön/arka yüz görsellerini yükler.
 * FormData: { front: File, back: File }
 *
 * Görseller 1600px genişliğe indirilip JPEG'e çevrilir ve veri URL'i olarak
 * kyc_documents.file_path alanında saklanır (Supabase Storage kurulana kadar).
 * Üye members.verification = 'pending' yapılır; panel onaylar.
 */

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

async function toDataUrl(file: File): Promise<string> {
  const buf = Buffer.from(await file.arrayBuffer());
  const out = await sharp(buf)
    .rotate() // EXIF yönünü uygula
    .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer();
  return `data:image/jpeg;base64,${out.toString("base64")}`;
}

export async function POST(req: Request) {
  const member = await getCurrentMember();
  if (!member) return err("Oturum bulunamadı.", 401);
  if (member.status !== "active") return err("Hesabınız aktif değil.", 403);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return err("Geçersiz istek.");
  }

  const front = form.get("front");
  const back = form.get("back");
  if (!(front instanceof File) || !(back instanceof File)) {
    return err("Kimlik ön ve arka yüzünü yükleyin.");
  }
  for (const f of [front, back]) {
    if (f.size === 0) return err("Boş dosya yüklenemez.");
    if (f.size > MAX_BYTES) return err("Dosya en fazla 5 MB olabilir.");
    if (!ACCEPTED.includes(f.type)) return err("Yalnızca JPG, PNG, WEBP veya HEIC yükleyin.");
  }

  const db = createServiceClient();
  if (!db) return err("Sunucu yapılandırması eksik.", 500);

  let frontUrl: string;
  let backUrl: string;
  try {
    [frontUrl, backUrl] = await Promise.all([toDataUrl(front), toDataUrl(back)]);
  } catch (e) {
    console.error("[kyc] image process:", e);
    return err("Görsel işlenemedi, farklı bir dosya deneyin.", 422);
  }

  // Önceki bekleyen belgeleri kaldır (yeniden yükleme)
  await db
    .from("kyc_documents")
    .delete()
    .eq("member_id", member.id)
    .eq("status", "pending");

  const { error } = await db.from("kyc_documents").insert([
    { member_id: member.id, doc_type: "Kimlik Ön", file_path: frontUrl, status: "pending" },
    { member_id: member.id, doc_type: "Kimlik Arka", file_path: backUrl, status: "pending" },
  ]);

  if (error) {
    console.error("[kyc] insert:", error);
    return err("Belgeler yüklenemedi, tekrar deneyin.", 500);
  }

  await db
    .from("members")
    .update({ verification: "pending" })
    .eq("id", member.id);

  return NextResponse.json({
    ok: true,
    message: "Kimlik belgeleriniz incelemeye alındı. Sonucu panelinizde görebilirsiniz.",
  });
}
