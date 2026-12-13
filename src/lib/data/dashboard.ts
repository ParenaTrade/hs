import { io } from "next/cache";
import { createServiceClient } from "@/lib/supabase";
import type { ActivityLog, Promotion } from "@/lib/types";

/**
 * Dashboard veri katmanı.
 * - SUPABASE_SERVICE_ROLE_KEY tanımlıysa gerçek sorgular çalışır.
 * - Değilse demo veri döner (ilk kurulum / .env henüz doldurulmadı).
 */

export interface DashboardData {
  kpi: { deposits: number; withdrawals: number; investors: number; ggr: number };
  cashflow: { day: string; deposits: number; withdrawals: number; ggr: number }[];
  pending: { deposits: number; withdrawals: number; kyc: number; support: number };
  totals: { memberBalance: number; balanceMembers: number; openRisk: number; openBets: number; members: number; online: number };
  topGames: {
    rank: number;
    name: string;
    provider: string;
    category: string;
    bets: number;
    players: number;
    rtp: number;
    volume: number;
    ggr: number;
  }[];
  providerShare: { name: string; games: number; share: number; ggr: number }[];
  last7: { deposits: number; withdrawals: number; volume: number; ggr: number };
  recent: ActivityLog[];
  isDemo: boolean;
}

/**
 * Demo veri bir fonksiyon: `new Date()` / `Date.now()` modül yüklenirken değil,
 * istek anında (await io() sonrası) çalışmalı — Cache Components kuralı.
 */
function buildDemo(): DashboardData {
  return {
    kpi: { deposits: 273, withdrawals: 300000, investors: 1, ggr: 354.47 },
    cashflow: Array.from({ length: 14 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (13 - i));
      return {
        day: d.toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit" }),
        deposits: [1200, 0, 4500, 23300, 0, 8700, 1500, 0, 6200, 41000, 0, 9800, 15400, 273][i],
        withdrawals: [0, 5000, 0, 85000, 0, 0, 12000, 40000, 0, 0, 98000, 0, 60000, 300000][i],
        ggr: [80, 120, 45, 310, 95, 140, 60, 220, 175, 410, 88, 260, 190, 354][i],
      };
    }),
    pending: { deposits: 0, withdrawals: 0, kyc: 6, support: 0 },
    totals: {
      memberBalance: 15082.33,
      balanceMembers: 33,
      openRisk: 40,
      openBets: 1,
      members: 2375,
      online: 4,
    },
    topGames: [
      { rank: 1, name: "Shining Crown Cash Heat", provider: "egt", category: "Slot", bets: 1, players: 1, rtp: 0, volume: 254.85, ggr: 254.85 },
      { rank: 2, name: "13693", provider: "BLS_DIGITAIN", category: "Slot", bets: 3, players: 1, rtp: 0, volume: 75, ggr: 75 },
      { rank: 3, name: "Battle of Luck", provider: "kagaming", category: "Slot", bets: 22, players: 1, rtp: 142.4, volume: 40.8, ggr: -17.3 },
      { rank: 4, name: "Shining Crown", provider: "amusnet", category: "Slot", bets: 8, players: 1, rtp: 62.5, volume: 40.8, ggr: 15.32 },
      { rank: 5, name: "13540", provider: "BLS_DIGITAIN", category: "Slot", bets: 1, players: 1, rtp: 0, volume: 25, ggr: 25 },
      { rank: 6, name: "Zombie School Megaways", provider: "pragmatic", category: "Slot", bets: 2, players: 1, rtp: 60, volume: 4, ggr: 1.6 },
    ],
    providerShare: [
      { name: "egt", games: 1, share: 57.9, ggr: 254.85 },
      { name: "BLS_DIGITAIN", games: 2, share: 22.7, ggr: 100 },
      { name: "kagaming", games: 1, share: 9.3, ggr: -17.3 },
      { name: "amusnet", games: 1, share: 9.3, ggr: 15.32 },
      { name: "pragmatic", games: 1, share: 0.9, ggr: 1.6 },
    ],
    last7: { deposits: 7023, withdrawals: 385000, volume: 11853.07, ggr: 4592.62 },
    recent: [
      { id: "1", team: "Finans", operator_id: null, operator: "lacospay-bot", action: "withdrawal.approve", summary: "Çekim onaylandı ve LacosPay sağlayıcısına iletildi (300000.00 TRY)", target: "@keremkral", created_at: new Date(Date.now() - 18 * 60000).toISOString() },
      { id: "2", team: "Finans", operator_id: null, operator: "gloria34", action: "balance.correction", summary: "keremkral bakiye düzeltmesi (+300000.00 TRY)", target: "keremkral", created_at: new Date(Date.now() - 20 * 60000).toISOString() },
      { id: "3", team: "Finans", operator_id: null, operator: "gloria34", action: "deposit.reject", summary: "Yatırım reddedildi (273.00 TRY)", target: "miho27", created_at: new Date(Date.now() - 17 * 3600000).toISOString() },
      { id: "4", team: "Finans", operator_id: null, operator: "gloria34", action: "deposit.approve", summary: "Yatırım onaylandı (273.00 TRY)", target: "miho27", created_at: new Date(Date.now() - 18 * 3600000).toISOString() },
      { id: "5", team: "Admin", operator_id: null, operator: "akin", action: "member.note", summary: "Üyeye not eklendi", target: "karanlik1975", created_at: new Date(Date.now() - 26 * 3600000).toISOString() },
    ],
    isDemo: true,
  };
}

