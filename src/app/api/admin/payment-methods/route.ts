import { NextResponse } from "next/server";
import { getSession, hasRole } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase";

/**
 * POST /api/admin/payment-methods — Ödeme Yöntemleri CRUD (gerçek kayıt).
 * body:
 *   { action: "create", label, kind, min_amount, max_amount, fee_pct, fee_fixed, sort_order, active }
 *   { action: "update", id, ...aynı alanlar }
 *   { action: "delete", id }
 * kind: bank | crypto | manual | auto_provider (sayfadaki Türkçe tür de kabul edilir)
 * 403: yalnızca admin / finance
 */

interface Body {
  action?: "create" | "update" | "delete";
  id?: string;
  label?: string;
  kind?: string;
  min_amount?: number;
  max_amount?: number;
  fee_pct?: number;
  fee_fixed?: number;
  sort_order?: number;
  active?: boolean;
}

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

const KIND_VALUES: Record<string, string> = {
  Banka: "bank",
  Kripto: "crypto",
  Cüzdan: "manual",
  Kart: "auto_provider",
  bank: "bank",
  crypto: "crypto",
  manual: "manual",
  auto_provider: "auto_provider",
};

/** Türkçe etiketten ASCII slug üretir (unique değil; çakışmada eklenir). */
function slugify(label: string): string {
  const map: Record<string, string> = {
    ı: "i", İ: "i", ğ: "g", Ğ: "g", ü: "u", Ü: "u", ş: "s", Ş: "s",
    ö: "o", Ö: "o", ç: "c", Ç: "c", â: "a", î: "i", û: "u",
  };
  const s = label
    .split("")
    .map((ch) => map[ch] ?? ch)
    .join("")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 56);
  return s || "yontem";
}

const num = (v: unknown, d = 0) => (typeof v === "number" && Number.isFinite(v) ? v : d);

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return err("Oturum bulunamadı.", 401);
  // Ödeme altyapısı: admin veya finans
  if (!hasRole(session, ["admin", "finance"])) return err("Bu işlem için yetkiniz yok.", 403);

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
    if (!body.id) return err("Yöntem kimliği eksik.");
    const { data: before, error: fErr } = await db
      .from("payment_methods")
      .select("label")
      .eq("id", body.id)
      .maybeSingle();
    if (fErr) return err(fErr.message, 500);
    if (!before) return err("Yöntem bulunamadı.", 404);

    const { error } = await db.from("payment_methods").delete().eq("id", body.id);
    if (error) return err(error.message, 500);

    await log("payment_method.delete", `${session.username} ödeme yöntemini sildi: ${before.label}`, before.label);
    return NextResponse.json({ ok: true, message: `“${before.label}” silindi.` });
  }

  /* ── Oluştur / Güncelle ────────────────────────────────────── */
  const label = String(body.label ?? "").trim();
  if (label.length < 2) return err("Yöntem adı girin.");

  const kind = KIND_VALUES[String(body.kind ?? "")];
  if (!kind) return err("Geçersiz tür.");

  const min = num(body.min_amount);
  const max = num(body.max_amount);
  if (min < 0) return err("Min tutar sıfırdan küçük olamaz.");
  if (max <= 0) return err("Max tutar sıfırdan büyük olmalıdır.");
  if (max <= min) return err("Max tutar min tutardan büyük olmalıdır.");

  const feePct = num(body.fee_pct);
  if (feePct < 0 || feePct > 100) return err("Ücret oranı 0–100 arasında olmalıdır.");
  const feeFixed = num(body.fee_fixed);
  if (feeFixed < 0) return err("Sabit ücret sıfırdan küçük olamaz.");

  const payload = {
    label,
    kind,
    min_amount: min,
    max_amount: max,
    fee_pct: feePct,
    fee_fixed: feeFixed,
    sort_order: Math.round(num(body.sort_order, 100)),
    active: body.active !== false,
  };

  if (body.action === "update") {
    if (!body.id) return err("Yöntem kimliği eksik.");
    const { data, error } = await db
      .from("payment_methods")
      .update(payload)
      .eq("id", body.id)
      .select("id, label")
      .maybeSingle();
    if (error) return err(error.message, 500);
    if (!data) return err("Yöntem bulunamadı.", 404);

    await log(
      "payment_method.update",
      `${session.username} ödeme yöntemini güncelledi: ${data.label} (${payload.active ? "aktif" : "pasif"}, %${feePct}+${feeFixed}₺, ${min}–${max}₺)`,
      data.label,
    );
    return NextResponse.json({ ok: true, message: `“${data.label}” güncellendi.` });
  }

  if (body.action !== "create") return err("Geçersiz işlem.");

  // slug unique — çakışmada zaman damgası eklenir
  let slug = slugify(label);
  let { data, error } = await db
    .from("payment_methods")
    .insert({ ...payload, slug, direction: "deposit" })
    .select("id, label, slug")
    .maybeSingle();
  if (error && error.code === "23505") {
    slug = `${slug}-${Date.now().toString(36)}`;
    const retry = await db
      .from("payment_methods")
      .insert({ ...payload, slug, direction: "deposit" })
      .select("id, label, slug")
      .maybeSingle();
    data = retry.data;
    error = retry.error;
  }
  if (error) return err(error.message, 500);
  if (!data) return err("Yöntem oluşturulamadı.", 500);

  await log(
    "payment_method.create",
    `${session.username} yeni ödeme yöntemi ekledi: ${data.label} (${kind}, ${min}–${max}₺)`,
    data.label,
  );
  return NextResponse.json({ ok: true, message: `“${data.label}” eklendi.`, id: data.id });
}
