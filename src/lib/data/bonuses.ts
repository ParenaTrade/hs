import { iso, int, amount, paginate, contains, inRange, type PageSlice } from "./demo";

/**
 * Bonuslar (/bonuses) veri katmanı — promosyon tanımları.
 * Supabase: promotions tablosu (0001_init.sql) — demo sürümü.
 */

export interface BonusRow {
  id: string;
  name: string;
  type: string;
  value: number;
  max_amount: number;
  min_deposit: number;
  wagering: number;
  status: "Aktif" | "Pasif" | "Zamanlanmış";
  starts_at: string;
  ends_at: string;
  claim_count: number;
  total_cost: number;
}

export interface BonusQuery {
  status?: string;
  type?: string;
  from?: string;
  to?: string;
  search?: string;
  page: number;
  pageSize: number;
}

export interface BonusResult extends PageSlice<BonusRow> {
  isDemo: boolean;
  counts: { all: number; active: number; passive: number; scheduled: number };
}

const TYPES = ["İlk Yatırım", "Yatırım", "Kayıp", "Hoş Geldin", "Sadakat", "Doğum Günü", "Yüzde"];
const NAMES = [
  "%100 İlk Yatırım Bonusu",
  "%50 Yatırım Bonusu",
  "Günlük Kayıp Bonusu %20",
  "Hoş Geldin Paketi",
  "Sadakat Puanı Bonusu",
  "Doğum Günü Sürprizi",
  "Hafta Sonu Yatırım Bonusu",
  "Spora Özel %30",
  "Casino Kayıp İadesi %25",
  "Arkadaşını Getir Bonusu",
];

/** Demo bonus tanımları — modül başında üretilir. */
const DEMO: BonusRow[] = Array.from({ length: 44 }, (_, i) => {
  const status: BonusRow["status"] = i % 5 === 0 ? "Pasif" : i % 7 === 0 ? "Zamanlanmış" : "Aktif";
  return {
    id: `bon-${500 + i}`,
    name: NAMES[i % NAMES.length] as string,
    type: TYPES[i % TYPES.length] as string,
    value: [10, 20, 25, 30, 50, 100][i % 6] as number,
    max_amount: amount(500, 25000),
    min_deposit: [50, 100, 200, 500][i % 4] as number,
    wagering: [5, 8, 10, 15, 20][i % 5] as number,
    status,
    starts_at: iso(int(0, 60), int(0, 23), int(0, 59)),
    ends_at: iso(-int(1, 30), int(0, 23), int(0, 59)),
    claim_count: int(0, 4200),
    total_cost: amount(10000, 950000),
  };
});

export async function getBonuses(q: BonusQuery): Promise<BonusResult> {
  const filtered = DEMO.filter((r) => {
    if (q.status && q.status !== "all" && r.status !== q.status) return false;
    if (q.type && q.type !== "all" && r.type !== q.type) return false;
    if (!inRange(r.starts_at, q.from, q.to)) return false;
    if (!contains([r.name, r.type], q.search)) return false;
    return true;
  });

  return {
    ...paginate(filtered, q.page, q.pageSize),
    isDemo: true,
    counts: {
      all: DEMO.length,
      active: DEMO.filter((r) => r.status === "Aktif").length,
      passive: DEMO.filter((r) => r.status === "Pasif").length,
      scheduled: DEMO.filter((r) => r.status === "Zamanlanmış").length,
    },
  };
}
