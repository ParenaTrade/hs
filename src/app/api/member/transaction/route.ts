import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import { getCurrentMember } from "@/lib/member-auth";

/**
 * POST /api/member/transaction — oyuncu yatırım / çekim talebi.
 * body: { type: "deposit" | "withdrawal", amount: number, method?: string, iban?: string }
 *
 * Yatırım: tutar bakiyeye EKLENMEZ — talep 'pending' kaydedilir ve admin
 * panelinde Onayla/Reddet ile karara bağlanır (onaylanan tutar bakiyeye işlenir).
 * Yöntem doğrulaması: payment_methods tablosu doluysa yöntem aktif olmalı
 * ve tutar min/max limitleri içinde olmalı.
 * Çekim: KYC doğrulanmış olmalı, tutar bakiyeden düşülür, talep 'pending' kaydedilir.
 */

interface Body {
  type?: "deposit" | "withdrawal";
  amount?: number;
  method?: string;
  iban?: string;
}

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const member = await getCurrentMember();
  if (!member) return err("Oturum bulunamadı.", 401);
  if (member.status !== "active") return err("Hesabınız aktif değil.", 403);

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return err("Geçersiz istek.");
  }

  const amount = Number(body.amount);
  const type = body.type;
  if (type !== "deposit" && type !== "withdrawal") return err("Geçersiz işlem türü.");
  if (!Number.isFinite(amount) || amount <= 0) return err("Geçerli bir tutar girin.");

  const db = createServiceClient();
  if (!db) return err("Sunucu yapılandırması eksik.", 500);

  /* ── Yatırım ──────────────────────────────────────────────── */
  if (type === "deposit") {
    if (amount < 50) return err("Minimum yatırım tutarı ₺50'dir.");
    if (amount > 1_000_000) return err("Tek seferlik maksimum yatırım ₺1.000.000'dir.");

    // Aktif ödeme yöntemleri (Admin > Ödeme Yöntemleri). Tablo doluysa
    // yöntem zorunlu doğrulamadan geçer; boşsa eski değerlerle devam edilir.
    let methodSlug = String(body.method ?? "manual");
    let methodLabel = methodSlug;
    const { data: activeMethods } = await db
      .from("payment_methods")
      .select("slug, label, min_amount, max_amount")
      .eq("active", true);
    const list = activeMethods ?? [];
    if (list.length > 0) {
      const m = list.find((x) => x.slug === body.method);
      if (!m) return err("Seçtiğiniz ödeme yöntemi artık aktif değil. Listeyi yenileyin.", 409);
      const min = Number(m.min_amount ?? 0);
      const max = Number(m.max_amount ?? 0);
      if (min > 0 && amount < min) return err(`Bu yöntem için minimum yatırım ${min} ₺'dir.`);
      if (max > 0 && amount > max) return err(`Bu yöntem için maksimum yatırım ${max} ₺'dir.`);
      methodSlug = m.slug;
      methodLabel = m.label;
    }

    // Yatırım talebi onaya gider: bakiye YATIRIM ONAYINDA eklenir
    // (paneldeki Yatırımlar sayfasında Onayla/Reddet ile karara bağlanır).
    const { error: txnErr } = await db.from("transactions").insert({
      member_id: member.id,
      type: "deposit",
      amount,
      try_amount: amount,
      provider: methodSlug,
      meta: { method: methodSlug, method_label: methodLabel },
      status: "pending",
    });
    if (txnErr) {
      console.error("[txn] deposit insert:", txnErr);
      return err("Yatırım talebi oluşturulamadı, tekrar deneyin.", 500);
    }

    return NextResponse.json({
      ok: true,
      message: `${amount.toLocaleString("tr-TR")} ₺ yatırım talebiniz alındı — incelemeye gönderildi. Onaylanan tutar bakiyenize eklenecek.`,
      balance: Number(member.balance),
    });
  }

  /* ── Çekim ────────────────────────────────────────────────── */
  if (amount < 100) return err("Minimum çekim tutarı ₺100'dür.");
  if (amount > Number(member.balance)) return err("Bakiyeniz yetersiz.");
  if (member.verification !== "verified")
    return err("Çekim için KYC kimlik doğrulamanızı tamamlamalısınız.");
  if (!body.iban || body.iban.trim().length < 10) return err("Geçerli bir IBAN girin.");

  // Bakiyeyi düş (eşzamanlı güncelleme için koşullu güncelleme)
  const { data: updated, error: updErr } = await db
    .from("members")
    .update({ balance: Number(member.balance) - amount })
    .eq("id", member.id)
    .gte("balance", amount)
    .select("balance")
    .single();

  if (updErr || !updated) {
    return err("Bakiye yetersiz veya işlem tamamlanamadı.", 409);
  }

  const { error: txnErr } = await db.from("transactions").insert({
    member_id: member.id,
    type: "withdrawal",
    amount,
    try_amount: amount,
    provider: "bank",
    meta: { iban: body.iban.trim() },
    status: "pending",
  });
  if (txnErr) {
    console.error("[txn] withdrawal insert:", txnErr);
    // Çekim kaydı düşülemediyse bakiyeyi geri al
    await db
      .from("members")
      .update({ balance: Number(updated.balance) + amount })
      .eq("id", member.id);
    return err("Çekim talebi oluşturulamadı, tekrar deneyin.", 500);
  }

  return NextResponse.json({
    ok: true,
    message: `${amount.toLocaleString("tr-TR")} ₺ çekim talebiniz alındı, incelemeye gönderildi.`,
    balance: Number(updated.balance),
  });
}
