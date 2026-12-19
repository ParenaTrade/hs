import { NextResponse } from "next/server";
import sharp from "sharp";
import { createServiceClient } from "@/lib/supabase";
import { getCurrentMember } from "@/lib/member-auth";
import { KYC_BUCKET, kycImageUrl } from "@/lib/kyc";

/**
 * /api/member/kyc — kimlik ön/arka yüz belgeleri.
 *
 * POST: FormData { front: File, back: File }
 *   Görseller 1600px'e indirilip JPEG'e çevrilir ve Supabase Storage
 *   `kyc_images` kovasına kyc/{memberId}/{ts}-front|back.jpg olarak
 *   yüklenir; kyc_documents.file_path alanı storage yolunu tutar.
 *   Üye members.verification = 'pending' yapılır; admin panel onaylar.
 *
 * GET: Üyenin kendi belgeleri (önizleme URL'i ile birlikte).
 */

const MAX_FILE = 4 * 1024 * 1024; // 4 MB — tek dosya
const MAX_TOTAL = 4 * 1024 * 1024; // 4 MB — istek toplamı (Vercel sınırı 4.5 MB)
const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

async function toJpeg(file: File): Promise<Buffer> {
  const buf = Buffer.from(await file.arrayBuffer());
  return sharp(buf)
    .rotate() // EXIF yönünü uygula
    .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer();
}

/** Kendi belgelerini listele (panel önizlemesi için). */
export async function GET() {
  const member = await getCurrentMember();
  if (!member) return err("Oturum bulunamadı.", 401);

  const db = createServiceClient();
  if (!db) return err("Sunucu yapılandırması eksik.", 500);

  const { data, error } = await db
    .from("kyc_documents")
    .select("id, doc_type, file_path, status, reject_reason, created_at")
    .eq("member_id", member.id)
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) {
    console.error("[kyc] list:", error);
    return err("Belgeler okunamadı, tekrar deneyin.", 500);
  }

  const docs = (data ?? []).map((d) => ({
    id: d.id,
    doc_type: d.doc_type,
    file_path: String(d.file_path ?? ""),
    status: d.status,
    reject_reason: d.reject_reason,
    created_at: d.created_at,
    url: kycImageUrl(String(d.file_path ?? ""), "/api/member/kyc/image"),
  }));

  return NextResponse.json({ docs });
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
  let total = 0;
  for (const f of [front, back]) {
    if (f.size === 0) return err("Boş dosya yüklenemez.");
    if (f.size > MAX_FILE) return err("Her dosya en fazla 4 MB olabilir.");
    if (!ACCEPTED.includes(f.type)) return err("Yalnızca JPG, PNG, WEBP veya HEIC yükleyin.");
    total += f.size;
  }
  if (total > MAX_TOTAL) return err("Toplam dosya boyutu en fazla 4 MB olabilir.");

  const db = createServiceClient();
  if (!db) return err("Sunucu yapılandırması eksik.", 500);

  /* ── Görselleri işle ve storage'a yükle ─────────────────────────── */
  const stamp = Date.now();
  const frontPath = `kyc/${member.id}/${stamp}-front.jpg`;
  const backPath = `kyc/${member.id}/${stamp}-back.jpg`;
  const uploaded: string[] = [];

  try {
    const [frontBuf, backBuf] = await Promise.all([toJpeg(front), toJpeg(back)]);
    const upFront = await db.storage
      .from(KYC_BUCKET)
      .upload(frontPath, frontBuf, { contentType: "image/jpeg", upsert: false });
    if (upFront.error) throw upFront.error;
    uploaded.push(frontPath);

    const upBack = await db.storage
      .from(KYC_BUCKET)
      .upload(backPath, backBuf, { contentType: "image/jpeg", upsert: false });
    if (upBack.error) throw upBack.error;
    uploaded.push(backPath);
  } catch (e) {
    if (uploaded.length > 0) {
      await db.storage.from(KYC_BUCKET).remove(uploaded).catch(() => undefined);
    }
    console.error("[kyc] storage upload:", e);
    const msg = String((e as { message?: string })?.message ?? "");
    if (/bucket|not found|404/i.test(msg)) {
      return err(
        "Depolama alanı (kyc_images) bulunamadı — 0010_kyc_storage.sql migration'ını Supabase SQL Editor'de çalıştırın.",
        500,
      );
    }
    return err("Görsel işlenemedi veya yüklenemedi, farklı bir dosya deneyin.", 422);
  }

  /* ── Önceki bekleyen belgeleri kaldır (yeniden yükleme) ─────────── */
  await db
    .from("kyc_documents")
    .delete()
    .eq("member_id", member.id)
    .eq("status", "pending");

  const { error } = await db.from("kyc_documents").insert([
    { member_id: member.id, doc_type: "Kimlik Ön", file_path: frontPath, status: "pending" },
    { member_id: member.id, doc_type: "Kimlik Arka", file_path: backPath, status: "pending" },
  ]);

  if (error) {
    console.error("[kyc] insert:", error);
    await db.storage.from(KYC_BUCKET).remove(uploaded).catch(() => undefined);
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
