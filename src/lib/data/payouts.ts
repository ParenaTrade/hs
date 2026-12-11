import { createServiceClient } from "@/lib/supabase";
import { iso, int, amount, paginate, contains, inRange, username, type PageSlice } from "./demo";

/**
 * Ortak Ödemeleri (/affiliate-payouts) veri katmanı.
 * Supabase: referral_claims (komisyon talepleri) + members — yapılandırılmamışsa demo.
 */

/** referral_status (enum) → sayfadaki Türkçe etiket. */
const STATUS_LABELS: Record<string, string> = {
  requested: "Beklemede",
  paid: "Ödendi",
  reset: "İptal",
};

/** Sayfadaki Türkçe etiket → referral_status (enum). */
const STATUS_VALUES: Record<string, string> = Object.fromEntries(
  Object.entries(STATUS_LABELS).map(([value, label]) => [label, value]),
);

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
  const db = createServiceClient();

  if (db) {
    try {
      const statsRes = await db.from("referral_claims").select("status, amount");
      if (statsRes.error) throw statsRes.error;
      const allRows = (statsRes.data ?? []) as { status: string; amount: number }[];

      const counts = {
        all: allRows.length,
        paid: allRows.filter((r) => r.status === "paid").length,
        pending: allRows.filter((r) => r.status === "requested").length,
        cancelled: allRows.filter((r) => r.status === "reset").length,
      };
      const sumStatus = (s: string) =>
        allRows.filter((r) => r.status === s).reduce((acc, r) => acc + Number(r.amount ?? 0), 0);
      const totals = { paid: sumStatus("paid"), pending: sumStatus("requested") };

      // Ödeme yöntemi referral_claims tablosunda tutulmuyor → filtre eşleşmez
      if (q.method && q.method !== "all") {
        return { rows: [], total: 0, isDemo: false, counts, totals };
      }

      let query = db
        .from("referral_claims")
        .select("*, members(username)", { count: "exact" });
      if (q.status && q.status !== "all") {
        query = query.eq("status", STATUS_VALUES[q.status] ?? q.status);
      }
      if (q.from) query = query.gte("requested_at", q.from);
      if (q.to) {
        const to = new Date(q.to);
        to.setHours(23, 59, 59, 999);
        query = query.lte("requested_at", to.toISOString());
      }
      if (q.search) {
        const hits = await db.from("members").select("id").ilike("username", `%${q.search}%`);
        if (hits.error) throw hits.error;
        const ids = (hits.data ?? []).map((m: { id: string }) => m.id);
        if (ids.length === 0) {
          return { rows: [], total: 0, isDemo: false, counts, totals };
        }
        query = query.in("member_id", ids);
      }

      const page = Math.max(1, q.page ?? 1);
      const pageSize = q.pageSize ?? 20;
      const from = (page - 1) * pageSize;

      const { data, count, error } = await query
        .order("requested_at", { ascending: false })
        .range(from, from + pageSize - 1);
      if (error) throw error;

      const rows: PayoutRow[] = ((data ?? []) as Array<
        Record<string, unknown> & { members?: { username?: string } | null }
      >).map((r) => {
        const amountValue = Number(r.amount ?? 0);
        const statusKey = String(r.status ?? "");
        return {
          id: String(r.id),
          period: String(r.period ?? ""),
          created_at: String(r.requested_at ?? ""),
          username: String(r.members?.username ?? "—"),
          players: 0, // talep başına oyuncu sayısı şemada yok
          gross_commission: amountValue,
          adjustment: 0,
          net_amount: amountValue,
          method: "", // ödeme yöntemi şemada yok
          status: (STATUS_LABELS[statusKey] ?? statusKey) as PayoutRow["status"],
        };
      });

      return { rows, total: count ?? rows.length, isDemo: false, counts, totals };
    } catch {
      // Supabase hatası → demo veriye düş
    }
  }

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
