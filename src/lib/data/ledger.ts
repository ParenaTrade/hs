import { createServiceClient } from "@/lib/supabase";
import {
  iso,
  pick,
  int,
  amount,
  paginate,
  contains,
  inRange,
  username,
  type PageSlice,
} from "./demo";

/**
 * İşlem Defteri (/transactions) veri katmanı.
 * Supabase: transactions tablosu (0001_init.sql) — hata olursa demo'ya düşer.
 */

export interface LedgerRow {
  id: string;
  created_at: string;
  kind: string;
  status: string;
  username: string;
  amount: number;
  method: string;
  reference: string;
  balance: number;
  note: string;
}

export interface LedgerQuery {
  from?: string;
  to?: string;
  status?: string;
  kind?: string;
  method?: string;
  search?: string;
  page: number;
  pageSize: number;
}

export interface LedgerResult extends PageSlice<LedgerRow> {
  isDemo: boolean;
  totals: { deposit: number; withdrawal: number; correction: number; bonus: number };
}

const KINDS = ["Yatırım", "Çekim", "Düzeltme", "Bonus", "Bahis Settlement"];
const STATUSES = ["Onaylandı", "Beklemede", "Reddedildi"];
const METHODS = ["Banka Havalesi", "USDT (TRON)", "Papara", "Kredi Kartı", "Cüzdan"];
const NOTES = ["", "", "", "Limit kontrolü yapıldı", "Manuel onay", "Otomatik eşleşme"];

/** Demo işlem defteri — modül başında üretilir. */
const DEMO: LedgerRow[] = (() => {
  const rows: LedgerRow[] = Array.from({ length: 240 }, (_, i) => {
    const kind = pick(KINDS);
    const status = kind === "Yatırım" && rndStatus() ? "Onaylandı" : pick(STATUSES);
    const value = amount(100, 45000);
    return {
      id: `ldg-${5000 + i}`,
      created_at: iso(int(0, 45), int(0, 23), int(0, 59)),
      kind,
      status,
      username: username(int(0, 19)),
      amount: value,
      method: pick(METHODS),
      reference: `REF-${int(100000, 999999)}`,
      balance: amount(0, 85000),
      note: pick(NOTES),
    };
  });
  return rows.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
})();

/** %75 ihtimalle onaylı (demo üretici yardımcısı). */
function rndStatus(): boolean {
  return Math.random() > 0.25;
}

export async function getLedger(q: LedgerQuery): Promise<LedgerResult> {
  const db = createServiceClient();
  if (db) {
    try {
      let query = db.from("transactions").select("*", { count: "exact" });
      if (q.from) query = query.gte("created_at", q.from);
      if (q.to) query = query.lte("created_at", `${q.to}T23:59:59`);
      const { data, count, error } = await query
        .order("created_at", { ascending: false })
        .range((q.page - 1) * q.pageSize, q.page * q.pageSize - 1);
      if (error) throw error;
      return {
        rows: (data ?? []) as LedgerRow[],
        total: count ?? 0,
        isDemo: false,
        totals: { deposit: 0, withdrawal: 0, correction: 0, bonus: 0 },
      };
    } catch {
      /* demo'ya düş */
    }
  }

  const filtered = DEMO.filter((r) => {
    if (q.status && q.status !== "all" && r.status !== q.status) return false;
    if (q.kind && q.kind !== "all" && r.kind !== q.kind) return false;
    if (q.method && q.method !== "all" && r.method !== q.method) return false;
    if (!inRange(r.created_at, q.from, q.to)) return false;
    if (!contains([r.username, r.reference, r.note], q.search)) return false;
    return true;
  });

  const page = paginate(filtered, q.page, q.pageSize);
  const sum = (k: string) =>
    DEMO.filter((r) => r.kind === k && r.status === "Onaylandı").reduce((s, r) => s + r.amount, 0);

  return {
    ...page,
    isDemo: true,
    totals: {
      deposit: sum("Yatırım"),
      withdrawal: sum("Çekim"),
      correction: sum("Düzeltme"),
      bonus: sum("Bonus"),
    },
  };
}
