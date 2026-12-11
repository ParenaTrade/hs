import {
  iso,
  pick,
  int,
  amount,
  paginate,
  inRange,
  username,
  fullName,
  type PageSlice,
} from "./demo";

/**
 * Bakiye Düzeltmeleri (/corrections) veri katmanı.
 * Supabase: transactions (type=balance_correction) — demo sürümü.
 */

export interface CorrectionRow {
  id: string;
  created_at: string;
  username: string;
  full_name: string;
  direction: "Artır" | "Azalt";
  amount: number;
  status: string;
  operator: string;
  note: string;
  balance: number;
}

export interface CorrectionQuery {
  direction?: string;
  from?: string;
  to?: string;
  min?: string;
  max?: string;
  page: number;
  pageSize: number;
}

export interface CorrectionResult extends PageSlice<CorrectionRow> {
  isDemo: boolean;
  counts: { all: number; plus: number; minus: number };
}

const OPERATORS = ["adminriven", "finans.ayse", "oper.mert", "admin.can"];
const NOTES = [
  "Kullanıcı talebi üzerine düzeltme",
  "Tekrarlı yatırım iadesi",
  "Promosyon düzeltmesi",
  "Risk ekibi onayı",
  "Kasa farkının giderilmesi",
];

/** Demo düzeltmeler — modül başında üretilir. */
const DEMO: CorrectionRow[] = (() => {
  const rows: CorrectionRow[] = Array.from({ length: 58 }, (_, i) => {
    const plus = i % 3 !== 0;
    return {
      id: `cor-${300 + i}`,
      created_at: iso(int(0, 40), int(8, 23), int(0, 59)),
      username: username(int(0, 19)),
      full_name: fullName(int(0, 19)),
      direction: plus ? "Artır" : "Azalt",
      amount: amount(50, 15000),
      status: i % 9 === 0 ? "Beklemede" : i % 11 === 0 ? "Reddedildi" : "Onaylandı",
      operator: pick(OPERATORS),
      note: pick(NOTES),
      balance: amount(0, 60000),
    };
  });
  return rows.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
})();

export async function getCorrections(q: CorrectionQuery): Promise<CorrectionResult> {
  const filtered = DEMO.filter((r) => {
    if (q.direction === "plus" && r.direction !== "Artır") return false;
    if (q.direction === "minus" && r.direction !== "Azalt") return false;
    if (!inRange(r.created_at, q.from, q.to)) return false;
    if (q.min && r.amount < Number(q.min)) return false;
    if (q.max && r.amount > Number(q.max)) return false;
    return true;
  });

  const page = paginate(filtered, q.page, q.pageSize);

  return {
    ...page,
    isDemo: true,
    counts: {
      all: DEMO.length,
      plus: DEMO.filter((r) => r.direction === "Artır").length,
      minus: DEMO.filter((r) => r.direction === "Azalt").length,
    },
  };
}
