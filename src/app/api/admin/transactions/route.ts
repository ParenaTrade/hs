import { NextResponse } from "next/server";
import { getSession, hasRole } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase";

/**
 * POST /api/admin/transactions — yatırım/çekim talebi kararı (finans).
 * body: { action: "approve" | "reject", txnId, note? }
 *
 * - Yalnızca pending talepler karara bağlanabilir (idempotent).
 * - Yatırım onayı: tutar üye bakiyesine eklenir (önceden eklenmemişti).
 * - Yatırımı reddetme: bakiye hareketi yok (kredi zaten verilmedi).
 * - Çekim onayı: tutar zaten düşüldü — yalnız durum değişir.
 * - Çekimi reddetme: düşülen tutar üyeye iade edilir.
 * Sıra: önce bakiye hareketi (varsa), sonra talep kilitlenir;
 * kilitlenemezse bakiye geri alınır → çift ödeme olmaz.
 */

interface Body {
  action?: "approve" | "reject";
  txnId?: string;
  note?: string;
}

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

const round2 = (n: number) => Math.round(n * 100) / 100;

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return err("Oturum bulunamadı.", 401);
  // Finansal karar: yalnızca Süper Admin / Finans
  if (!hasRole(session, ["admin", "finance"])) {
    return err("Bu işlem için yetkiniz yok.", 403);
  }

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return err("Geçersiz istek.");
  }

  const action = body.action;
  const txnId = body.txnId;
  if ((action !== "approve" && action !== "reject") || !txnId) {
    return err("İşlem veya kayıt kimliği eksik.");
  }

  const db = createServiceClient();
  if (!db) return err("Veritabanı yapılandırması yok.", 503);

  /* ── 1) Talebi oku ─────────────────────────────────────────── */
  const { data: txn, error: tErr } = await db
    .from("transactions")
    .select("id, member_id, type, status, amount, meta")
    .eq("id", txnId)
    .maybeSingle();
  if (tErr) return err(tErr.message, 500);
  if (!txn) return err("İşlem kaydı bulunamadı.", 404);
  if (txn.type !== "deposit" && txn.type !== "withdrawal") {
    return err("Yalnızca yatırım veya çekim talepleri karara bağlanabilir.");
  }
  if (txn.status !== "pending") return err("Bu talep zaten karara bağlanmış.", 409);

  const amount = Number(txn.amount ?? 0);
  if (!Number.isFinite(amount) || amount <= 0) return err("Tutar geçersiz.");

  // Kredi yönü: yatırımı onayla veya çekimi iade et → bakiyeye eklenir.
  const credit =
    (action === "approve" && txn.type === "deposit") ||
    (action === "reject" && txn.type === "withdrawal");

  const revertCredit = async () => {
    if (!credit) return;
    const { data: fresh } = await db
      .from("members")
      .select("balance")
      .eq("id", txn.member_id)
      .maybeSingle();
    const bal = Number(fresh?.balance ?? 0);
    await db
      .from("members")
      .update({ balance: round2(bal - amount), updated_at: new Date().toISOString() })
      .eq("id", txn.member_id);
  };

  /* ── 2) Bakiye hareketi (varsa) — CAS ──────────────────────── */
  if (credit) {
    const { data: member, error: mErr } = await db
      .from("members")
      .select("id, balance")
      .eq("id", txn.member_id)
      .maybeSingle();
    if (mErr) return err(mErr.message, 500);
    if (!member) return err("Üye bulunamadı.", 404);

    const current = Number(member.balance ?? 0);
    const { data: updated, error: uErr } = await db
      .from("members")
      .update({ balance: round2(current + amount), updated_at: new Date().toISOString() })
      .eq("id", txn.member_id)
      .eq("balance", current)
      .select("id")
      .maybeSingle();
    if (uErr) return err(uErr.message, 500);
    if (!updated) {
      // Bakiye bu sırada değişti — tek deneme daha.
      const { data: fresh } = await db
        .from("members")
        .select("balance")
        .eq("id", txn.member_id)
        .maybeSingle();
      const freshBal = Number(fresh?.balance ?? current);
      const { data: updated2, error: uErr2 } = await db
        .from("members")
        .update({ balance: round2(freshBal + amount), updated_at: new Date().toISOString() })
        .eq("id", txn.member_id)
        .eq("balance", freshBal)
        .select("id")
        .maybeSingle();
      if (uErr2 || !updated2) return err("Bakiye güncellenemedi, tekrar deneyin.", 500);
    }
  }

  /* ── 3) Talebi karara bağla (pending kilidi) ───────────────── */
  // decided_by: operators(id) uuid FK — demo/giriş gibi uuid olmayan
  // oturumlarda null bırakılır, karar verenin adı meta'ya yazılır.
  const newStatus = action === "approve" ? "approved" : "rejected";
  const operatorUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    session.sub,
  )
    ? session.sub
    : null;
  const { data: decided, error: dErr } = await db
    .from("transactions")
    .update({
      status: newStatus,
      decided_at: new Date().toISOString(),
      decided_by: operatorUuid,
      meta: {
        ...(typeof txn.meta === "object" && txn.meta ? txn.meta : {}),
        decision_note: body.note?.trim() || null,
        decided_by_name: session.username,
      },
    })
    .eq("id", txn.id)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();
  if (dErr) {
    await revertCredit();
    return err(dErr.message, 500);
  }
  if (!decided) {
    // Eşzamanlı karar — krediyi geri al.
    await revertCredit();
    return err("Bu talep başka bir operatör tarafından karara bağlandı.", 409);
  }

  /* ── 4) Denetim kaydı ──────────────────────────────────────── */
  const TYPE_TR = txn.type === "deposit" ? "yatırım" : "çekim";
  await db.from("activity_logs").insert({
    team: session.team ?? "Admin",
    operator: session.username,
    action: action === "approve" ? "txn.approve" : "txn.reject",
    summary:
      credit
        ? `${session.username} ${TYPE_TR} talebini ${action === "approve" ? "onayladı" : "reddetti"}: ${amount.toLocaleString("tr-TR")} ₺ bakiyeye işlendi`
        : `${session.username} ${TYPE_TR} talebini ${action === "approve" ? "onayladı" : "reddetti"}`,
    target: txn.id,
  });

  const verb = action === "approve" ? "onaylandı" : "reddedildi";
  return NextResponse.json({
    ok: true,
    message:
      credit
        ? `Talep ${verb} — ${amount.toLocaleString("tr-TR")} ₺ üye bakiyesine işlendi.`
        : `Talep ${verb}.`,
  });
}
