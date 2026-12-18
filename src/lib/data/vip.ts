import { createServiceClient } from "@/lib/supabase";
import { paginate, contains, type PageSlice } from "./demo";

/**
 * VIP Seviyeleri (/vip-levels) veri katmanı.
 * Supabase: vip_levels tablosu (0001_init.sql) — yapılandırılmamışsa demo.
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
  const db = createServiceClient();

  if (db) {
    try {
      const { data, error } = await db
        .from("vip_levels")
        .select("*")
        .order("sort_order", { ascending: true });
      if (error) throw error;

      const levels = data ?? [];
      // Üye sayıları: seviye kodu (vip_levels.code = members.vip_code)
      const counts = await Promise.all(
        levels.map((l: { code: string }) =>
          db.from("members").select("id", { count: "exact", head: true }).eq("vip_code", l.code),
        ),
      );

      const rows: VipLevel[] = levels.map((l: Record<string, unknown>, i: number) => ({
        id: String(l.id),
        level: Number(l.sort_order ?? 0),
        name: String(l.name_tr ?? l.code ?? ""),
        min_points: Number(l.turnover_threshold ?? 0),
        // Ek kolonlar 0009_migration ile eklendi
        cashback_pct: Number(l.cashback_pct ?? 0),
        monthly_bonus: Number(l.monthly_bonus ?? 0),
        withdrawal_limit: Number(l.withdrawal_limit ?? 0),
        support_level: String(l.support_level ?? "—"),
        perks: Array.isArray(l.perks) ? (l.perks as string[]).map(String) : [],
        member_count: counts[i]?.count ?? 0,
      }));

      const filtered = rows.filter((v) =>
        contains([v.name, v.support_level, String(v.level)], q.search),
      );
      return { ...paginate(filtered, q.page, q.pageSize), isDemo: false };
    } catch {
      // Supabase hatası → demo veriye düş
    }
  }

  const filtered = DEMO.filter((v) => contains([v.name, v.support_level, String(v.level)], q.search));
  return { ...paginate(filtered, q.page, q.pageSize), isDemo: true };
}
