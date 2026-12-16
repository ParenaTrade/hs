import { NextResponse } from "next/server";
import { getSession, hasRole } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase";

/**
 * POST /api/admin/sports-bets — kupon sonuçlandırma.
 * body: { action: "settle", betId, result: "won" | "lost" | "cancelled" }
 *
 * - Yalnızca bekleyen (pending) kupon sonuçlandırılabilir → idempotent.
 * - won: kupon ödemesi bakiyeye eklenir + transactions (bet_settlement).
 * - cancelled: bahis iadesi bakiyeye eklenir + transactions (bet_settlement).
 * - lost: yalnız durum değişir, bakiye hareketi yok.
 * Sıra: önce bakiye hareketi, sonra kupon güncelleme (kupon kilitlenemezse
 * bakiye geri alınır) — eşzamanlı sonuçlandırmada çift ödeme olmaz.
 */

interface Body {
  action?: string;
  betId?: string;
  result?: "won" | "lost" | "cancelled";
}

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return err("Oturum bulunamadı.", 401);
  // Sonuçlandırma finansal: yalnızca Süper Admin / Finans
  if (!hasRole(session, ["admin", "finance"])) {
    return err("Bu işlem için yetkiniz yok.", 403);
  }

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return err("Geçersiz istek.");
  }

  const { action, betId } = body;
  const result = body.result;
  if (
    action !== "settle" ||
    !betId ||
    (result !== "won" && result !== "lost" && result !== "cancelled")
  ) {
    return err("İşlem, kupon kimliği veya sonuç geçersiz.");
  }

  const db = createServiceClient();
  if (!db) return err("Veritabanı yapılandırması yok.", 503);

  /* ── 1) Kuponu oku — yalnız bekleyen kupon sonuçlandırılabilir ── */
  const { data: bet, error: bErr } = await db
    .from("bets")
    .select("id, member_id, kind, stake, payout, status")
    .eq("id", betId)
    .maybeSingle();
  if (bErr) return err(bErr.message, 500);
  if (!bet) return err("Kupon bulunamadı.", 404);
  if (bet.status !== "pending") return err("Bu kupon zaten sonuçlandırılmış.", 409);

  const credit =
    result === "won"
      ? Number(bet.payout ?? 0)
      : result === "cancelled"
        ? Number(bet.stake ?? 0)
        : 0;

  const revertBet = async () => {
    await db.from("bets").update({ status: "pending" }).eq("id", bet.id).eq("status", result);
  };

  /* ── 2) Bakiye hareketi (varsa) — CAS ile eşzamanlılığa dayanıklı ── */
  if (credit > 0) {
    const { data: member, error: mErr } = await db
      .from("members")
      .select("id, balance")
      .eq("id", bet.member_id)
      .maybeSingle();
    if (mErr) return err(mErr.message, 500);
    if (!member) return err("Üye bulunamadı.", 404);

    const current = Number(member.balance ?? 0);
    const next = Math.round((current + credit) * 100) / 100;
    const { data: updated, error: uErr } = await db
      .from("members")
      .update({ balance: next, updated_at: new Date().toISOString() })
      .eq("id", bet.member_id)
      .eq("balance", current)
      .select("id")
      .maybeSingle();
    if (uErr) return err(uErr.message, 500);
    if (!updated) {
      // Bakiye bu sırada değişti — tek deneme daha, sonra vazgeç.
      const { data: fresh } = await db
        .from("members")
        .select("balance")
        .eq("id", bet.member_id)
        .maybeSingle();
      const freshBal = Number(fresh?.balance ?? current);
      const { data: updated2, error: uErr2 } = await db
        .from("members")
        .update({ balance: Math.round((freshBal + credit) * 100) / 100, updated_at: new Date().toISOString() })
        .eq("id", bet.member_id)
        .eq("balance", freshBal)
        .select("id")
        .maybeSingle();
      if (uErr2 || !updated2) return err("Bakiye güncellenemedi, tekrar deneyin.", 500);
    }
  }

  /* ── 3) Kuponu sonuçlandır (pending kilidi) ── */
  const { data: settled, error: sErr } = await db
    .from("bets")
    .update({ status: result })
    .eq("id", bet.id)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();
  if (sErr) {
    // Kupon güncellenemedi: alınan ödemeyi geri ver.
    if (credit > 0) {
      const { data: fresh } = await db
        .from("members")
        .select("balance")
        .eq("id", bet.member_id)
        .maybeSingle();
      const bal = Number(fresh?.balance ?? 0);
      await db
        .from("members")
        .update({ balance: Math.round((bal - credit) * 100) / 100, updated_at: new Date().toISOString() })
        .eq("id", bet.member_id);
    }
    return err(sErr.message, 500);
  }
  if (!settled) {
    // Eşzamanlı başka bir operatör kuponu kapatmış — ödemeyi geri al.
    if (credit > 0) {
      const { data: fresh } = await db
        .from("members")
        .select("balance")
        .eq("id", bet.member_id)
        .maybeSingle();
      const bal = Number(fresh?.balance ?? 0);
      await db
        .from("members")
        .update({ balance: Math.round((bal - credit) * 100) / 100, updated_at: new Date().toISOString() })
        .eq("id", bet.member_id);
    }
    return err("Bu kupon başka bir operatör tarafından sonuçlandırıldı.", 409);
  }

  /* ── 4) Hareket kaydı (varsa) ── */
  if (credit > 0) {
    const { error: tErr } = await db.from("transactions").insert({
      member_id: bet.member_id,
      type: "bet_settlement",
      status: "approved",
      amount: credit,
      try_amount: credit,
      provider: "sports",
      meta: { betId: bet.id, result, by: session.username },
      decided_at: new Date().toISOString(),
    });
    if (tErr) {
      // Kupon kapandı, ödeme kaydı düşmedi: geri al (bakiye + kupon).
      const { data: fresh } = await db
        .from("members")
        .select("balance")
        .eq("id", bet.member_id)
        .maybeSingle();
      const bal = Number(fresh?.balance ?? 0);
      await db
        .from("members")
        .update({ balance: Math.round((bal - credit) * 100) / 100, updated_at: new Date().toISOString() })
        .eq("id", bet.member_id);
      await revertBet();
      return err(tErr.message, 500);
    }
  }

  /* ── 5) Denetim kaydı ── */
  const RESULT_TR = { won: "kazandı", lost: "kaybetti", cancelled: "iptal/iade" } as const;
  await db.from("activity_logs").insert({
    team: session.team ?? "Admin",
    operator: session.username,
    action: "bet.settle",
    summary:
      credit > 0
        ? `${session.username} kuponu sonuçlandırdı (${RESULT_TR[result]}): ${credit.toLocaleString("tr-TR")} ₺ ödeme`
        : `${session.username} kuponu sonuçlandırdı (${RESULT_TR[result]})`,
    target: bet.id,
  });

  const LABEL = { won: "Kazandı", lost: "Kaybetti", cancelled: "İptal" } as const;
  return NextResponse.json({
    ok: true,
    message:
      credit > 0
        ? `Kupon ${LABEL[result]} — ${credit.toLocaleString("tr-TR")} ₺ üyeye ödendi.`
        : `Kupon ${LABEL[result]} olarak işaretlendi.`,
  });
}
