import { createServiceClient } from "@/lib/supabase";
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
 * Supabase: transactions (type=balance_correction) + members/operations — yapılandırılmamışsa demo.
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

/** txn_status (enum) → sayfadaki Türkçe etiket. */
const STATUS_LABELS: Record<string, string> = {
  pending: "Beklemede",
  approved: "Onaylandı",
  rejected: "Reddedildi",
};

export async function getCorrections(q: CorrectionQuery): Promise<CorrectionResult> {
  const db = createServiceClient();

  if (db) {
    try {
      const statsRes = await db
        .from("transactions")
        .select("amount")
        .eq("type", "balance_correction");
      if (statsRes.error) throw statsRes.error;
      const amounts = (statsRes.data ?? []).map((r: { amount: number }) => Number(r.amount ?? 0));
      const counts = {
        all: amounts.length,
        plus: amounts.filter((a) => a >= 0).length,
        minus: amounts.filter((a) => a < 0).length,
      };

      let query = db
        .from("transactions")
        .select("*, members(username, first_name, last_name, balance), operators(username)", { count: "exact" })
        .eq("type", "balance_correction");
      if (q.direction === "plus") query = query.gte("amount", 0);
      if (q.direction === "minus") query = query.lt("amount", 0);
      if (q.from) query = query.gte("created_at", q.from);
      if (q.to) {
        const to = new Date(q.to);
        to.setHours(23, 59, 59, 999);
        query = query.lte("created_at", to.toISOString());
      }
      if (q.min || q.max) {
        // Tutar filtresi mutlak değer üzerinden (negatif düzeltmeler dahil)
        const lo = q.min && !Number.isNaN(Number(q.min)) ? Number(q.min) : null;
        const hi = q.max && !Number.isNaN(Number(q.max)) ? Number(q.max) : null;
        const pos: string[] = [];
        const neg: string[] = [];
        if (lo !== null) {
          pos.push(`amount.gte.${lo}`);
          neg.push(`amount.lte.${-lo}`);
        }
        if (hi !== null) {
          pos.push(`amount.lte.${hi}`);
          neg.push(`amount.gte.${-hi}`);
        }
        query = query.or(`and(${pos.join(",")}),and(${neg.join(",")})`);
      }

      const page = Math.max(1, q.page ?? 1);
      const pageSize = q.pageSize ?? 20;
      const from = (page - 1) * pageSize;

      const { data, count, error } = await query
        .order("created_at", { ascending: false })
        .range(from, from + pageSize - 1);
      if (error) throw error;

      const list = (data ?? []) as Array<
        Record<string, unknown> & {
          members?: {
            username?: string;
            first_name?: string | null;
            last_name?: string | null;
            balance?: number;
          } | null;
          operators?: { username?: string } | null;
          meta?: Record<string, unknown> | null;
        }
      >;

      const rows: CorrectionRow[] = list.map((r) => {
        const raw = Number(r.amount ?? 0);
        const meta = r.meta ?? {};
        const nameText =
          `${r.members?.first_name ?? ""} ${r.members?.last_name ?? ""}`.trim() ||
          String(r.members?.username ?? "—");
        return {
          id: String(r.id),
          created_at: String(r.created_at ?? ""),
          username: String(r.members?.username ?? "—"),
          full_name: nameText,
          direction: raw >= 0 ? "Artır" : "Azalt",
          amount: Math.abs(raw),
          status: STATUS_LABELS[String(r.status ?? "")] ?? String(r.status ?? ""),
          operator: String(r.operators?.username ?? "—"),
          note: String(meta.note ?? meta.reason ?? meta.description ?? ""),
          balance: Number(r.members?.balance ?? 0),
        };
      });

      return { rows, total: count ?? rows.length, isDemo: false, counts };
    } catch {
      // Supabase hatası → demo veriye düş
    }
  }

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
