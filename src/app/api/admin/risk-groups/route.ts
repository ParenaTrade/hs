import { NextResponse } from "next/server";
import { getSession, hasRole } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase";

/**
 * POST /api/admin/risk-groups — Çoklu hesap grup kararları (kalıcı).
 * body: { action: "confirm" | "reject", groupId }   (groupId: "ip-<deger>" | "fp-<deger>")
 */

interface Body {
  action?: "confirm" | "reject";
  groupId?: string;
}

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return err("Oturum bulunamadı.", 401);
  // Risk limitleri: yalnızca Süper Admin / Canlı Destek
  if (!hasRole(session, ["admin", "support"])) return err("Bu işlem için yetkiniz yok.", 403);

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return err("Geçersiz istek.");
  }
  if (!body.action || !body.groupId) return err("İşlem veya grup kimliği eksik.");
  if (!/^(ip|fp)-.+$/.test(body.groupId)) return err("Geçersiz grup kimliği.");

  const db = createServiceClient();
  if (!db) return err("Veritabanı yapılandırması yok.", 503);

  const decision = body.action === "confirm" ? "confirmed" : "rejected";
  const { error } = await db
    .from("risk_group_decisions")
    .upsert(
      {
        group_id: body.groupId,
        decision,
        decided_by: session.username,
        decided_at: new Date().toISOString(),
      },
      { onConflict: "group_id" },
    );
  if (error) return err(error.message, 500);

  await db.from("activity_logs").insert({
    team: session.team ?? "Admin",
    operator: session.username,
    action: `risk.${body.action}`,
    summary:
      body.action === "confirm"
        ? `${session.username} risk grubunu doğruladı: ${body.groupId}`
        : `${session.username} risk grubunu reddetti: ${body.groupId}`,
    target: body.groupId,
  });

  return NextResponse.json({
    ok: true,
    message:
      body.action === "confirm"
        ? "Grup doğrulandı — eşleşen hesaplar işaretlenecek."
        : "Grup reddedildi.",
  });
}
