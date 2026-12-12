import { createServiceClient } from "@/lib/supabase";
import { NOW, int, amount, paginate, inRange, type PageSlice } from "./demo";

/**
 * Finans Raporları (/finance-reports) veri katmanı.
 * Günlük kırılım: yatırım / çekim / bonus / GGR özetleri.
 */

export interface DailyReport {
  id: string;
  date: string; // YYYY-MM-DD
  deposit_count: number;
  deposit_amount: number;
  withdrawal_count: number;
  withdrawal_amount: number;
  bonus_cost: number;
  casino_ggr: number;
  sport_ggr: number;
  net: number;
}

export interface FinanceReportQuery {
  from?: string;
  to?: string;
  page: number;
  pageSize: number;
}

export interface FinanceReportResult extends PageSlice<DailyReport> {
  isDemo: boolean;
  totals: {
    deposit: number;
    withdrawal: number;
    bonus: number;
    casino_ggr: number;
    sport_ggr: number;
    net: number;
    deposit_count: number;
    withdrawal_count: number;
  };
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Varsayılan pencere: son 90 gün (tüm zamanlar taranmaz). */
const DEFAULT_WINDOW_DAYS = 90;

const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Demo günlük raporlar — modül başında üretilir (son 90 gün). */
const DEMO: DailyReport[] = (() => {
  const rows: DailyReport[] = [];
  for (let i = 0; i < 90; i++) {
    const d = new Date(NOW - i * 86400000);
    const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const depositCount = int(80, 420);
    const deposit = amount(150000, 980000);
    const withdrawalCount = int(40, 260);
    const withdrawal = amount(90000, 640000);
    const bonus = amount(8000, 95000);
    const casinoGgr = amount(40000, 320000);
    const sportGgr = amount(15000, 180000);
    rows.push({
      id: `rep-${date}`,
      date,
      deposit_count: depositCount,
      deposit_amount: deposit,
      withdrawal_count: withdrawalCount,
      withdrawal_amount: withdrawal,
      bonus_cost: bonus,
      casino_ggr: casinoGgr,
      sport_ggr: sportGgr,
      net: Math.round((deposit - withdrawal - bonus + casinoGgr + sportGgr) * 100) / 100,
    });
  }
  return rows;
})();

export async function getFinanceReports(q: FinanceReportQuery): Promise<FinanceReportResult> {
  const db = createServiceClient();

  if (db) {
    try {
      const from = q.from ?? dayKey(new Date(NOW - DEFAULT_WINDOW_DAYS * 86400000));
      const to = q.to ?? dayKey(new Date(NOW));
      const fromIso = `${from}T00:00:00`;
      const toIso = `${to}T23:59:59`;

      const [txnRes, bonusRes, betRes] = await Promise.all([
        db
          .from("transactions")
          .select("type, try_amount, amount, created_at")
          .in("type", ["deposit", "withdrawal"])
          .eq("status", "approved")
          .gte("created_at", fromIso)
          .lte("created_at", toIso),
        db
          .from("bonus_grants")
          .select("granted_amount, granted_at")
          .gte("granted_at", fromIso)
          .lte("granted_at", toIso),
        db
          .from("bets")
          .select("kind, stake, payout, created_at")
          .gte("created_at", fromIso)
          .lte("created_at", toIso),
      ]);
      if (txnRes.error) throw txnRes.error;
      if (bonusRes.error) throw bonusRes.error;
      if (betRes.error) throw betRes.error;

      const days: DailyReport[] = [];
      const index = new Map<string, number>();
      const start = new Date(`${from}T00:00:00`);
      const end = new Date(`${to}T00:00:00`);
      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        const key = dayKey(d);
        index.set(key, days.length);
        days.push({
          id: `rep-${key}`,
          date: key,
          deposit_count: 0,
          deposit_amount: 0,
          withdrawal_count: 0,
          withdrawal_amount: 0,
          bonus_cost: 0,
          casino_ggr: 0,
          sport_ggr: 0,
          net: 0,
        });
      }

      const at = (isoDate: string) => index.get(String(isoDate).slice(0, 10));

      for (const t of txnRes.data ?? []) {
        const i = at(String((t as { created_at?: string }).created_at ?? ""));
        if (i === undefined) continue;
        const row = days[i];
        const amt =
          Number((t as { try_amount?: number | null }).try_amount ?? 0) ||
          Number((t as { amount?: number }).amount ?? 0);
        if ((t as { type?: string }).type === "deposit") {
          row.deposit_count += 1;
          row.deposit_amount += amt;
        } else {
          row.withdrawal_count += 1;
          row.withdrawal_amount += amt;
        }
      }

      for (const b of bonusRes.data ?? []) {
        const i = at(String((b as { granted_at?: string }).granted_at ?? ""));
        if (i === undefined) continue;
        days[i].bonus_cost += Number((b as { granted_amount?: number }).granted_amount ?? 0);
      }

      for (const b of betRes.data ?? []) {
        const i = at(String((b as { created_at?: string }).created_at ?? ""));
        if (i === undefined) continue;
        const stake = Number((b as { stake?: number }).stake ?? 0);
        const payout = Number((b as { payout?: number }).payout ?? 0);
        const ggr = stake - payout;
        if ((b as { kind?: string }).kind === "sports") days[i].sport_ggr += ggr;
        else days[i].casino_ggr += ggr;
      }

      for (const row of days) {
        row.net =
          Math.round(
            (row.deposit_amount -
              row.withdrawal_amount -
              row.bonus_cost +
              row.casino_ggr +
              row.sport_ggr) *
              100,
          ) / 100;
      }

      const sum = (f: (r: DailyReport) => number) => days.reduce((s, r) => s + f(r), 0);

      const rounded = (n: number) => Math.round(n * 100) / 100;

      return {
        ...paginate(days, q.page, q.pageSize),
        isDemo: false,
        totals: {
          deposit: rounded(sum((r) => r.deposit_amount)),
          withdrawal: rounded(sum((r) => r.withdrawal_amount)),
          bonus: rounded(sum((r) => r.bonus_cost)),
          casino_ggr: rounded(sum((r) => r.casino_ggr)),
          sport_ggr: rounded(sum((r) => r.sport_ggr)),
          net: rounded(sum((r) => r.net)),
          deposit_count: sum((r) => r.deposit_count),
          withdrawal_count: sum((r) => r.withdrawal_count),
        },
      };
    } catch {
      // Supabase hatası → demo veriye düş
    }
  }

  const filtered = DEMO.filter((r) => inRange(r.date, q.from, q.to));
  const page = paginate(filtered, q.page, q.pageSize);

  const sum = (f: (r: DailyReport) => number) => DEMO.reduce((s, r) => s + f(r), 0);

  return {
    ...page,
    isDemo: true,
    totals: {
      deposit: sum((r) => r.deposit_amount),
      withdrawal: sum((r) => r.withdrawal_amount),
      bonus: sum((r) => r.bonus_cost),
      casino_ggr: sum((r) => r.casino_ggr),
      sport_ggr: sum((r) => r.sport_ggr),
      net: sum((r) => r.net),
      deposit_count: sum((r) => r.deposit_count),
      withdrawal_count: sum((r) => r.withdrawal_count),
    },
  };
}
