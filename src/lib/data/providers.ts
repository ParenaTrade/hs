import { iso, int, amount, paginate, contains, type PageSlice } from "./demo";

/**
 * Oyun Sağlayıcıları (/game-providers) veri katmanı.
 * Supabase: game_providers tablosu (0001_init.sql) — demo sürümü.
 */

export interface ProviderRow {
  id: string;
  code: string;
  name: string;
  status: "Aktif" | "Pasif" | "Sözleşme Bekliyor";
  game_count: number;
  category: string;
  api_url: string;
  revenue_share: number;
  turnover_30d: number;
  ggr_30d: number;
  last_sync_at: string;
}

export interface ProviderQuery {
  status?: string;
  search?: string;
  page: number;
  pageSize: number;
}

export interface ProviderResult extends PageSlice<ProviderRow> {
  isDemo: boolean;
  counts: { all: number; active: number; passive: number; pending: number };
}

const SEED: Array<[string, string, string]> = [
  ["PRAGMATIC", "Pragmatic Play", "Slot"],
  ["EVOLUTION", "Evolution Gaming", "Canlı Casino"],
  ["PLAYNGO", "Play'n GO", "Slot"],
  ["NETENT", "NetEnt", "Slot"],
  ["ELOBET", "Elobet", "Canlı Casino"],
  ["EZUGI", "Ezugi", "Canlı Casino"],
  ["HABANERO", "Habanero", "Slot"],
  ["SPRIBE", "Spribe", "Crash"],
  ["REDTIGER", "Red Tiger", "Slot"],
  ["BIGTIME", "Big Time Gaming", "Slot"],
  ["HACKSAW", "Hacksaw Gaming", "Slot"],
  ["PUSHGAMING", "Push Gaming", "Slot"],
  ["NOLIMIT", "Nolimit City", "Slot"],
  ["RELAX", "Relax Gaming", "Slot"],
  ["KALAMBA", "Kalamba Games", "Slot"],
  ["WAZDAN", "Wazdan", "Slot"],
  ["BOOMING", "Booming Games", "Slot"],
  ["FUGASO", "Fugaso", "Slot"],
];

/** Demo sağlayıcılar — modül başında üretilir. */
const DEMO: ProviderRow[] = SEED.map(([code, name, category], i) => ({
  id: `prov-${i}`,
  code,
  name,
  status: i % 7 === 0 ? "Sözleşme Bekliyor" : i % 11 === 0 ? "Pasif" : "Aktif",
  game_count: int(12, 340),
  category,
  api_url: `https://api.${code.toLowerCase()}.example.com/v2`,
  revenue_share: [10, 12, 15, 18, 20][i % 5] as number,
  turnover_30d: amount(150000, 18500000),
  ggr_30d: amount(10000, 2400000),
  last_sync_at: iso(int(0, 2), int(0, 23), int(0, 59)),
}));

export async function getProviders(q: ProviderQuery): Promise<ProviderResult> {
  const filtered = DEMO.filter((p) => {
    if (q.status && q.status !== "all" && p.status !== q.status) return false;
    if (!contains([p.code, p.name, p.category], q.search)) return false;
    return true;
  });

  return {
    ...paginate(filtered, q.page, q.pageSize),
    isDemo: true,
    counts: {
      all: DEMO.length,
      active: DEMO.filter((p) => p.status === "Aktif").length,
      passive: DEMO.filter((p) => p.status === "Pasif").length,
      pending: DEMO.filter((p) => p.status === "Sözleşme Bekliyor").length,
    },
  };
}
