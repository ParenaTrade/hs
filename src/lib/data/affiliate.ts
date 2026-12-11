import { iso, int, amount, paginate, contains, inRange, username, fullName, type PageSlice } from "./demo";

/**
 * Ortaklar (/affiliate) veri katmanı.
 * Supabase: referral_claims + ortak tanımları — demo sürümü.
 */

export interface AffiliateRow {
  id: string;
  username: string;
  full_name: string;
  level: string;
  referral_count: number;
  active_players: number;
  total_deposit: number;
  commission_rate: number;
  commission_earned: number;
  commission_paid: number;
  status: "Aktif" | "Pasif" | "İnceleniyor";
  created_at: string;
}

export interface AffiliateQuery {
  status?: string;
  level?: string;
  from?: string;
  to?: string;
  search?: string;
  page: number;
  pageSize: number;
}

export interface AffiliateResult extends PageSlice<AffiliateRow> {
  isDemo: boolean;
  counts: { all: number; active: number; passive: number; reviewing: number };
  totals: { commission: number; paid: number; deposit: number };
}

const LEVELS = ["Standart", "Bronz", "Gümüş", "Altın", "Platin"];
const STATUSES: AffiliateRow["status"][] = ["Aktif", "Pasif", "İnceleniyor"];

/** Demo ortaklar — modül başında üretilir. */
const DEMO: AffiliateRow[] = Array.from({ length: 92 }, (_, i) => {
  const refs = int(2, 640);
  const rate = [15, 20, 25, 30, 35][i % 5] as number;
  const deposit = amount(20000, 4800000);
  const earned = Math.round(deposit * (rate / 100) * 0.12 * 100) / 100;
  return {
    id: `aff-${i}`,
    username: username(i),
    full_name: fullName(i),
    level: LEVELS[Math.min(4, Math.floor(i / 20))] as string,
    referral_count: refs,
    active_players: Math.max(1, Math.round(refs * (0.2 + Math.random() * 0.5))),
    total_deposit: deposit,
    commission_rate: rate,
    commission_earned: earned,
    commission_paid: i % 4 === 0 ? 0 : Math.round(earned * (0.3 + Math.random() * 0.6) * 100) / 100,
    status: i % 9 === 0 ? "İnceleniyor" : i % 13 === 0 ? "Pasif" : "Aktif",
    created_at: iso(int(30, 900), int(0, 23), int(0, 59)),
  };
});

export async function getAffiliates(q: AffiliateQuery): Promise<AffiliateResult> {
  const filtered = DEMO.filter((a) => {
    if (q.status && q.status !== "all" && a.status !== q.status) return false;
    if (q.level && q.level !== "all" && a.level !== q.level) return false;
    if (!inRange(a.created_at, q.from, q.to)) return false;
    if (!contains([a.username, a.full_name, a.level], q.search)) return false;
    return true;
  });

  return {
    ...paginate(filtered, q.page, q.pageSize),
    isDemo: true,
    counts: {
      all: DEMO.length,
      active: DEMO.filter((a) => a.status === "Aktif").length,
      passive: DEMO.filter((a) => a.status === "Pasif").length,
      reviewing: DEMO.filter((a) => a.status === "İnceleniyor").length,
    },
    totals: {
      commission: DEMO.reduce((s, a) => s + a.commission_earned, 0),
      paid: DEMO.reduce((s, a) => s + a.commission_paid, 0),
      deposit: DEMO.reduce((s, a) => s + a.total_deposit, 0),
    },
  };
}
