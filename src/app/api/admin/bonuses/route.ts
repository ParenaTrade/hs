import { NextResponse } from "next/server";
import { getSession, hasRole } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase";
import { writeError } from "@/lib/write-error";

/**
 * POST /api/admin/bonuses — Promosyon / bonus CRUD (gerçek kayıt).
 * body:
 *   { action: "create", name, type, value, max_amount, min_deposit, wagering, starts_at, ends_at }
 *   { action: "update", id, ...aynı alanlar, active? }
 *   { action: "toggle", id }            → active ↔ pasif
 *   { action: "delete", id }
 *
 * type: Hoş Geldin | Yatırım | Yüzde | Kayıp | Manuel | Deneme → promotions.type enum
 * Değerler bonus_rule / casino_turnover metnine gömülür (okuma katmanı parse eder).
 */

interface Body {
  action?: "create" | "update" | "toggle" | "delete";
  id?: string;
  name?: string;
  type?: string;
  value?: number;
  max_amount?: number;
  min_deposit?: number;
  wagering?: number;
  starts_at?: string;
  ends_at?: string;
  active?: boolean;
}

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** Sayfa etiketi → promotions.type (enum). */
const PROMO_TYPES: Record<string, string> = {
  "Hoş Geldin": "welcome",
  Yatırım: "deposit",
  Yüzde: "threshold",
  Kayıp: "loss",
  Manuel: "manual",
  Deneme: "trial",
};

const num = (v: unknown, d = 0) => (typeof v === "number" && Number.isFinite(v) ? v : d);

function toCode(name: string): string {
  const map: Record<string, string> = { ı: "i", İ: "i", ğ: "g", Ğ: "g", ü: "u", Ü: "u", ş: "s", Ş: "s", ö: "o", Ö: "o", ç: "c", Ç: "c" };
  return name
    .split("")
    .map((ch) => map[ch] ?? ch)
    .join("")
    .toLocaleLowerCase("tr-TR")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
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
    if (!body.id) return err("Bonus kimliği eksik.");
    const { data: before, error: fErr } = await db
      .from("promotions")
      .select("id, name, code")
      .eq("id", body.id)
      .maybeSingle();
    if (fErr) return err(fErr.message, 500);
    if (!before) return err("Bonus bulunamadı.", 404);

    const { count } = await db
      .from("bonus_grants")
      .select("id", { count: "exact", head: true })
      .eq("promotion_id", body.id);
    if ((count ?? 0) > 0)
      return err("Bu bonus üyelere verilmiş — silinemez, pasife alınabilir.", 409);

    const { error } = await db.from("promotions").delete().eq("id", body.id);
    if (error) return writeError(error);

    await log("bonus.delete", `${session.username} bonusu sildi: ${before.name}`, before.code);
    return NextResponse.json({ ok: true, message: `“${before.name}” silindi.` });
  }

  /* ── Aktif / pasif değiştir ────────────────────────────────── */
  if (body.action === "toggle") {
    if (!body.id) return err("Bonus kimliği eksik.");
    const { data: before, error: fErr } = await db
      .from("promotions")
      .select("id, name, code, active")
      .eq("id", body.id)
      .maybeSingle();
    if (fErr) return err(fErr.message, 500);
    if (!before) return err("Bonus bulunamadı.", 404);

    const next = !before.active;
    const { error } = await db
      .from("promotions")
      .update({ active: next })
      .eq("id", body.id);
    if (error) return writeError(error);

    await log(
      "bonus.toggle",
      `${session.username} bonusu ${next ? "aktifleştirdi" : "pasifleştirdi"}: ${before.name}`,
      before.code,
    );
    return NextResponse.json({
      ok: true,
      message: `“${before.name}” artık ${next ? "aktif" : "pasif"}.`,
    });
  }

  /* ── Oluştur / Güncelle ────────────────────────────────────── */
  const name = String(body.name ?? "").trim();
  if (name.length < 2) return err("Bonus adı girin.");

  const type = PROMO_TYPES[String(body.type ?? "")];
  if (!type) return err("Geçersiz bonus tipi.");

  const value = num(body.value);
  if (value < 1 || value > 100) return err("Bonus oranı 1–100 arasında olmalıdır.");

  const maxAmount = num(body.max_amount);
  const minDeposit = num(body.min_deposit);
  const wagering = num(body.wagering);
  if (maxAmount < 0 || minDeposit < 0) return err("Tutarlar sıfırdan küçük olamaz.");
  if (wagering < 1 || wagering > 100) return err("Çevrim 1–100 arasında olmalıdır.");

  const startsAt = body.starts_at ? new Date(body.starts_at) : null;
  const endsAt = body.ends_at ? new Date(body.ends_at) : null;
  if (!startsAt || Number.isNaN(startsAt.getTime())) return err("Başlangıç tarihi zorunlu.");
  if (!endsAt || Number.isNaN(endsAt.getTime())) return err("Bitiş tarihi zorunlu.");
  if (endsAt.getTime() <= startsAt.getTime())
    return err("Bitiş tarihi başlangıçtan sonra olmalıdır.");

  const payload = {
    name,
    type,
    bonus_rule: `%${value} (max ₺${maxAmount.toLocaleString("tr-TR")})`,
    casino_turnover: `${wagering}x Bonus`,
    min_deposit: minDeposit,
    max_bonus: maxAmount,
    starts_at: startsAt.toISOString(),
    ends_at: endsAt.toISOString(),
  };

  if (body.action === "update") {
    if (!body.id) return err("Bonus kimliği eksik.");
    const patch: Record<string, unknown> = { ...payload };
    if (typeof body.active === "boolean") patch.active = body.active;

    const { data, error } = await db
      .from("promotions")
      .update(patch)
      .eq("id", body.id)
      .select("id, name, code")
      .maybeSingle();
    if (error) return writeError(error);
    if (!data) return err("Bonus bulunamadı.", 404);

    await log(
      "bonus.update",
      `${session.username} bonusu güncelledi: ${data.name} (%${value}, max ${maxAmount}₺, ${wagering}x çevrim)`,
      data.code,
    );
    return NextResponse.json({ ok: true, message: `“${data.name}” güncellendi.` });
  }

  if (body.action !== "create") return err("Geçersiz işlem.");

  let code = toCode(name) || `bonus-${Date.now().toString(36)}`;
  const insertOnce = () =>
    db
      .from("promotions")
      .insert({ ...payload, code })
      .select("id, name, code")
      .maybeSingle();

  let { data, error } = await insertOnce();
  if (error && error.code === "23505") {
    code = `${code}-${Date.now().toString(36)}`;
    ({ data, error } = await insertOnce());
  }
  if (error) return writeError(error);
  if (!data) return err("Bonus oluşturulamadı.", 500);

  await log(
    "bonus.create",
    `${session.username} yeni bonus tanımladı: ${data.name} (%${value}, max ${maxAmount}₺)`,
    data.code,
  );
  return NextResponse.json({ ok: true, message: `“${data.name}” tanımlandı.`, id: data.id });
}
