import { iso, int, paginate, contains, inRange, type PageSlice } from "./demo";

/**
 * Bonus Kodları (/bonus-codes) veri katmanı.
 * Supabase: bonus_codes tablosu (0001_init.sql) — demo sürümü.
 */

export interface BonusCodeRow {
  id: string;
  code: string;
  bonus_name: string;
  type: "Tekil" | "Çoklu" | "Sınırsız";
  max_claims: number | null;
  claims: number;
  status: "Aktif" | "Pasif" | "Tükendi";
  starts_at: string;
  ends_at: string;
  created_by: string;
}

export interface BonusCodeQuery {
  status?: string;
  type?: string;
  from?: string;
  to?: string;
  search?: string;
  page: number;
  pageSize: number;
}

export interface BonusCodeResult extends PageSlice<BonusCodeRow> {
  isDemo: boolean;
  counts: { all: number; active: number; passive: number; exhausted: number };
}

const BONUS_NAMES = [
  "%100 İlk Yatırım Bonusu",
  "Hoş Geldin Paketi",
  "Günlük Kayıp Bonusu %20",
  "Spora Özel %30",
  "Casino Kayıp İadesi %25",
];

const PREFIX = ["HOŞGEL", "KASIM", "VIP", "YENİYIL", "WEEKEND", "CASINO", "SPOR"];

/** Demo bonus kodları — modül başında üretilir. */
const DEMO: BonusCodeRow[] = Array.from({ length: 86 }, (_, i) => {
  const type: BonusCodeRow["type"] = ["Tekil", "Çoklu", "Sınırsız"][i % 3] as BonusCodeRow["type"];
  const max = type === "Tekil" ? 1 : type === "Çoklu" ? int(50, 5000) : null;
  const claims = max === null ? int(0, 12000) : Math.min(int(0, max + 5), max);
  const status: BonusCodeRow["status"] =
    max !== null && claims >= max ? "Tükendi" : i % 6 === 0 ? "Pasif" : "Aktif";
  return {
    id: `bcode-${300 + i}`,
    code: `${PREFIX[i % PREFIX.length]}-${int(1000, 9999)}`,
    bonus_name: BONUS_NAMES[i % BONUS_NAMES.length] as string,
    type,
    max_claims: max,
    claims,
    status,
    starts_at: iso(int(0, 60), int(0, 23), int(0, 59)),
    ends_at: iso(int(1, 90), int(0, 23), int(0, 59)),
    created_by: ["adminriven", "pazarlama.can", "oper.mert"][i % 3] as string,
  };
});

export async function getBonusCodes(q: BonusCodeQuery): Promise<BonusCodeResult> {
  const filtered = DEMO.filter((r) => {
    if (q.status && q.status !== "all" && r.status !== q.status) return false;
    if (q.type && q.type !== "all" && r.type !== q.type) return false;
    if (!inRange(r.starts_at, q.from, q.to)) return false;
    if (!contains([r.code, r.bonus_name, r.created_by], q.search)) return false;
    return true;
  });

  return {
    ...paginate(filtered, q.page, q.pageSize),
    isDemo: true,
    counts: {
      all: DEMO.length,
      active: DEMO.filter((r) => r.status === "Aktif").length,
      passive: DEMO.filter((r) => r.status === "Pasif").length,
      exhausted: DEMO.filter((r) => r.status === "Tükendi").length,
    },
  };
}