export async function getDashboardData(): Promise<DashboardData> {
  // Tarih okumalarından (new Date / Date.now) ÖNCE: isteği prerender dışına alır.
  await io();

  const db = createServiceClient();
  if (!db) return buildDemo();

  try {
    const today = new Date();
    const from = new Date(today);
    from.setDate(today.getDate() - 13);
    const iso = (d: Date) => d.toISOString().slice(0, 10);

    const [txns, pendingKyc, totals, recent, members, depPending, wdPending, online] = await Promise.all([
      db
        .from("transactions")
        .select("type,status,amount,try_amount,created_at")
        .gte("created_at", from.toISOString())
        .eq("status", "approved")
        .order("created_at", { ascending: true }),
      db.from("kyc_documents").select("id", { count: "exact", head: true }).eq("status", "pending"),
      db.from("members").select("balance"),
      db.from("activity_logs").select("*").order("created_at", { ascending: false }).limit(10),
      db.from("members").select("id", { count: "exact", head: true }),
      db.from("transactions").select("id", { count: "exact", head: true }).eq("type", "deposit").eq("status", "pending"),
      db.from("transactions").select("id", { count: "exact", head: true }).eq("type", "withdrawal").eq("status", "pending"),
      db.from("members").select("id", { count: "exact", head: true }).eq("is_online", true),
    ]);

    if (txns.error) return buildDemo();

    const rows = txns.data ?? [];
    const dayKey = (d: string) => d.slice(0, 10);
    const cashflow = Array.from({ length: 14 }, (_, i) => {
      const d = new Date(from);
      d.setDate(from.getDate() + i);
      return { day: iso(d), deposits: 0, withdrawals: 0, ggr: 0 };
    });
    const index = new Map(cashflow.map((c, i) => [c.day, i]));
    for (const r of rows) {
      const i = index.get(dayKey(r.created_at));
      if (i === undefined) continue;
      const amt = Number(r.try_amount ?? r.amount ?? 0);
      if (r.type === "deposit") cashflow[i].deposits += amt;
      if (r.type === "withdrawal") cashflow[i].withdrawals += amt;
    }

    const balanceRows = (totals.data ?? []) as { balance: number }[];
    const deposits = cashflow.reduce((s, c) => s + c.deposits, 0);
    const withdrawals = cashflow.reduce((s, c) => s + c.withdrawals, 0);

    return {
      kpi: {
        deposits: cashflow[13]?.deposits ?? 0,
        withdrawals: cashflow[13]?.withdrawals ?? 0,
        investors: 1,
        ggr: 0,
      },
      cashflow: cashflow.map((c) => ({ ...c, day: c.day.slice(8, 10) + "." + c.day.slice(5, 7) })),
      pending: {
        deposits: depPending.count ?? 0,
        withdrawals: wdPending.count ?? 0,
        kyc: pendingKyc.count ?? 0,
        support: 0, // support_tickets tablosu eklendiğinde gerçek sayıya çevrilir
      },
      totals: {
        memberBalance: balanceRows.reduce((s, r) => s + Number(r.balance ?? 0), 0),
        balanceMembers: balanceRows.length,
        openRisk: 0,
        openBets: 0,
        members: members.count ?? 0,
        online: online.count ?? 0,
      },
      topGames: [],
      providerShare: [],
      last7: { deposits, withdrawals, volume: 0, ggr: 0 },
      recent: (recent.data ?? []) as ActivityLog[],
      isDemo: false,
    };
  } catch {
    return buildDemo();
  }
}

/** Bekleyen iş sayaçları — sidebar rozetleri için */
export async function getPendingCounts(): Promise<Record<string, number>> {
  const db = createServiceClient();
  if (!db) return { deposit: 0, withdrawal: 0, kyc: 6, support: 0 };
  try {
    const [dep, wd, kyc] = await Promise.all([
      db.from("transactions").select("id", { count: "exact", head: true }).eq("type", "deposit").eq("status", "pending"),
      db.from("transactions").select("id", { count: "exact", head: true }).eq("type", "withdrawal").eq("status", "pending"),
      db.from("kyc_documents").select("id", { count: "exact", head: true }).eq("status", "pending"),
    ]);
    return {
      deposit: dep.count ?? 0,
      withdrawal: wd.count ?? 0,
      kyc: kyc.count ?? 0,
      support: 0,
    };
  } catch {
    return { deposit: 0, withdrawal: 0, kyc: 0, support: 0 };
  }
}
