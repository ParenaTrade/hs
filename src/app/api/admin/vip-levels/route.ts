import { NextResponse } from "next/server";
import { getSession, hasRole } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase";
import { writeError } from "@/lib/write-error";

/**
 * POST /api/admin/vip-levels — VIP seviyesi kaydet (gerçek kayıt).
 * body: { action: "save", id?, name, level, min_points, cashback_pct,
 *         monthly_bonus, withdrawal_limit, support_level, perks[] }
 *
 *vip_levels: code (unique) ← seviye adından üretilir,
 *            sort_order ← seviye no, turnover_threshold ← min puan.
 */

interface Body {
  action?: "save";
  id?: string;
  name?: string;
  level?: number;
  min_points?: number;
  cashback_pct?: number;
  monthly_bonus?: number;
  withdrawal_limit?: number;
  support_level?: string;
  perks?: string[];
}

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

const SUPPORT_LEVELS = ["Standart", "Öncelikli", "VIP Hat", "Kişisel Manager"];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function toCode(name: string): string {
  const map: Record<string, string> = { ı: "i", İ: "i", ğ: "g", Ğ: "g", ü: "u", Ü: "u", ş: "s", Ş: "s", ö: "o", Ö: "o", ç: "c", Ç: "c" };
  return name
    .split("")
    .map((ch) => map[ch] ?? ch)
    .join("")
    .toLocaleUpperCase("tr-TR")
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 24);
}

const num = (v: unknown, d = 0) => (typeof v === "number" && Number.isFinite(v) ? v : d);

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return err("Oturum bulunamadı.", 401);
  if (!hasRole(session, ["admin"])) return err("Bu işlem için yetkiniz yok.", 403);

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return err("Geçersiz istek.");
  }
  if (body.action !== "save") return err("Geçersiz işlem.");

  const name = String(body.name ?? "").trim();
  if (name.length < 2) return err("Seviye adı girin.");

  const level = Math.round(num(body.level, 0));
  if (level < 1) return err("Seviye no 1 veya daha büyük olmalıdır.");

  const minPoints = num(body.min_points);
  if (minPoints < 0) return err("Min puan sıfırdan küçük olamaz.");

  const cashback = num(body.cashback_pct);
  if (cashback < 0 || cashback > 100) return err("Cashback 0–100 arasında olmalıdır.");

  const monthly = num(body.monthly_bonus);
  const wdLimit = num(body.withdrawal_limit);
  if (monthly < 0 || wdLimit < 0) return err("Tutarlar sıfırdan küçük olamaz.");

  const support = String(body.support_level ?? "Standart");
  if (!SUPPORT_LEVELS.includes(support)) return err("Geçersiz destek seviyesi.");

  const perks = (Array.isArray(body.perks) ? body.perks : [])
    .map((p) => String(p).trim())
    .filter(Boolean)
    .slice(0, 20);

  const db = createServiceClient();
  if (!db) return err("Veritabanı yapılandırması yok.", 503);

  const log = (summary: string, target: string) =>
    db.from("activity_logs").insert({
      team: session.team ?? "Admin",
      operator: session.username,
      action: "vip_level.save",
      summary,
      target,
    });

  const payload = {
    name_tr: name,
    sort_order: level,
    turnover_threshold: minPoints,
    cashback_pct: cashback,
    monthly_bonus: monthly,
    withdrawal_limit: wdLimit,
    support_level: support,
    perks,
  };

  if (body.id) {
    if (!UUID_RE.test(body.id)) return err("Geçersiz seviye kimliği.", 400);
    // code kolonu unique — mevcut kodu koru
    const { data, error } = await db
      .from("vip_levels")
      .update(payload)
      .eq("id", body.id)
      .select("id, code")
      .maybeSingle();
    if (error) return writeError(error);
    if (!data) return err("VIP seviyesi bulunamadı.", 404);

    await log(`${session.username} VIP seviyesini güncelledi: ${name} (seviye ${level})`, data.code);
    return NextResponse.json({ ok: true, message: `“${name}” güncellendi.` });
  }

  let code = toCode(name) || `VIP_${level}`;
  const { data, error } = await db
    .from("vip_levels")
    .insert({ ...payload, code })
    .select("id, code")
    .maybeSingle();
  if (error && error.code === "23505") {
    code = `${code}_${Date.now().toString(36).toUpperCase()}`;
    const retry = await db
      .from("vip_levels")
      .insert({ ...payload, code })
      .select("id, code")
      .maybeSingle();
    if (retry.error) return err(retry.error.message, 500);
    await log(`${session.username} yeni VIP seviyesi ekledi: ${name} (seviye ${level})`, retry.data?.code ?? code);
    return NextResponse.json({ ok: true, message: `“${name}” seviyesi eklendi.`, id: retry.data?.id });
  }
  if (error) return writeError(error);
  if (!data) return err("Seviye oluşturulamadı.", 500);

  await log(`${session.username} yeni VIP seviyesi ekledi: ${name} (seviye ${level})`, data.code);
  return NextResponse.json({ ok: true, message: `“${name}” seviyesi eklendi.`, id: data.id });
}
