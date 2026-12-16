import { NextResponse } from "next/server";
import { randomInt } from "crypto";
import { getSession, hasRole } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase";

/**
 * POST /api/admin/scratch — Kazı kazan işlemleri.
 * body: { action: "grant-ticket", username, prizeKey }
 *   → scratch_tickets'a "manual" kaynaklı bilet üretir.
 * body: { action: "save", config: {active,ticketPrice,dailyLimit}, prizes: [...] }
 *   → scratch_config ayarlarını ve ödül tablosunu kaydeder.
 */

interface PrizePayload {
  id?: string;
  key: string;
  label: string;
  amount: number;
  weight: number;
  color: string;
  grand: boolean;
  active: boolean;
  order: number;
}

interface Body {
  action?: "grant-ticket" | "save";
  username?: string;
  prizeKey?: string;
  config?: { active?: boolean; ticketPrice?: number; dailyLimit?: number };
  prizes?: PrizePayload[];
}

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return err("Oturum bulunamadı.", 401);
  // Kazı kazan içeriği: yalnızca Süper Admin
  if (!hasRole(session, ["admin"])) return err("Bu işlem için yetkiniz yok.", 403);

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return err("Geçersiz istek.");
  }

  const db = createServiceClient();
  if (!db) return err("Veritabanı yapılandırması yok.", 503);

  /* ── Ayarlar + ödül tablosu kaydı ─────────────────────────────── */
  if (body.action === "save") {
    const cfg = body.config ?? {};
    const prizes = Array.isArray(body.prizes) ? body.prizes : [];

    // Ödül doğrulaması — anahtar büyük harf/rakam, tekrarsız, ağırlık toplamı > 0
    const keys = new Set<string>();
    for (const p of prizes) {
      if (!/^[A-Z0-9_]{2,}$/.test(p.key ?? "")) return err(`Geçersiz ödül anahtarı: ${p.key ?? "—"}`);
      if (keys.has(p.key)) return err(`Tekrarlanan ödül anahtarı: ${p.key}`);
      keys.add(p.key);
      if (!p.label?.trim()) return err("Ödül etiketi boş olamaz.");
      if (!/^#[0-9a-fA-F]{6}$/.test(p.color ?? "")) return err(`Geçersiz renk: ${p.color ?? "—"}`);
      if (Number(p.weight) < 0 || Number(p.amount) < 0) return err("Tutar/ağırlık negatif olamaz.");
    }
    if (prizes.length > 0 && prizes.reduce((s, p) => s + Number(p.weight ?? 0), 0) <= 0) {
      return err("Toplam ağırlık 0'dan büyük olmalı.");
    }

    /*── scratch_config: tek satır — varsa güncelle, yoksa ekle ──── */
    const ticketPrice = Math.max(0, Number(cfg.ticketPrice ?? 100));
    const dailyLimit = Math.max(0, Math.round(Number(cfg.dailyLimit ?? 10)));
    const cfgRow = {
      active: Boolean(cfg.active),
      min_deposit: ticketPrice,
      ticket_price: ticketPrice,
      daily_limit: dailyLimit,
      updated_at: new Date().toISOString(),
    };

    const { data: existingCfg, error: cfgGetErr } = await db
      .from("scratch_config")
      .select("id")
      .limit(1)
      .maybeSingle();
    if (cfgGetErr) return err(cfgGetErr.message, 500);

    if (existingCfg) {
      let { error: cfgUpdErr } = await db
        .from("scratch_config")
        .update(cfgRow)
        .eq("id", existingCfg.id);
      // ticket_price / daily_limit kolonları 0005 migration'ından önce yoksa temel alanlarla dene.
      if (cfgUpdErr && /ticket_price|daily_limit/.test(cfgUpdErr.message ?? "")) {
        const { error: retryErr } = await db
          .from("scratch_config")
          .update({ active: cfgRow.active, min_deposit: cfgRow.min_deposit, updated_at: cfgRow.updated_at })
          .eq("id", existingCfg.id);
        cfgUpdErr = retryErr;
      }
      if (cfgUpdErr) return err(cfgUpdErr.message, 500);
    } else {
      let { error: cfgInsErr } = await db.from("scratch_config").insert(cfgRow);
      if (cfgInsErr && /ticket_price|daily_limit/.test(cfgInsErr.message ?? "")) {
        const { error: retryErr } = await db
          .from("scratch_config")
          .insert({ active: cfgRow.active, min_deposit: cfgRow.min_deposit, updated_at: cfgRow.updated_at });
        cfgInsErr = retryErr;
      }
      if (cfgInsErr) return err(cfgInsErr.message, 500);
    }

    /*── Ödüller: mevcut → güncelle, yeni → ekle, çıkarılan → sil ── */
    const { data: dbPrizes, error: listErr } = await db
      .from("scratch_prizes")
      .select("id, prize_key");
    if (listErr) return err(listErr.message, 500);
    const byKey = new Map((dbPrizes ?? []).map((p) => [String(p.prize_key), String(p.id)]));
    const byId = new Map((dbPrizes ?? []).map((p) => [String(p.id), String(p.prize_key)]));

    const seenIds = new Set<string>();
    for (const p of prizes) {
      const row = {
        prize_key: p.key,
        label: p.label.trim(),
        amount: Number(p.amount),
        win_weight: Math.round(Number(p.weight)),
        color: p.color,
        is_grand: Boolean(p.grand),
        active: Boolean(p.active),
        sort_order: Math.round(Number(p.order)),
      };
      const existingId = p.id && byId.has(p.id) ? p.id : byKey.get(p.key);
      if (existingId) {
        seenIds.add(existingId);
        const { error: uErr } = await db.from("scratch_prizes").update(row).eq("id", existingId);
        if (uErr) return err(`“${p.key}” güncellenemedi: ${uErr.message}`, 500);
      } else {
        const { data: ins, error: iErr } = await db.from("scratch_prizes").insert(row).select("id").single();
        if (iErr) return err(`“${p.key}” eklenemedi: ${iErr.message}`, 500);
        seenIds.add(String(ins.id));
      }
    }

    // Listeden çıkarılan ödüller: bilet bağlıysa silinemez → pasife alın, bağlı değilse silinir.
    const removed = (dbPrizes ?? []).filter((p) => !seenIds.has(String(p.id)));
    for (const p of removed) {
      const { data: refs, error: refErr } = await db
        .from("scratch_tickets")
        .select("id")
        .eq("prize_id", p.id)
        .limit(1);
      if (refErr) return err(refErr.message, 500);
      if ((refs ?? []).length > 0) {
        const { error: disErr } = await db
          .from("scratch_prizes")
          .update({ active: false })
          .eq("id", p.id);
        if (disErr) return err(disErr.message, 500);
      } else {
        const { error: delErr } = await db.from("scratch_prizes").delete().eq("id", p.id);
        if (delErr) return err(delErr.message, 500);
      }
    }

    await db.from("activity_logs").insert({
      team: session.team ?? "Admin",
      operator: session.username,
      action: "scratch.save",
      summary: `${session.username} kazı kazan ayarlarını kaydetti (${prizes.length} ödül, aktif: ${cfg.active ? "evet" : "hayır"})`,
      target: session.username,
    });

    return NextResponse.json({
      ok: true,
      message: `Kazı kazan ayarları kaydedildi — ${prizes.length} ödül güncellendi.`,
    });
  }

  if (body.action !== "grant-ticket") return err("Geçersiz işlem.");

  const handle = (body.username ?? "").replace(/^@/, "").trim();
  if (handle.length < 3) return err("Geçerli bir üye kullanıcı adı girin.");

  const { data: member, error: mErr } = await db
    .from("members")
    .select("id, username")
    .ilike("username", handle)
    .maybeSingle();
  if (mErr) return err(mErr.message, 500);
  if (!member) return err(`@${handle} adında üye bulunamadı.`, 404);

  const { data: prize, error: pErr } = await db
    .from("scratch_prizes")
    .select("id, label, prize_key")
    .eq("prize_key", body.prizeKey ?? "")
    .maybeSingle();
  if (pErr) return err(pErr.message, 500);
  if (!prize) return err("Ödül bulunamadı.", 404);

  const serial = `GB-${randomInt(1000000, 9999999)}`;
  const { error: iErr } = await db.from("scratch_tickets").insert({
    serial,
    member_id: member.id,
    prize_id: prize.id,
    status: "pending",
    source: "manual",
  });
  if (iErr) return err(iErr.message, 500);

  await db.from("activity_logs").insert({
    team: session.team ?? "Admin",
    operator: session.username,
    action: "scratch.grant",
    summary: `${session.username} @${member.username} üyesine "${prize.label}" bileti verdi (${serial})`,
    target: member.id,
  });

  return NextResponse.json({
    ok: true,
    message: `@${member.username} üyesine "${prize.label}" bileti verildi (${serial}).`,
    serial,
  });
}
