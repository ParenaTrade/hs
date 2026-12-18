import { NextResponse } from "next/server";
import { getSession, hasRole } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase";
import { writeError } from "@/lib/write-error";

/**
 * POST /api/admin/game-categories — Oyun kategorisi CRUD (gerçek kayıt).
 * body:
 *   { action: "create", name, kind, icon, sort_order, visible }
 *   { action: "update", id, name?, kind?, icon?, sort_order?, visible? }
 *   { action: "delete", id }
 *
 * Kategori adı değiştirilirse games.category değerleri de taşınır
 * (oyun sayımları tutarlı kalır). Silme yalnızca tanımı kaldırır;
 * oyunlara dokunulmaz.
 */

interface Body {
  action?: "create" | "update" | "delete";
  id?: string;
  name?: string;
  slug?: string;
  kind?: string;
  icon?: string;
  sort_order?: number;
  visible?: boolean;
}

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

const KINDS = ["Casino", "Spor", "Diğer"];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function slugify(name: string): string {
  const map: Record<string, string> = { ı: "i", İ: "i", ğ: "g", Ğ: "g", ü: "u", Ü: "u", ş: "s", Ş: "s", ö: "o", Ö: "o", ç: "c", Ç: "c" };
  return name
    .split("")
    .map((ch) => map[ch] ?? ch)
    .join("")
    .toLocaleLowerCase("tr-TR")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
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

  const readName = async (id: string) => {
    const { data, error } = await db.from("game_categories").select("id, name, slug").eq("id", id).maybeSingle();
    if (error) return { error: writeError(error) as NextResponse };
    if (!data) return { error: err("Kategori bulunamadı.", 404) as NextResponse };
    return { data };
  };

  /* ── Sil ───────────────────────────────────────────────────── */
  if (body.action === "delete") {
    if (!body.id) return err("Kategori kimliği eksik.");
    if (!UUID_RE.test(body.id))
      return err(
        "Bu kategori oyunlardan türetiliyor (kalıcı kayıt yok). 0009 migration'ı uygulandıktan sonra düzenlenebilir.",
        409,
      );
    const found = await readName(body.id);
    if ("error" in found && found.error) return found.error;
    const before = found.data!;

    const { error } = await db.from("game_categories").delete().eq("id", body.id);
    if (error) return writeError(error);

    await log("category.delete", `${session.username} kategoriyi sildi: ${before.name}`, before.slug);
    return NextResponse.json({ ok: true, message: `“${before.name}” kategorisi kaldırıldı.` });
  }

  /* ── Oluştur / Güncelle ────────────────────────────────────── */
  const name = String(body.name ?? "").trim();
  if (name.length < 2) return err("Kategori adı girin.");

  const kind = String(body.kind ?? "Casino");
  if (!KINDS.includes(kind)) return err("Geçersiz kategori türü.");

  const icon = String(body.icon ?? "🎲").trim() || "🎲";
  if (icon.length > 8) return err("Emoji ikonu çok uzun.");
  const sort = Math.round(num(body.sort_order, 100));
  const visible = body.visible !== false;

  // Slug: formdan gelirse doğrulanır, gelmezse addan üretilir
  const rawSlug = String(body.slug ?? "").trim().toLowerCase();
  const slug = rawSlug ? slugify(rawSlug) : slugify(name);
  if (!slug) return err("Geçerli bir slug girin.");
  if (rawSlug && !/^[a-z0-9-]+$/.test(rawSlug))
    return err("Slug yalnızca küçük harf, rakam ve tire içerebilir.");

  if (body.action === "update") {
    if (!body.id) return err("Kategori kimliği eksik.");
    if (!UUID_RE.test(body.id))
      return err(
        "Bu kategori oyunlardan türetiliyor (kalıcı kayıt yok). 0009 migration'ı uygulandıktan sonra düzenlenebilir.",
        409,
      );
    const found = await readName(body.id);
    if ("error" in found && found.error) return found.error;
    const before = found.data!;

    const { data, error } = await db
      .from("game_categories")
      .update({ name, slug, kind, icon, sort_order: sort, visible })
      .eq("id", body.id)
      .select("id, name")
      .maybeSingle();
    if (error) {
      if (error.code === "23505") return err("Bu adda bir kategori zaten var.", 409);
      return writeError(error);
    }
    if (!data) return err("Kategori güncellenemedi.", 500);

    // Ad değiştiyse oyunların kategorisini de taşı
    let moved = 0;
    if (before.name !== name) {
      const r = await db.from("games").update({ category: name }).eq("category", before.name).select("id");
      moved = r.error ? 0 : (r.data ?? []).length;
    }

    await log(
      "category.update",
      `${session.username} kategoriyi güncelledi: ${before.name} → ${name}` +
        (moved ? ` (${moved} oyun taşındı)` : ""),
      data.id,
    );
    return NextResponse.json({
      ok: true,
      message: moved ? `“${name}” güncellendi — ${moved} oyun taşındı.` : `“${name}” güncellendi.`,
    });
  }

  if (body.action !== "create") return err("Geçersiz işlem.");

  const { data, error } = await db
    .from("game_categories")
    .insert({ name, slug, kind, icon, sort_order: sort, visible })
    .select("id, name")
    .maybeSingle();
  if (error) {
    if (error.code === "23505") return err("Bu adda bir kategori zaten var.", 409);
    return writeError(error);
  }
  if (!data) return err("Kategori oluşturulamadı.", 500);

  await log("category.create", `${session.username} yeni kategori ekledi: ${name}`, slug);
  return NextResponse.json({ ok: true, message: `“${name}” kategorisi eklendi.`, id: data.id });
}

function num(v: unknown, d = 0): number {
  return typeof v === "number" && Number.isFinite(v) ? v : d;
}
