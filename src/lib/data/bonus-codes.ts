import { createServiceClient } from "@/lib/supabase";
import { iso, int, paginate, contains, inRange, type PageSlice } from "./demo";

/**
 * Bonus Kodları (/bonus-codes) veri katmanı.
 * Supabase: bonus_codes + bonus_grants (0001_init.sql) — yapılandırılmamışsa demo.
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
  const db = createServiceClient();

  if (db) {
    try {
      let query = db.from("bonus_codes").select("*", { count: "exact" });
      if (q.status === "Aktif") query = query.eq("active", true);
      if (q.status === "Pasif") query = query.eq("active", false);
      if (q.from) query = query.gte("created_at", q.from);
      if (q.to) {
        const to = new Date(q.to);
        to.setHours(23, 59, 59, 999);
        query = query.lte("created_at", to.toISOString());
      }
      if (q.search) query = query.or(`code.ilike.%${q.search}%,name.ilike.%${q.search}%`);

      const page = Math.max(1, q.page ?? 1);
      const pageSize = q.pageSize ?? 20;
      const from = (page - 1) * pageSize;

      const { data, count, error } = await query
        .order("created_at", { ascending: false })
        .range(from, from + pageSize - 1);
      if (error) throw error;

      const list = data ?? [];

      const [allRes] = await Promise.all([
        db.from("bonus_codes").select("id", { count: "exact", head: true }),
      ]);

      // Kullanım sayıları: bonus_grants.bonus_code_id
      const claimCounts = await Promise.all(
        list.map((c: { id: string }) =>
          db
            .from("bonus_grants")
            .select("id", { count: "exact", head: true })
            .eq("bonus_code_id", c.id),
        ),
      );

      const CLAIM_LABELS: Record<string, string> = {
        single: "Tekil",
        many: "Çoklu",
        unlimited: "Sınırsız",
      };
      const now = Date.now();

      const rows: BonusCodeRow[] = list.map((c: Record<string, unknown>, i: number) => {
        const used = claimCounts[i]?.count ?? 0;
        const max = c.max_claims === null || c.max_claims === undefined ? null : Number(c.max_claims);
        const starts = String(c.starts_at ?? c.created_at ?? "");
        const ends = String(c.ends_at ?? c.created_at ?? "");
        const expired = ends ? new Date(ends).getTime() < now : false;
        const status: BonusCodeRow["status"] = !c.active
          ? "Pasif"
          : expired || (max !== null && used >= max)
            ? "Tükendi"
            : "Aktif";
        return {
          id: String(c.id),
          code: String(c.code ?? ""),
          bonus_name: String(c.name ?? ""),
          // claim_type / max_claims / tarihler: 0009_migration kolonları
          type: (CLAIM_LABELS[String(c.claim_type ?? "unlimited")] ??
            "Sınırsız") as BonusCodeRow["type"],
          max_claims: max,
          claims: used,
          status,
          starts_at: starts,
          ends_at: ends,
          created_by: String(c.created_by ?? ""),
        };
      });

      const visible = rows.filter((r) => {
        if (q.status && q.status !== "all" && r.status !== q.status) return false;
        if (q.type && q.type !== "all" && r.type !== q.type) return false;
        return true;
      });

      const all = allRes.count ?? 0;
      const active = rows.filter((r) => r.status === "Aktif").length;

      return {
        rows: visible,
        total: count ?? visible.length,
        isDemo: false,
        counts: {
          all,
          active,
          passive: rows.filter((r) => r.status === "Pasif").length,
          exhausted: rows.filter((r) => r.status === "Tükendi").length,
        },
      };
    } catch {
      // Supabase hatası → demo veriye düş
    }
  }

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
