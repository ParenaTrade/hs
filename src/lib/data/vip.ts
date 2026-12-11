import { paginate, contains, type PageSlice } from "./demo";

/**
 * VIP Seviyeleri (/vip-levels) veri katmanı.
 * Supabase: vip_levels tablosu (0001_init.sql) — demo sürümü.
 */

export interface VipLevel {
  id: string;
  level: number;
  name: string;
  min_points: number;
  cashback_pct: number;
  monthly_bonus: number;
  withdrawal_limit: number;
  support_level: string;
  perks: string[];
  member_count: number;
}

export interface VipQuery {
  search?: string;
  page: number;
  pageSize: number;
}

export interface VipResult extends PageSlice<VipLevel> {
  isDemo: boolean;
}

const NAMES = [
  "Bronz", "Gümüş", "Altın", "Platin", "Elmas", "Krallık", "Efsane",
];

const SUPPORT = ["Standart", "Standart", "Öncelikli", "Öncelikli", "VIP Hat", "VIP Hat", "Kişisel Manager"];

const PERKS_POOL = [
  "Haftalık cashback",
  "Aylık bonus",
  "Yüksek çekim limiti",
  "Öncelikli destek",
  "Kişisel hesap yöneticisi",
  "Özel turnuvalar",
  "Doğum günü hediyesi",
  "Hızlı çekim (15 dk)",
];

/** Demo VIP seviyeleri — modül başında üretilir. */
const DEMO: VipLevel[] = NAMES.map((name, i) => ({
  id: `vip-${i}`,
  level: i + 1,
  name,
  min_points: i * 25000,
  cashback_pct: [0, 5, 8, 10, 12, 15, 20][i] as number,
  monthly_bonus: [0, 500, 1500, 4000, 10000, 25000, 75000][i] as number,
  withdrawal_limit: [10000, 25000, 50000, 100000, 250000, 500000, 1000000][i] as number,
  support_level: SUPPORT[i] as string,
  perks: PERKS_POOL.slice(0, 2 + i),
  member_count: [4820, 2310, 1140, 520, 210, 74, 18][i] as number,
}));

export async function getVipLevels(q: VipQuery): Promise<VipResult> {
  const filtered = DEMO.filter((v) => contains([v.name, v.support_level, String(v.level)], q.search));
  return { ...paginate(filtered, q.page, q.pageSize), isDemo: true };
}
