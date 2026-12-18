import { NextResponse } from "next/server";
import { getSession, hasRole } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase";

/**
 * POST /api/admin/risk-alerts — Risk & Dolandırıcılık kararı (kalıcı).
 * body: { action: "review" | "close", alertId }
 *
 * Uyarı kimlikleri türetilmiş olduğu için sabit değildir (fp-…, ip-…,
 * login-…, wd-…, kyc-…) → risk_alert_decisions tablosuna yazılır
 * (0009). Çoklu hesap kararları risk_group_decisions'da kalır.
 */

interface Body {
  action?: "review" | "close";
  alertId?: string;
}

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

const ID_RE = /^(fp|ip|login|wd|kyc|risk)-[A-Za-z0-9_.:-]{1,120}$/;

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return err("Oturum bulunamadı.", 401);
  if (!hasRole(session, ["admin", "support", "finance"]))
    return err("Bu işlem için yetkiniz yok.", 403);

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return err("Geçersiz istek.");
  }
  if (!body.action || !body.alertId) return err("İşlem veya uyarı kimliği eksik.");
  if (!ID_RE.test(body.alertId)) return err("Geçersiz uyarı kimliği.");

  const db = createServiceClient();
  if (!db) return err("Veritabanı yapılandırması yok.", 503);

  const decision = body.action === "review" ? "reviewing" : "closed";
  const { error } = await db.from("risk_alert_decisions").upsert(
    {
      alert_id: body.alertId,
      decision,
      decided_by: session.username,
      decided_at: new Date().toISOString(),
    },
    { onConflict: "alert_id" },
  );
  if (error) {
    // Tablo henüz yoksa (0009 uygulanmadı) açıklayıcı mesaj dön
    if (String(error.code ?? "") === "42P01" || String(error.message ?? "").includes("risk_alert_decisions"))
      return err(
        "Karar tablosu hazır değil — 0009_admin_module_writes.sql migration'ını Supabase SQL Editor'de çalıştırın.",
        503,
      );
    return err(error.message, 500);
  }

  await db.from("activity_logs").insert({
    team: session.team ?? "Admin",
    operator: session.username,
    action: `risk.${body.action}`,
    summary:
      body.action === "review"
        ? `${session.username} risk uyarısını incelemeye aldı: ${body.alertId}`
        : `${session.username} risk uyarısını kapattı: ${body.alertId}`,
    target: body.alertId,
  });

  return NextResponse.json({
    ok: true,
    message:
      body.action === "review"
        ? "Uyarı incelenmeye alındı."
        : "Uyarı kapatıldı ve kayda alındı.",
  });
}
