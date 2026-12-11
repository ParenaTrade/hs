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
