import { NextResponse } from "next/server";
import { getSession, hasRole } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase";
import { writeError } from "@/lib/write-error";

/**
 * POST /api/admin/providers — Oyun sağlayıcı işlemleri.
 *   { action: "sync", providerId }                    → yerel katalog sayımı
 *   { action: "create", name, code, category, status, api_url, revenue_share }
 *   { action: "update", id, ...aynı alanlar }
 *   { action: "delete", id }
 *
 * Sağlayıcı/paralı altyapı: yalnızca Süper Admin.
 * status: Aktif | Pasif | Sözleşme Bekliyor → active / contract_pending.
 */

interface Body {
  action?: "sync" | "create" | "update" | "delete";
  id?: string;
  providerId?: string;
  name?: string;
  code?: string;
  category?: string;
  status?: string;
  api_url?: string;
  revenue_share?: number;
}

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

const num = (v: unknown, d = 0) => (typeof v === "number" && Number.isFinite(v) ? v : d);

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return err("Oturum bulunamadı.", 401);
  // Sağlayıcı/paralı altyapı: yalnızca Süper Admin
  if (!hasRole(session, ["admin"])) return err("Bu işlem için yetkiniz yok.", 403);

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return err("Geçersiz istek.");
  }
  if (!body.action) return err("İşlem eksik.");

  const db = createServiceClient();
  if (!db) return err("Veritabanı yapılandırması yok.", 503);

  const log = (action: string, summary: string, target: string) =>
    db.from("activity_logs").insert({
      team: session.team ?? "Admin",
      operator: session.username,
      action,
      summary,
      target,
    });

  /* ── Senkronize et (mevcut davranış) ───────────────────────── */
  if (body.action === "sync") {
    if (!body.providerId) return err("Sağlayıcı kimliği eksik.");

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

    await log(
      "provider.sync",
      `${session.username} ${provider.name} yerel katalogsayımını güncelledi (${count ?? 0} oyun, gerçek sağlayıcı API'si bağlı değil)`,
      body.providerId,
    );

    return NextResponse.json({
      ok: true,
      message: `${provider.name} yerel katalogsayımı güncellendi — ${count ?? 0} oyun. (Gerçek sağlayıcı API'si bağlı değil.)`,
    });
  }

  /* ── Sil ───────────────────────────────────────────────────── */
  if (body.action === "delete") {
    if (!body.id) return err("Sağlayıcı kimliği eksik.");
    const { data: before, error: fErr } = await db
      .from("game_providers")
      .select("id, name")
      .eq("id", body.id)
      .maybeSingle();
    if (fErr) return err(fErr.message, 500);
    if (!before) return err("Sağlayıcı bulunamadı.", 404);

    const { count } = await db
      .from("games")
      .select("id", { count: "exact", head: true })
      .eq("provider_id", body.id);
    if ((count ?? 0) > 0)
      return err(`Bu sağlayıcıya bağlı ${count} oyun var — önce oyunları taşıyın veya silin.`, 409);

    const { error } = await db.from("game_providers").delete().eq("id", body.id);
    if (error) return writeError(error);

    await log("provider.delete", `${session.username} sağlayıcıyı sildi: ${before.name}`, before.id);
    return NextResponse.json({ ok: true, message: `“${before.name}” silindi.` });
  }

  /* ── Oluştur / Güncelle ────────────────────────────────────── */
  const name = String(body.name ?? "").trim();
  if (name.length < 2) return err("Sağlayıcı adı girin.");

  const code = String(body.code ?? "").trim().toUpperCase();
  if (!/^[A-Z0-9_]+$/.test(code)) return err("Kod yalnızca büyük harf, rakam ve alt çizgi içerebilir.");

  const category = String(body.category ?? "").trim();
  if (!category) return err("Kategori seçin.");

  const status = String(body.status ?? "Aktif");
  if (!["Aktif", "Pasif", "Sözleşme Bekliyor"].includes(status)) return err("Geçersiz durum.");

  const api_url = String(body.api_url ?? "").trim();
  if (!/^https?:\/\/.+/.test(api_url)) return err("API adresi http(s) ile başlamalıdır.");

  const revenue_share = num(body.revenue_share);
  if (revenue_share < 0 || revenue_share > 100) return err("Gelir paylaşımı 0–100 arasında olmalıdır.");

  const payload = {
    name,
    slug: code,
    categories: [category],
    active: status !== "Pasif",
    contract_pending: status === "Sözleşme Bekliyor",
    api_url,
    revenue_share,
  };

  if (body.action === "update") {
    if (!body.id) return err("Sağlayıcı kimliği eksik.");
    const { data, error } = await db
      .from("game_providers")
      .update(payload)
      .eq("id", body.id)
      .select("id, name")
      .maybeSingle();
    if (error) {
      if (error.code === "23505") return err("Bu kod veya ad başka sağlayıcıda kayıtlı.", 409);
      return writeError(error);
    }
    if (!data) return err("Sağlayıcı bulunamadı.", 404);

    await log("provider.update", `${session.username} sağlayıcıyı güncelledi: ${data.name} (${status})`, data.id);
    return NextResponse.json({ ok: true, message: `“${data.name}” güncellendi.` });
  }

  if (body.action !== "create") return err("Geçersiz işlem.");

  const { data, error } = await db
    .from("game_providers")
    .insert(payload)
    .select("id, name")
    .maybeSingle();
  if (error) {
    if (error.code === "23505") return err("Bu ad veya kod zaten kayıtlı.", 409);
    return writeError(error);
  }
  if (!data) return err("Sağlayıcı oluşturulamadı.", 500);

  await log("provider.create", `${session.username} yeni sağlayıcı ekledi: ${data.name}`, data.id);
  return NextResponse.json({ ok: true, message: `“${data.name}” eklendi.`, id: data.id });
}
