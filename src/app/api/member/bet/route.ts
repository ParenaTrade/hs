import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import { getCurrentMember } from "@/lib/member-auth";
import { checkSelection, loadOddMap } from "@/lib/bet-odds";

/**
 * POST /api/member/bet — kupon bahsi (spor).
 * body: { stake: number, selections: { match: string; pick: string; odd: string }[] }
 * Bakiye koşullu güncellemeyle düşülür, bets satırı (kind=sports, pending) açılır.
 * Bahis kaydı açılamazsa bakiye geri yüklenir.
 *
 * GET /api/member/bet — oyuncunun son bahisleri + son işlemleri (İşlem Geçmişi).
 */

interface Selection {
  match?: string;
  pick?: string;
  odd?: string;
}

interface Body {
  stake?: number;
  selections?: Selection[];
}

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

const parseOdd = (raw: string): number => Number(String(raw).replace(",", ".").trim());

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

  const stake = Number(body.stake);
  const selections = Array.isArray(body.selections) ? body.selections : [];
  if (!Number.isFinite(stake) || stake < 1) return err("Geçerli bir tutar girin (min ₺1).");
  if (stake > 1_000_000) return err("Tek kupon maksimum tutarı ₺1.000.000'dir.");
  if (selections.length < 1 || selections.length > 50) return err("1–50 seçim arasına bahis yapabilirsiniz.");

  const picks: { match: string; pick: string; odd: number }[] = [];
  // Sunucu tarafı oran doğrulama — istemci oranı asla ödeme hesabına girmez.
  const oddMap = await loadOddMap();
  for (const s of selections) {
    const match = String(s.match ?? "").trim();
    const pick = String(s.pick ?? "").trim();
    const clientOdd = parseOdd(s.odd ?? "");
    if (!match || !pick) return err("Geçersiz seçim.");
    if (!Number.isFinite(clientOdd) || clientOdd < 1.01) return err("Geçersiz oran.");

    const check = checkSelection(oddMap, match, pick, clientOdd);
    if (!check.ok) {
      if (check.reason === "unknown") {
        return err(`“${match}” için geçerli bir maç bulunamadı — kuponu yenileyin.`, 409);
      }
      if (check.reason === "market") {
        return err(`“${match}” için “${pick}” piyasası açık değil — kuponu yenileyin.`, 409);
      }
      return err(`“${match}” oranı güncellendi — kuponu yenileyin.`, 409);
    }
    picks.push({ match, pick, odd: check.serverOdd });
  }

  // Kombine oran: seçimlerin çarpımı
  const combined = picks.reduce((acc, p) => acc * p.odd, 1);
  const potential = Math.round(stake * combined * 100) / 100;

  const db = createServiceClient();
  if (!db) return err("Sunucu yapılandırması eksik.", 500);

  // Bakiyeyi koşullu güncellemeyle düş (eşzamanlı koruma)
  const { data: updated, error: updErr } = await db
    .from("members")
    .update({ balance: Number(member.balance) - stake })
    .eq("id", member.id)
    .gte("balance", stake)
    .select("balance")
    .single();

  if (updErr || !updated) return err("Bakiyeniz yetersiz.", 409);

  const market = picks.length > 1 ? `Kombine (${picks.length} seçim)` : "Maç Sonucu";
  const selection = picks.map((p) => `${p.match}: ${p.pick}`).join(" | ");

  const { data: bet, error: insErr } = await db
    .from("bets")
    .insert({
      member_id: member.id,
      kind: "sports",
      market,
      selection,
      stake,
      odds: Math.round(combined * 100) / 100,
      payout: potential,
      status: "pending",
    })
    .select("id")
    .single();

  if (insErr || !bet) {
    // Bahis kaydı açılamadı → bakiyeyi geri al
    await db
      .from("members")
      .update({ balance: Number(updated.balance) + stake })
      .eq("id", member.id);
    console.error("[bet] insert:", insErr);
    return err("Bahis oluşturulamadı, tekrar deneyin.", 500);
  }

  return NextResponse.json({
    ok: true,
    message: `Kupon oluşturuldu (${picks.length} seçim) — ${stake.toLocaleString("tr-TR")} ₺ · olası kazanç ${potential.toLocaleString("tr-TR")} ₺.`,
    balance: Number(updated.balance),
    betId: bet.id,
    odds: Math.round(combined * 100) / 100,
    potential,
  });
}

const BET_STATUS_TR: Record<string, string> = {
  pending: "Beklemede",
  won: "Kazandı",
  lost: "Kaybetti",
  cashout: "Cashout",
  cancelled: "İptal",
};

const TXN_STATUS_TR: Record<string, string> = {
  pending: "İncelemede",
  approved: "Onaylandı",
  rejected: "Reddedildi",
  completed: "Tamamlandı",
};

const TXN_TYPE_TR: Record<string, string> = {
  deposit: "Yatırım",
  withdrawal: "Çekim",
  balance_correction: "Bakiye Düzeltme",
  bonus_grant: "Bonus",
  bet_settlement: "Bahis Ödemesi",
};

export async function GET() {
  const member = await getCurrentMember();
  if (!member) return err("Oturum bulunamadı.", 401);

  const db = createServiceClient();
  if (!db) return err("Sunucu yapılandırması eksik.", 500);

  const [betsRes, txnsRes] = await Promise.all([
    db
      .from("bets")
      .select("id, market, selection, stake, odds, payout, status, created_at")
      .eq("member_id", member.id)
      .order("created_at", { ascending: false })
      .limit(20),
    db
      .from("transactions")
      .select("id, type, amount, status, provider, created_at")
      .eq("member_id", member.id)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  const bets = (betsRes.data ?? []).map((b) => ({
    id: b.id,
    market: b.market ?? "Bahis",
    selection: b.selection ?? "",
    stake: Number(b.stake ?? 0),
    odds: Number(b.odds ?? 0),
    payout: Number(b.payout ?? 0),
    status: BET_STATUS_TR[b.status] ?? b.status,
    createdAt: b.created_at,
  }));

  const transactions = (txnsRes.data ?? []).map((t) => ({
    id: t.id,
    type: TXN_TYPE_TR[t.type] ?? t.type,
    amount: Number(t.amount ?? 0),
    status: TXN_STATUS_TR[t.status] ?? t.status,
    provider: t.provider ?? "",
    createdAt: t.created_at,
  }));

  return NextResponse.json({ ok: true, bets, transactions });
}
