import { createServiceClient } from "@/lib/supabase";
import { iso, int, amount, paginate, contains, type PageSlice } from "./demo";

/**
 * Oyun Sağlayıcıları (/game-providers) veri katmanı.
 * Supabase: game_providers + games (0001_init.sql) — yapılandırılmamışsa demo.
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
  const db = createServiceClient();

  if (db) {
    try {
      const { data, error } = await db.from("game_providers").select("*").order("name");
      if (error) throw error;

      const list = data ?? [];
      const gameCounts = await Promise.all(
        list.map((p: { id: string }) =>
          db.from("games").select("id", { count: "exact", head: true }).eq("provider_id", p.id),
        ),
      );

      const rows: ProviderRow[] = list.map((p: Record<string, unknown>, i: number) => ({
        id: String(p.id),
        code: String(p.slug ?? ""),
        name: String(p.name ?? ""),
        status: !p.active
          ? "Pasif"
          : p.contract_pending
            ? "Sözleşme Bekliyor"
            : "Aktif",
        game_count: gameCounts[i]?.count ?? 0,
        category: Array.isArray(p.categories) && p.categories.length > 0
          ? String(p.categories[0])
          : "—",
        // api_url / revenue_share: 0009_migration kolonları
        api_url: String(p.api_url ?? ""),
        revenue_share: Number(p.revenue_share ?? 0),
        turnover_30d: 0,
        ggr_30d: 0,
        last_sync_at: String(p.last_sync_at ?? p.created_at ?? ""),
      }));

      const filtered = rows.filter((p) => {
        if (q.status && q.status !== "all" && p.status !== q.status) return false;
        if (!contains([p.code, p.name, p.category], q.search)) return false;
        return true;
      });

      return {
        ...paginate(filtered, q.page, q.pageSize),
        isDemo: false,
        counts: {
          all: rows.length,
          active: rows.filter((p) => p.status === "Aktif").length,
          passive: rows.filter((p) => p.status === "Pasif").length,
          pending: rows.filter((p) => p.status === "Sözleşme Bekliyor").length,
        },
      };
    } catch {
      // Supabase hatası → demo veriye düş
    }
  }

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
