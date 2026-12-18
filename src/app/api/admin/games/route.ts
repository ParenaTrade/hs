import { NextResponse } from "next/server";
import { getSession, hasRole } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase";
import { writeError } from "@/lib/write-error";

/**
 * POST /api/admin/games — Casino oyunu CRUD (gerçek kayıt).
 * body:
 *   { action: "create", name, provider, category, rtp, status, featured }
 *   { action: "update", id, ...aynı alanlar }
 *   { action: "delete", id }
 * provider: game_providers.name → provider_id; bulunamazsa 409.
 * status: Aktif | Pasif | Bakım  →  active / maintenance kolonları.
 */

interface Body {
  action?: "create" | "update" | "delete";
  id?: string;
  name?: string;
  provider?: string;
  category?: string;
  rtp?: number;
  status?: string;
  featured?: boolean;
}

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

const num = (v: unknown, d = 0) => (typeof v === "number" && Number.isFinite(v) ? v : d);

function toCode(name: string): string {
  const map: Record<string, string> = { ı: "i", İ: "i", ğ: "g", Ğ: "g", ü: "u", Ü: "u", ş: "s", Ş: "s", ö: "o", Ö: "o", ç: "c", Ç: "c" };
  return name
    .split("")
    .map((ch) => map[ch] ?? ch)
    .join("")
    .toLocaleLowerCase("tr-TR")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return err("Oturum bulunamadı.", 401);
  if (!hasRole(session, ["admin", "marketing"])) return err("Bu işlem için yetkiniz yok.", 403);

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return err("Geçersiz istek.");
  }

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

  /* ── Sil ───────────────────────────────────────────────────── */
  if (body.action === "delete") {
    if (!body.id) return err("Oyun kimliği eksik.");
    const { data: before, error: fErr } = await db
      .from("games")
      .select("id, name, code")
      .eq("id", body.id)
      .maybeSingle();
    if (fErr) return err(fErr.message, 500);
    if (!before) return err("Oyun bulunamadı.", 404);

    const { error } = await db.from("games").delete().eq("id", body.id);
    if (error) return writeError(error);

    await log("game.delete", `${session.username} oyunu sildi: ${before.name}`, before.code);
    return NextResponse.json({ ok: true, message: `“${before.name}” silindi.` });
  }

  /* ── Oluştur / Güncelle ────────────────────────────────────── */
  const name = String(body.name ?? "").trim();
  if (name.length < 2) return err("Oyun adı girin.");

  const providerName = String(body.provider ?? "").trim();
  if (!providerName) return err("Sağlayıcı seçin.");

  const { data: provider, error: pErr } = await db
    .from("game_providers")
    .select("id, name")
    .eq("name", providerName)
    .maybeSingle();
  if (pErr) return err(pErr.message, 500);
  if (!provider)
    return err(`“${providerName}” sağlayıcısı kayıtlı değil — önce Oyun Sağlayıcıları sayfasından ekleyin.`, 409);

  const category = String(body.category ?? "").trim();
  if (!category) return err("Kategori seçin.");

  const rtp = num(body.rtp, 96);
  if (rtp < 80 || rtp > 99.9) return err("RTP 80 – 99.9 arasında olmalıdır.");

  const status = String(body.status ?? "Aktif");
  if (!["Aktif", "Pasif", "Bakım"].includes(status)) return err("Geçersiz durum.");

  const payload = {
    name,
    provider_id: provider.id,
    category,
    rtp,
    active: status === "Aktif",
    maintenance: status === "Bakım",
    featured: body.featured === true,
    last_sync_at: new Date().toISOString(),
  };

  if (body.action === "update") {
    if (!body.id) return err("Oyun kimliği eksik.");
    const { data, error } = await db
      .from("games")
      .update(payload)
      .eq("id", body.id)
      .select("id, name, code")
      .maybeSingle();
    if (error) return writeError(error);
    if (!data) return err("Oyun bulunamadı.", 404);

    await log(
      "game.update",
      `${session.username} oyunu güncelledi: ${data.name} (${provider.name}, %${rtp}, ${status})`,
      data.code,
    );
    return NextResponse.json({ ok: true, message: `“${data.name}” güncellendi.` });
  }

  if (body.action !== "create") return err("Geçersiz işlem.");

  let code = toCode(name) || `oyun_${Date.now().toString(36)}`;
  const insertOnce = () =>
    db
      .from("games")
      .insert({ ...payload, code, added_at: new Date().toISOString() })
      .select("id, name, code")
      .maybeSingle();

  let { data, error } = await insertOnce();
  if (error && error.code === "23505") {
    code = `${code}_${Date.now().toString(36)}`;
    ({ data, error } = await insertOnce());
  }
  if (error) return writeError(error);
  if (!data) return err("Oyun oluşturulamadı.", 500);

  await log(
    "game.create",
    `${session.username} yeni oyun ekledi: ${data.name} (${provider.name})`,
    data.code,
  );
  return NextResponse.json({ ok: true, message: `“${data.name}” eklendi.`, id: data.id });
}
