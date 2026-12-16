import { NextResponse } from "next/server";
import { getSession, hasRole } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase";

/**
 * POST /api/admin/referral-claims — Referans talebi kararları.
 * body: { action: "approve" | "reject", claimId }  veya  { action: "bulk-approve" }
 * Onay: status=paid + paid_at + üyenin bakiyesine aktar + transactions(bonus_grant)
 * Red  : status=reset
 */

interface Body {
  action?: "approve" | "reject" | "bulk-approve";
  claimId?: string;
}

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return err("Oturum bulunamadı.", 401);
  // Referans kazanç onayı (finansal): yalnızca Süper Admin / Finans
  if (!hasRole(session, ["admin", "finance"])) return err("Bu işlem için yetkiniz yok.", 403);

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return err("Geçersiz istek.");
  }

  const db = createServiceClient();
  if (!db) return err("Veritabanı yapılandırması yok.", 503);

  /* ── Toplu onay (bekleyen tüm talepler) ───────────────────── */
  if (body.action === "bulk-approve") {
    const { data: pending, error: lErr } = await db
      .from("referral_claims")
      .select("id, member_id, amount")
      .eq("status", "requested")
      .limit(1000);
    if (lErr) return err(lErr.message, 500);
    if (!pending || pending.length === 0) return err("Bekleyen talep yok.", 409);

    const now = new Date().toISOString();
    let total = 0;
    for (const c of pending) {
      const amount = Number(c.amount);
      const { data: mem } = await db
        .from("members")
        .select("balance")
        .eq("id", c.member_id)
        .maybeSingle();
      const { error: uErr } = await db
        .from("referral_claims")
        .update({ status: "paid", paid_at: now })
        .eq("id", c.id);
      if (uErr) return err(uErr.message, 500);
      if (mem) {
        const { error: bErr } = await db
          .from("members")
          .update({ balance: Number(mem.balance) + amount, updated_at: now })
          .eq("id", c.member_id);
        if (bErr) return err(bErr.message, 500);
        await db.from("transactions").insert({
          member_id: c.member_id,
          type: "bonus_grant",
          status: "approved",
          amount,
          try_amount: amount,
          provider: "manual",
          meta: { reason: "Referans ödemesi (toplu)", claim_id: c.id, by: session.username },
          decided_at: now,
        });
      }
      total += amount;
    }

    await db.from("activity_logs").insert({
      team: session.team ?? "Admin",
      operator: session.username,
      action: "referral.bulk-approve",
      summary: `${session.username} ${pending.length} referans talebini toplu onayladı (${total.toLocaleString("tr-TR")} ₺)`,
    });

    return NextResponse.json({
      ok: true,
      message: `${pending.length} ödeme gönderim kuyruğuna alındı — toplam ${total.toLocaleString("tr-TR")} ₺.`,
    });
  }

  if (!body.action || !body.claimId) return err("İşlem veya talep kimliği eksik.");

  const { data: claim, error: cErr } = await db
    .from("referral_claims")
    .select("id, member_id, amount, status")
    .eq("id", body.claimId)
    .maybeSingle();
  if (cErr) return err(cErr.message, 500);
  if (!claim) return err("Talep bulunamadı.", 404);
  if (claim.status !== "requested") return err("Bu talep zaten karara bağlanmış.", 409);

  const now = new Date().toISOString();

  if (body.action === "approve") {
    const amount = Number(claim.amount);
    const { data: mem } = await db
      .from("members")
      .select("balance, username")
      .eq("id", claim.member_id)
      .maybeSingle();

    const { error: uErr } = await db
      .from("referral_claims")
      .update({ status: "paid", paid_at: now })
      .eq("id", claim.id);
    if (uErr) return err(uErr.message, 500);

    if (mem) {
      const next = Number(mem.balance) + amount;
      const { error: bErr } = await db
        .from("members")
        .update({ balance: next, updated_at: now })
        .eq("id", claim.member_id);
      if (bErr) return err(bErr.message, 500);

      await db.from("transactions").insert({
        member_id: claim.member_id,
        type: "bonus_grant",
        status: "approved",
        amount,
        try_amount: amount,
        provider: "manual",
        meta: { reason: "Referans ödemesi", claim_id: claim.id, by: session.username },
        decided_at: now,
      });
    }

    await db.from("activity_logs").insert({
      team: session.team ?? "Admin",
      operator: session.username,
      action: "referral.approve",
      summary: `${session.username} referans talebini onayladı (${amount} ₺ aktarıldı)`,
      target: claim.member_id,
    });

    return NextResponse.json({
      ok: true,
      message: `Talep onaylandı — ${amount.toLocaleString("tr-TR")} ₺ üyeye aktarıldı.`,
    });
  }

  /* ── Red ──────────────────────────────────────────────────── */
  const { error: uErr } = await db
    .from("referral_claims")
    .update({ status: "reset" })
    .eq("id", claim.id);
  if (uErr) return err(uErr.message, 500);

  await db.from("activity_logs").insert({
    team: session.team ?? "Admin",
    operator: session.username,
    action: "referral.reject",
    summary: `${session.username} referans talebini reddetti`,
    target: claim.member_id,
  });

  return NextResponse.json({ ok: true, message: "Talep reddedildi." });
}
