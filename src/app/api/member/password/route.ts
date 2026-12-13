import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import {
  generateSmsCode,
  getCurrentMember,
  hashMemberPassword,
  verifyMemberPassword,
} from "@/lib/member-auth";

/**
 * POST /api/member/password — oyuncu şifre değiştirme.
 *
 * action: "send-code" → kayıtlı telefona 6 haneli SMS doğrulama kodu üretir
 *                        (verification_codes, purpose = "password_change").
 * action: "change"     → { currentPassword, newPassword, code } doğrular,
 *                        şifreyi günceller ve kodu kullanılmış yapar.
 *
 * Not: SMS sağlayıcısı bağlı değilse kod yanıtta `devCode` olarak döner
 * (verify-phone ile aynı davranış) — canlı gönderim eklendiğinde kaldırılır.
 */

interface Body {
  action?: "send-code" | "change";
  currentPassword?: string;
  newPassword?: string;
  code?: string;
}

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });
const PURPOSE = "password_change";

export async function POST(req: Request) {
  const member = await getCurrentMember();
  if (!member) return err("Oturum bulunamadı.", 401);

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return err("Geçersiz istek.");
  }

  const db = createServiceClient();
  if (!db) return err("Sunucu yapılandırması eksik.", 500);

  const phone = (member.phone ?? "").trim();
  if (!phone) return err("Kayıtlı telefonunuz yok. Şifre değişikliği için telefonunuzu tanımlayın.", 400);

  /* ── 1) Doğrulama kodu gönder ─────────────────────────────────── */
  if (body.action === "send-code") {
    // 60 saniyede bir kod
    const { data: recent } = await db
      .from("verification_codes")
      .select("id, created_at")
      .eq("contact", phone)
      .eq("purpose", PURPOSE)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (recent && Date.now() - new Date(recent.created_at).getTime() < 60_000) {
      return err("Kod zaten gönderildi. Lütfen 1 dakika bekleyin.", 429);
    }

    const code = generateSmsCode();
    const { error } = await db.from("verification_codes").insert({
      member_id: member.id,
      contact: phone,
      code,
      purpose: PURPOSE,
      used: false,
      expires_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
    });
    if (error) {
      console.error("[password] code insert:", error);
      return err("Kod gönderilemedi, tekrar deneyin.", 500);
    }

    return NextResponse.json({
      ok: true,
      message: `Doğrulama kodu ${maskPhone(phone)} numarasına gönderildi.`,
      expiresIn: 300,
      devCode: code,
    });
  }

  /* ── 2) Şifreyi değiştir ──────────────────────────────────────── */
  if (body.action === "change") {
    const current = body.currentPassword ?? "";
    const next = body.newPassword ?? "";
    const code = (body.code ?? "").replace(/\D/g, "");

    if (!current) return err("Mevcut şifrenizi girin.");
    if (next.length < 8) return err("Yeni şifre en az 8 karakter olmalı.");
    if (next.length > 72) return err("Yeni şifre en fazla 72 karakter olabilir.");
    if (next === current) return err("Yeni şifre mevcut şifrenizle aynı olamaz.");
    if (code.length !== 6) return err("6 haneli doğrulama kodunu girin.");

    if (!verifyMemberPassword(current, member.password_hash)) {
      return err("Mevcut şifreniz hatalı.", 401);
    }

    const { data: row } = await db
      .from("verification_codes")
      .select("id, code, used, expires_at")
      .eq("contact", phone)
      .eq("purpose", PURPOSE)
      .eq("used", false)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!row) return err("Doğrulama kodu bulunamadı. Kod isteyin.", 404);
    if (row.code !== code) return err("Doğrulama kodu hatalı.");
    if (new Date(row.expires_at).getTime() < Date.now())
      return err("Doğrulama kodunun süresi doldu. Yeni kod isteyin.", 410);

    const { error: updErr } = await db
      .from("members")
      .update({ password_hash: hashMemberPassword(next) })
      .eq("id", member.id);
    if (updErr) {
      console.error("[password] update:", updErr);
      return err("Şifre değiştirilemedi, tekrar deneyin.", 500);
    }

    await db.from("verification_codes").update({ used: true }).eq("id", row.id);

    await db.from("activity_logs").insert({
      team: "Admin",
      operator: "system",
      action: "member.password_changed",
      summary: `${member.username} şifresini değiştirdi`,
      target: member.username,
    });

    return NextResponse.json({ ok: true, message: "Şifreniz başarıyla değiştirildi." });
  }

  return err("Geçersiz işlem.");
}

function maskPhone(p: string) {
  const d = p.replace(/\D/g, "");
  return d.length >= 7 ? `${d.slice(0, 5)}*** ${d.slice(-2)}` : p;
}
