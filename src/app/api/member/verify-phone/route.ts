import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import { generateSmsCode, normalizePhone, setMemberSession } from "@/lib/member-auth";
import { rateLimit } from "@/lib/rate-limit";

/**
 * POST /api/member/verify-phone — 3. adım: SMS doğrulama kodunu kontrol eder,
 * üyeyi `phone_verified=true` yapar ve oturum açar.
 * Body: { phone, code, memberId? }
 *
 * Aynı uç nokta `action: "resend"` ile kodu yeniden üretir.
 * Korumalar: yeniden gönderimde 60 sn ara + 10/10 dk sınır,
 * doğrulamada 15 deneme / 15 dk sınır (kod kaba kuvveti).
 */

interface Body {
  phone?: string;
  code?: string;
  memberId?: string;
  action?: "verify" | "resend";
}

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  let body: Body;
  try {
    body = await req.json();
  } catch {
    return err("Geçersiz istek.");
  }

  const phone = normalizePhone(body.phone ?? "");
  if (!/^05\d{9}$/.test(phone)) return err("Geçerli bir cep telefonu girin.");

  const db = createServiceClient();
  if (!db) return err("Sunucu yapılandırması eksik.", 500);

  // Telefona bağlı üyeyi bul
  const { data: member } = await db
    .from("members")
    .select("id, username, status, phone_verified")
    .eq("phone", phone)
    .maybeSingle();

  if (!member) return err("Bu telefon numarasına ait üyelik bulunamadı.", 404);
  if (member.status !== "active") return err("Hesabınız askıya alınmış.", 403);

  /* ── Yeniden gönder ───────────────────────────────────────────── */
  if (body.action === "resend") {
    // Aralık + toplam sınır (SMS bombing koruması)
    if (!rateLimit(`sms-resend:${phone}`, 10, 10 * 60 * 1000)) {
      return err("Çok fazla kod istendi. 10 dakika sonra tekrar deneyin.", 429);
    }
    const { data: latest } = await db
      .from("verification_codes")
      .select("created_at")
      .eq("contact", phone)
      .eq("purpose", "phone_verify")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (latest) {
      const waitMs = 60_000 - (Date.now() - new Date(latest.created_at).getTime());
      if (waitMs > 0) {
        return err(`Yeni kod için ${Math.ceil(waitMs / 1000)} saniye bekleyin.`, 429);
      }
    }

    const code = generateSmsCode();
    const { error } = await db.from("verification_codes").insert({
      member_id: member.id,
      contact: phone,
      code,
      purpose: "phone_verify",
      used: false,
      expires_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
    });
    if (error) return err("Kod gönderilemedi, tekrar deneyin.", 500);
    return NextResponse.json({ ok: true, devCode: code, expiresIn: 300 });
  }

  /* ── Kodu doğrula ─────────────────────────────────────────────── */
  // Kaba kuvvet sınırı: telefon başına 15 deneme / 15 dakika
  if (!rateLimit(`sms-verify:${phone}`, 15, 15 * 60 * 1000)) {
    return err("Çok fazla hatalı deneme. 15 dakika sonra tekrar deneyin.", 429);
  }

  const code = (body.code ?? "").replace(/\D/g, "");
  if (code.length !== 6) return err("6 haneli doğrulama kodunu girin.");

  const { data: row } = await db
    .from("verification_codes")
    .select("id, code, used, expires_at, member_id")
    .eq("contact", phone)
    .eq("purpose", "phone_verify")
    .eq("used", false)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!row) return err("Doğrulama kodu bulunamadı. Yeni kod isteyin.", 404);
  if (row.code !== code) return err("Doğrulama kodu hatalı.");
  if (new Date(row.expires_at).getTime() < Date.now())
    return err("Doğrulama kodunun süresi doldu. Yeni kod isteyin.", 410);

  // Kodu kullanıldı işaretle
  await db.from("verification_codes").update({ used: true }).eq("id", row.id);

  // Üyeyi doğrula
  const { error: updErr } = await db
    .from("members")
    .update({
      phone_verified: true,
      phone_verified_at: new Date().toISOString(),
      verification: "pending", // KYC belgeleri panelden yüklenecek
      is_online: true,
      last_login_at: new Date().toISOString(),
    })
    .eq("id", member.id);

  if (updErr) return err("Hesap güncellenemedi, tekrar deneyin.", 500);

  // Aktivasyon kaydı (activity_logs operatör aksiyonları içindir; üye kaydı buraya değil)
  await db.from("activity_logs").insert({
    team: "Admin",
    operator: "system",
    action: "member.phone_verified",
    summary: `${member.username} telefonunu doğruladı`,
    target: member.username,
  });

  // Oturum aç
  await setMemberSession({
    sub: member.id,
    username: member.username,
    exp: Date.now() + 30 * 24 * 60 * 60 * 1000,
  });

  return NextResponse.json({ ok: true, username: member.username, next: "panel" });
}
