import { iso, int, paginate, contains, type PageSlice } from "./demo";

/**
 * Ödeme Yöntemleri (/payment-methods) veri katmanı.
 * Supabase: payment_methods tablosu (0001_init.sql) — demo sürümü.
 */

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
