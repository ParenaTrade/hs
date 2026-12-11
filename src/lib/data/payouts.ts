import { iso, int, amount, paginate, contains, inRange, username, type PageSlice } from "./demo";

/**
 * Ortak Ödemeleri (/affiliate-payouts) veri katmanı.
 * Supabase: bonus_grants (type=commission) — demo sürümü.
 */

export interface PayoutRow {
  id: string;
  period: string; // "2026-11"
  created_at: string;
  username: string;
  players: number;
  gross_commission: number;
  adjustment: number;
  net_amount: number;
  method: string;
  status: "Ödendi" | "Beklemede" | "İptal";
}

export interface PayoutQuery {
  status?: string;
  method?: string;
  from?: string;
  to?: string;
  search?: string;
  page: number;
  pageSize: number;
}

export interface PayoutResult extends PageSlice<PayoutRow> {
  isDemo: boolean;
  counts: { all: number; paid: number; pending: number; cancelled: number };
  totals: { paid: number; pending: number };
}

const METHODS = ["Banka Havalesi", "USDT (TRON)", "Papara", "Cüzdan"];
const PERIODS = ["2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"];

/** Demo ortak ödemeleri — modül başında üretilir. */
const DEMO: PayoutRow[] = (() => {
  const rows: PayoutRow[] = Array.from({ length: 76 }, (_, i) => {
    const gross = amount(1500, 185000);
    const adjustment = i % 5 === 0 ? -amount(50, 1500) : i % 7 === 0 ? amount(50, 2000) : 0;
    const status: PayoutRow["status"] = i % 6 === 0 ? "Beklemede" : i % 11 === 0 ? "İptal" : "Ödendi";
    return {
      id: `pay-${900 + i}`,
      period: PERIODS[i % PERIODS.length] as string,
      created_at: iso(int(0, 180), int(0, 23), int(0, 59)),
      username: username(int(0, 19)),
      players: int(3, 420),
      gross_commission: gross,
      adjustment,
      net_amount: Math.round((gross + adjustment) * 100) / 100,
      method: METHODS[i % METHODS.length] as string,
      status,
    };
  });
  return rows.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
})();

export async function getPayouts(q: PayoutQuery): Promise<PayoutResult> {
  const filtered = DEMO.filter((p) => {
    if (q.status && q.status !== "all" && p.status !== q.status) return false;
    if (q.method && q.method !== "all" && p.method !== q.method) return false;
    if (!inRange(p.created_at, q.from, q.to)) return false;
    if (!contains([p.username, p.period, p.method], q.search)) return false;
    return true;
  });

  const sum = (s: PayoutRow["status"]) =>
    DEMO.filter((p) => p.status === s).reduce((acc, p) => acc + p.net_amount, 0);

  return {
    ...paginate(filtered, q.page, q.pageSize),
    isDemo: true,
    counts: {
      all: DEMO.length,
      paid: DEMO.filter((p) => p.status === "Ödendi").length,
      pending: DEMO.filter((p) => p.status === "Beklemede").length,
      cancelled: DEMO.filter((p) => p.status === "İptal").length,
    },
    totals: { paid: sum("Ödendi"), pending: sum("Beklemede") },
  };
}
