import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase";

/**
 * POST /api/admin/providers — Oyun sağlayıcı işlemleri.
 * body: { action: "sync", providerId } → last_sync_at güncellenir, oyun sayısı raporlanır.
 */

interface Body {
  action?: "sync";
  providerId?: string;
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
  if (body.action !== "sync" || !body.providerId) return err("İşlem veya sağlayıcı kimliği eksik.");

  const db = createServiceClient();
  if (!db) return err("Veritabanı yapılandırması yok.", 503);

  const { data: provider, error: pErr } = await db
    .from("game_providers")
    .select("id, name")
    .eq("id", body.providerId)
    .maybeSingle();
  if (pErr) return err(pErr.message, 500);
  if (!provider) return err("Sağlayıcı bulunamadı.", 404);

  const now = new Date().toISOString();
  const { error: uErr } = await db
    .from("game_providers")
    .update({ last_sync_at: now })
    .eq("id", body.providerId);
  if (uErr) return err(uErr.message, 500);

  const { count } = await db
    .from("games")
    .select("id", { count: "exact", head: true })
    .eq("provider_id", body.providerId);

  await db.from("activity_logs").insert({
    team: session.team ?? "Admin",
    operator: session.username,
    action: "provider.sync",
    summary: `${session.username} ${provider.name} sağlayıcısını senkronize etti (${count ?? 0} oyun)`,
    target: body.providerId,
  });

  return NextResponse.json({
    ok: true,
    message: `${provider.name} senkronize edildi — ${count ?? 0} oyun güncellendi.`,
  });
}
