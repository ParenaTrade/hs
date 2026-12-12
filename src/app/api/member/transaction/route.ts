import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import { getCurrentMember } from "@/lib/member-auth";

/**
 * POST /api/member/transaction — oyuncu yatırım / çekim talebi.
 * body: { type: "deposit" | "withdrawal", amount: number, method?: string, iban?: string }
 *
 * Yatırım: tutar bakiyeye eklenir (demo/otomatik onay).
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

    const { data: updated, error } = await db
      .from("members")
      .update({ balance: Number(member.balance) + amount })
      .eq("id", member.id)
      .select("balance")
      .single();

    if (error) {
      console.error("[txn] deposit update:", error);
      return err("Yatırım işlenemedi, tekrar deneyin.", 500);
    }

    const { error: txnErr } = await db.from("transactions").insert({
      member_id: member.id,
      type: "deposit",
      amount,
      try_amount: amount,
      provider: body.method ?? "manual",
      meta: { method: body.method ?? "manual" },
      status: "completed",
    });
    if (txnErr) console.error("[txn] deposit insert:", txnErr);

    return NextResponse.json({
      ok: true,
      message: `${amount.toLocaleString("tr-TR")} ₺ yatırımınız bakiyenize eklendi.`,
      balance: Number(updated?.balance ?? member.balance),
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
