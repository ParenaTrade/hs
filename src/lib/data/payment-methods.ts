import { createServiceClient } from "@/lib/supabase";
import { NOW, iso, int, paginate, contains, type PageSlice } from "./demo";

/**
 * Ödeme Yöntemleri (/payment-methods) veri katmanı.
 * Supabase: payment_methods + transactions (0001_init.sql) — yapılandırılmamışsa demo.
 */

/** payment_methods.kind → sayfadaki Türkçe tür. */
const KIND_LABELS: Record<string, string> = {
  bank: "Banka",
  crypto: "Kripto",
  manual: "Cüzdan",
  auto_provider: "Kart",
};

/** Sayfadaki Türkçe tür → payment_methods.kind. */
const KIND_VALUES: Record<string, string> = Object.fromEntries(
  Object.entries(KIND_LABELS).map(([value, label]) => [label, value]),
);

export interface PaymentMethod {
  id: string;
  name: string;
  kind: "Banka" | "Kripto" | "Cüzdan" | "Kart";
  min_amount: number;
  max_amount: number;
  fee_pct: number;
  fee_fixed: number;
  enabled: boolean;
  priority: number;
  deposit_count_30d: number;
  deposit_amount_30d: number;
  last_updated_at: string;
}

export interface PaymentMethodQuery {
  kind?: string;
  enabled?: string;
  search?: string;
  page: number;
  pageSize: number;
}

export interface PaymentMethodResult extends PageSlice<PaymentMethod> {
  isDemo: boolean;
  counts: { all: number; enabled: number; disabled: number };
}

const SEED: Array<[string, PaymentMethod["kind"]]> = [
  ["Banka Havalesi (FAST)", "Banka"],
  ["Papara", "Cüzdan"],
  ["USDT (TRC20)", "Kripto"],
  ["BTC (Bitcoin)", "Kripto"],
  ["ETH (Ethereum)", "Kripto"],
  ["Kredi Kartı", "Kart"],
  ["PayFix", "Cüzdan"],
  ["Mefete", "Cüzdan"],
  ["Anında QR", "Banka"],
  ["Cep Bank", "Banka"],
];

/** Demo ödeme yöntemleri — modül başında üretilir. */
const DEMO: PaymentMethod[] = SEED.map(([name, kind], i) => ({
  id: `pm-${i}`,
  name,
  kind,
  min_amount: [50, 100, 200][i % 3] as number,
  max_amount: [50000, 100000, 250000, 500000][i % 4] as number,
  fee_pct: [0, 0, 1, 1.5, 2][i % 5] as number,
  fee_fixed: [0, 0, 0, 5, 10][i % 5] as number,
  enabled: i % 6 !== 5,
  priority: (i + 1) * 10,
  deposit_count_30d: int(120, 9800),
  deposit_amount_30d: int(50, 4000) * 1000,
  last_updated_at: iso(int(0, 60), int(0, 23), int(0, 59)),
}));

export async function getPaymentMethods(q: PaymentMethodQuery): Promise<PaymentMethodResult> {
  const db = createServiceClient();

  if (db) {
    try {
      // Son 30 günün onaylı yatırım istatistikleri (transactions.provider)
      const monthAgo = new Date(NOW - 30 * 86400000).toISOString();
      const [allRes, enabledRes, depRes] = await Promise.all([
        db.from("payment_methods").select("id", { count: "exact", head: true }),
        db.from("payment_methods").select("id", { count: "exact", head: true }).eq("active", true),
        db
          .from("transactions")
          .select("provider, try_amount, amount, created_at")
          .eq("type", "deposit")
          .eq("status", "approved")
          .gte("created_at", monthAgo),
      ]);
      if (depRes.error) throw depRes.error;

      const depCount = new Map<string, number>();
      const depAmount = new Map<string, number>();
      for (const d of depRes.data ?? []) {
        const key = String((d as { provider?: string }).provider ?? "");
        if (!key) continue;
        const amt = Number((d as { try_amount?: number | null; amount?: number }).try_amount ?? 0) ||
          Number((d as { amount?: number }).amount ?? 0);
        depCount.set(key, (depCount.get(key) ?? 0) + 1);
        depAmount.set(key, (depAmount.get(key) ?? 0) + amt);
      }

      let query = db.from("payment_methods").select("*", { count: "exact" });
      if (q.kind && q.kind !== "all") query = query.eq("kind", KIND_VALUES[q.kind] ?? q.kind);
      if (q.enabled === "on") query = query.eq("active", true);
      if (q.enabled === "off") query = query.eq("active", false);
      if (q.search) query = query.or(`label.ilike.%${q.search}%,slug.ilike.%${q.search}%`);

      const page = Math.max(1, q.page ?? 1);
      const pageSize = q.pageSize ?? 20;
      const from = (page - 1) * pageSize;

      const { data, count, error } = await query
        .order("sort_order", { ascending: true })
        .range(from, from + pageSize - 1);
      if (error) throw error;

      const rows: PaymentMethod[] = ((data ?? []) as Record<string, unknown>[]).map((r) => {
        const kindKey = String(r.kind ?? "");
        const slug = String(r.slug ?? "");
        const label = String(r.label ?? "");
        return {
          id: String(r.id),
          name: label,
          kind: (KIND_LABELS[kindKey] ?? kindKey) as PaymentMethod["kind"],
          min_amount: Number(r.min_amount ?? 0),
          max_amount: Number(r.max_amount ?? 0),
          // Ücret kolonları 0008_migration ile eklendi; henüz yoksa 0.
          fee_pct: Number(r.fee_pct ?? 0),
          fee_fixed: Number(r.fee_fixed ?? 0),
          enabled: Boolean(r.active),
          priority: Number(r.sort_order ?? 0),
          deposit_count_30d: depCount.get(slug) ?? depCount.get(label) ?? 0,
          deposit_amount_30d: depAmount.get(slug) ?? depAmount.get(label) ?? 0,
          last_updated_at: String(r.updated_at ?? r.created_at ?? ""),
        };
      });

      const all = allRes.count ?? 0;
      const enabled = enabledRes.count ?? 0;

      return {
        rows,
        total: count ?? rows.length,
        isDemo: false,
        counts: { all, enabled, disabled: all - enabled },
      };
    } catch {
      // Supabase hatası → demo veriye düş
    }
  }

  const filtered = DEMO.filter((m) => {
    if (q.kind && q.kind !== "all" && m.kind !== q.kind) return false;
    if (q.enabled === "on" && !m.enabled) return false;
    if (q.enabled === "off" && m.enabled) return false;
    if (!contains([m.name, m.kind], q.search)) return false;
    return true;
  });

  return {
    ...paginate(filtered, q.page, q.pageSize),
    isDemo: true,
    counts: {
      all: DEMO.length,
      enabled: DEMO.filter((m) => m.enabled).length,
      disabled: DEMO.filter((m) => !m.enabled).length,
    },
  };
}
