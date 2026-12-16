import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase";
import { base32Encode, verifyTotp } from "@/lib/totp";

/**
 * POST /api/admin/security — Güvenlik (2FA) sayfası işlemlerinin backend'i.
 * body: { action: "close-session" | "close-all" | "totp-verify", id?, keepId?, code? }
 * 401: operatör oturumu yok.
 */

interface Body {
  action?: "totp-setup" | "close-session" | "close-all" | "totp-verify";
  id?: string;
  keepId?: string;
  code?: string;
}

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return err("Oturum bulunamadı.", 401);

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return err("Geçersiz istek.");
  }

  const db = createServiceClient();
  if (!db) return err("Sunucu yapılandırması eksik.", 500);

  const nowIso = () => new Date().toISOString();

  /* ── Tek oturum kapat ────────────────────────────────────────── */
  if (body.action === "close-session") {
    if (!body.id) return err("Oturum seçilmedi.");
    const { error } = await db
      .from("operator_sessions")
      .update({ revoked_at: nowIso() })
      .eq("id", body.id)
      .eq("operator_id", session.sub)
      .is("revoked_at", null);
    if (error) return err("Oturum kapatılamadı.", 500);

    await db.from("activity_logs").insert({
      team: session.team ?? "Admin",
      operator_id: session.sub,
      operator: session.username,
      action: "operator.session_revoked",
      summary: `${session.username} bir oturumu kapattı`,
      target: session.username,
    });

    return NextResponse.json({ ok: true, message: "Oturum kapatıldı." });
  }

  /* ── Diğer tüm oturumları kapat ──────────────────────────────── */
  if (body.action === "close-all") {
    let query = db
      .from("operator_sessions")
      .update({ revoked_at: nowIso() })
      .eq("operator_id", session.sub)
      .is("revoked_at", null);
    if (body.keepId) query = query.neq("id", body.keepId);
    const { error } = await query;
    if (error) return err("Oturumlar kapatılamadı.", 500);

    await db.from("activity_logs").insert({
      team: session.team ?? "Admin",
      operator_id: session.sub,
      operator: session.username,
      action: "operator.sessions_revoked",
      summary: `${session.username} diğer tüm oturumları kapattı`,
      target: session.username,
    });

    return NextResponse.json({ ok: true, message: "Diğer tüm oturumlar kapatıldı." });
  }

  /* ── 2FA anahtarı üret (kurulum) ─────────────────────────────── */
  if (body.action === "totp-setup") {
    const { data: op } = await db
      .from("operators")
      .select("totp_secret, totp_enabled")
      .eq("id", session.sub)
      .maybeSingle();

    // Anahtar zaten varsa yeniden üretme (doğrulama ikiye bölünmesin).
    let secret = String(op?.totp_secret ?? "");
    if (!secret) {
      secret = base32Encode(randomBytes(20));
      const { error } = await db
        .from("operators")
        .update({ totp_secret: secret })
        .eq("id", session.sub);
      if (error) return err("2FA anahtarı oluşturulamadı.", 500);
    }

    return NextResponse.json({
      ok: true,
      secret,
      enabled: Boolean(op?.totp_enabled),
      otpauth: `otpauth://totp/${encodeURIComponent(session.username)}?secret=${secret}&issuer=Heraklesbet`,
    });
  }

  /* ── 2FA doğrula ve etkinleştir ──────────────────────────────── */
  if (body.action === "totp-verify") {
    const code = (body.code ?? "").replace(/\D/g, "");
    if (code.length !== 6) return err("6 haneli doğrulama kodu girin.");

    const { data: op } = await db
      .from("operators")
      .select("id, totp_secret")
      .eq("id", session.sub)
      .maybeSingle();
    if (!op?.totp_secret) return err("2FA anahtarı bulunamadı. Önce kurulum yapın.", 404);
    if (!verifyTotp(String(op.totp_secret), code)) return err("Doğrulama kodu hatalı.");

    const { error } = await db
      .from("operators")
      .update({ totp_enabled: true })
      .eq("id", session.sub);
    if (error) return err("2FA etkinleştirilemedi.", 500);

    await db.from("activity_logs").insert({
      team: session.team ?? "Admin",
      operator_id: session.sub,
      operator: session.username,
      action: "operator.totp_enabled",
      summary: `${session.username} 2FA'yı etkinleştirdi`,
      target: session.username,
    });

    return NextResponse.json({ ok: true, message: "İki faktörlü doğrulama etkinleştirildi." });
  }

  return err("Geçersiz işlem.");
}
