import { NextResponse } from "next/server";
import { getSession, hasRole } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase";

/**
 * POST /api/admin/deneme — Deneme bonusu paneli işlemleri.
 * body: { action: "cancel", grantId }  → bonus_grants.status = forfeited
 */

interface Body {
  action?: "cancel";
  grantId?: string;
}

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return err("Oturum bulunamadı.", 401);
  // Bonus iptali (finansal): yalnızca Süper Admin / Finans
  if (!hasRole(session, ["admin", "finance"])) return err("Bu işlem için yetkiniz yok.", 403);

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return err("Geçersiz istek.");
  }
  if (!body.action || !body.grantId) return err("İşlem veya kayıt kimliği eksik.");

  const db = createServiceClient();
  if (!db) return err("Veritabanı yapılandırması yok.", 503);

  if (body.action === "cancel") {
    const { data: grant, error: gErr } = await db
      .from("bonus_grants")
      .select("id, member_id, status")
      .eq("id", body.grantId)
      .maybeSingle();
    if (gErr) return err(gErr.message, 500);
    if (!grant) return err("Kayıt bulunamadı.", 404);
    if (grant.status === "forfeited") return err("Kayıt zaten iptal edilmiş.", 409);

    const { error } = await db
      .from("bonus_grants")
      .update({ status: "forfeited", updated_at: new Date().toISOString() })
      .eq("id", body.grantId);
    if (error) return err(error.message, 500);

    await db.from("activity_logs").insert({
      team: session.team ?? "Admin",
      operator: session.username,
      action: "deneme.cancel",
      summary: `${session.username} deneme bonusunu iptal etti`,
      target: grant.member_id,
    });

    return NextResponse.json({ ok: true, message: "Deneme bonusu iptal edildi." });
  }

  return err("Geçersiz işlem.");
}
