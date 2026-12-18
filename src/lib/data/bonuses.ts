import { createServiceClient } from "@/lib/supabase";
import { iso, int, amount, paginate, contains, inRange, type PageSlice } from "./demo";

/**
 * Bonuslar (/bonuses) veri katmanı — promosyon tanımları.
 * Supabase: promotions + bonus_grants (0001_init.sql) — yapılandırılmamışsa demo.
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

/** promotions.type (enum) → sayfadaki Türkçe etiket. */
const PROMO_TYPE_LABELS: Record<string, string> = {
  welcome: "Hoş Geldin",
  deposit: "Yatırım",
  threshold: "Yüzde",
  loss: "Kayıp",
  manual: "Manuel",
  trial: "Deneme",
};

/** Sayfadaki Türkçe etiket → promotions.type (enum). */
const PROMO_TYPE_VALUES: Record<string, string> = Object.fromEntries(
  Object.entries(PROMO_TYPE_LABELS).map(([value, label]) => [label, value]),
);

function promoTypeLabel(type: unknown): string {
  const key = String(type ?? "");
  return PROMO_TYPE_LABELS[key] ?? key;
}

/** "%100 (max ₺10.000,00)" → 100 (yoksa 0). */
function parsePercent(rule: unknown): number {
  const m = /%(\d+(?:[.,]\d+)?)/.exec(String(rule ?? ""));
  return m ? Number(m[1].replace(",", ".")) : 0;
}

/** "2x Bonus" → 2 (yoksa 0). */
function parseMultiplier(text: unknown): number {
  const m = /(\d+(?:[.,]\d+)?)\s*x/i.exec(String(text ?? ""));
  return m ? Number(m[1].replace(",", ".")) : 0;
}

export async function getBonuses(q: BonusQuery): Promise<BonusResult> {
  const db = createServiceClient();

  if (db) {
    try {
      let query = db.from("promotions").select("*", { count: "exact" });
      if (q.status === "Aktif") query = query.eq("active", true);
      if (q.status === "Pasif") query = query.eq("active", false);
      if (q.type && q.type !== "all") query = query.eq("type", PROMO_TYPE_VALUES[q.type] ?? q.type);
      if (q.from) query = query.gte("created_at", q.from);
      if (q.to) {
        const to = new Date(q.to);
        to.setHours(23, 59, 59, 999);
        query = query.lte("created_at", to.toISOString());
      }
      if (q.search) query = query.or(`name.ilike.%${q.search}%,code.ilike.%${q.search}%`);

      const page = Math.max(1, q.page ?? 1);
      const pageSize = q.pageSize ?? 20;
      const from = (page - 1) * pageSize;

      const { data, count, error } = await query
        .order("created_at", { ascending: false })
        .range(from, from + pageSize - 1);
      if (error) throw error;

      const list = data ?? [];

      // İstatistikler ve kullanım sayıları (başka sorgular)
      const [allRes, activeRes, grants] = await Promise.all([
        db.from("promotions").select("id", { count: "exact", head: true }),
        db.from("promotions").select("id", { count: "exact", head: true }).eq("active", true),
        db.from("bonus_grants").select("promotion_id, granted_amount"),
      ]);
      if (grants.error) throw grants.error;

      const claimCount = new Map<string, number>();
      const cost = new Map<string, number>();
      for (const g of grants.data ?? []) {
        const key = String(g.promotion_id ?? "");
        if (!key) continue;
        claimCount.set(key, (claimCount.get(key) ?? 0) + 1);
        cost.set(key, (cost.get(key) ?? 0) + Number(g.granted_amount ?? 0));
      }

      const nowMs = Date.now();
      const rows: BonusRow[] = list.map((p: Record<string, unknown>) => {
        const starts = String(p.starts_at ?? p.created_at ?? "");
        const ends = String(p.ends_at ?? p.updated_at ?? p.created_at ?? "");
        const status: BonusRow["status"] = !p.active
          ? "Pasif"
          : starts && new Date(starts).getTime() > nowMs
            ? "Zamanlanmış"
            : ends && new Date(ends).getTime() < nowMs
              ? "Pasif"
              : "Aktif";
        return {
          id: String(p.id),
          name: String(p.name ?? ""),
          type: promoTypeLabel(p.type),
          value: parsePercent(p.bonus_rule),
          max_amount: Number(p.max_bonus ?? 0),
          min_deposit: Number(p.min_deposit ?? 0),
          wagering: parseMultiplier(p.casino_turnover ?? p.sports_turnover),
          status,
          starts_at: starts,
          ends_at: ends,
          claim_count: claimCount.get(String(p.id)) ?? 0,
          total_cost: Math.round((cost.get(String(p.id)) ?? 0) * 100) / 100,
        };
      });

      const all = allRes.count ?? 0;
      const active = activeRes.count ?? 0;

      const visible = rows.filter(
        (r) => !q.status || q.status === "all" || r.status === q.status,
      );

      return {
        rows: visible,
        total: count ?? visible.length,
        isDemo: false,
        counts: { all, active, passive: all - active, scheduled: 0 },
      };
    } catch {
      // Supabase hatası → demo veriye düş
    }
  }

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
