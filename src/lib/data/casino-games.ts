import { createServiceClient } from "@/lib/supabase";
import { iso, int, amount, paginate, contains, inRange, type PageSlice } from "./demo";

/**
 * Casino Oyunları (/casino-games) veri katmanı.
 * Supabase: games + game_providers (0001_init.sql) — yapılandırılmamışsa demo.
 */

export interface CasinoGame {
  id: string;
  name: string;
  provider: string;
  category: string;
  rtp: number;
  status: "Aktif" | "Pasif" | "Bakım";
  rounds: number;
  turnover: number;
  ggr: number;
  featured: boolean;
  updated_at: string;
}

export interface CasinoGameQuery {
  provider?: string;
  category?: string;
  status?: string;
  from?: string;
  to?: string;
  search?: string;
  page: number;
  pageSize: number;
}

export interface CasinoGameResult extends PageSlice<CasinoGame> {
  isDemo: boolean;
  counts: { all: number; active: number; passive: number; maintenance: number };
  providers: string[];
  /** Oyun formu için kategori listesi (game_categories — 0009) */
  categories: string[];
}

const PROVIDERS = [
  "PRAGMATIC", "EVOLUTION", "PLAYNGO", "NETENT", "ELOBET", "EZUGI", "HABANERO", "SPRIBE",
];

const CATEGORIES = ["Slot", "Canlı Casino", "Masa Oyunları", "Jackpot", "Crash", "Kazı Kazan"];

const NAMES = [
  "Sweet Bonanza", "Gates of Olympus", "Book of Dead", "Starburst", "Gonzo's Quest",
  "Blackjack VIP", "Roulette Live", "Baccarat Squeeze", "Crazy Time", "Lightning Roulette",
  "Fire Joker", "Reactoonz", "Jammin' Jars", "Razor Shark", "Money Train 3",
  "Mega Wheel", "Aviator", "Dice", "Plinko", "Mines",
  "Divine Fortune", "Mega Fortune", "Wolf Gold", "Mustang Gold", "Chilli Heat",
];

/** Demo casino oyunları — modül başında üretilir. */
const DEMO: CasinoGame[] = NAMES.map((name, i) => {
  const turnover = amount(20000, 3800000);
  const rtp = Math.round((92 + Math.random() * 6.5) * 100) / 100;
  return {
    id: `cg-${i}`,
    name,
    provider: PROVIDERS[i % PROVIDERS.length] as string,
    category: CATEGORIES[i % CATEGORIES.length] as string,
    rtp,
    status: i % 11 === 0 ? "Bakım" : i % 17 === 0 ? "Pasif" : "Aktif",
    rounds: int(3000, 750000),
    turnover,
    ggr: Math.round(turnover * ((100 - rtp) / 100) * 100) / 100,
    featured: i % 5 === 0,
    updated_at: iso(int(0, 90), int(0, 23), int(0, 59)),
  };
});

export async function getCasinoGames(q: CasinoGameQuery): Promise<CasinoGameResult> {
  const db = createServiceClient();

  if (db) {
    try {
      const provRes = await db.from("game_providers").select("id, name");
      if (provRes.error) throw provRes.error;
      const provNames = new Map<string, string>();
      const provIds = new Map<string, string>();
      for (const p of provRes.data ?? []) {
        const id = String(p.id);
        const name = String(p.name ?? "");
        provNames.set(id, name);
        provIds.set(name, id);
      }
      const providers = [...provNames.values()].sort();

      // Kategori listesi (game_categories — 0009); tablo yoksa varsayılan set
      let categories: string[] = [];
      try {
        const cRes = await db
          .from("game_categories")
          .select("name, visible")
          .order("sort_order", { ascending: true });
        if (!cRes.error)
          categories = (cRes.data ?? [])
            .filter((c: { visible?: boolean }) => c.visible !== false)
            .map((c: { name: string }) => String(c.name));
      } catch {
        categories = [];
      }
      if (categories.length === 0) categories = [...CATEGORIES];

      const [allRes, activeRes] = await Promise.all([
        db.from("games").select("id", { count: "exact", head: true }),
        db.from("games").select("id", { count: "exact", head: true }).eq("active", true),
        db.from("games").select("id", { count: "exact", head: true }).eq("maintenance", true),
      ]);
      const all = allRes.count ?? 0;
      const active = activeRes.count ?? 0;
      // Bakım kolonu henüz yoksa (0009 öncesi) sayaç0 kalır, sayfa çökmez
      let hasMaint = true;
      let maintenance = 0;
      try {
        const probe = await db.from("games").select("id").eq("maintenance", true).limit(1);
        if (probe.error) hasMaint = false;
        else {
          const mRes = await db
            .from("games")
            .select("id", { count: "exact", head: true })
            .eq("maintenance", true);
          maintenance = mRes.error ? 0 : (mRes.count ?? 0);
        }
      } catch {
        hasMaint = false;
      }
      const counts = {
        all,
        active,
        passive: all - active,
        maintenance,
      };

      let query = db.from("games").select("*, game_providers(name)", { count: "exact" });
      if (q.provider && q.provider !== "all") {
        const providerId = provIds.get(q.provider);
        if (!providerId)
          return { rows: [], total: 0, isDemo: false, counts, providers, categories };
        query = query.eq("provider_id", providerId);
      }
      if (q.category && q.category !== "all") query = query.eq("category", q.category);
      if (q.status === "Aktif") {
        query = query.eq("active", true);
        if (hasMaint) query = query.eq("maintenance", false);
      }
      if (q.status === "Pasif") query = query.eq("active", false);
      if (q.status === "Bakım") {
        if (!hasMaint) return { rows: [], total: 0, isDemo: false, counts, providers, categories };
        query = query.eq("maintenance", true);
      }
      if (q.from) query = query.gte("added_at", q.from);
      if (q.to) {
        const to = new Date(q.to);
        to.setHours(23, 59, 59, 999);
        query = query.lte("added_at", to.toISOString());
      }
      if (q.search) query = query.ilike("name", `%${q.search}%`);

      const page = Math.max(1, q.page ?? 1);
      const pageSize = q.pageSize ?? 20;
      const from = (page - 1) * pageSize;

      const { data, count, error } = await query
        .order("added_at", { ascending: false })
        .range(from, from + pageSize - 1);
      if (error) throw error;

      const list = (data ?? []) as Array<
        Record<string, unknown> & { game_providers?: { name?: string } | null }
      >;

      const rows: CasinoGame[] = list.map((g) => ({
        id: String(g.id),
        name: String(g.name ?? ""),
        provider: String(g.game_providers?.name ?? "—"),
        category: String(g.category ?? ""),
        // RTP / öne çıkan / bakım: 0009_migration kolonları
        rtp: Number(g.rtp ?? 0),
        status: g.maintenance ? "Bakım" : g.active ? "Aktif" : "Pasif",
        rounds: 0,
        turnover: 0,
        ggr: 0,
        featured: Boolean(g.featured),
        updated_at: String(g.updated_at ?? g.last_sync_at ?? g.added_at ?? ""),
      }));

      return {
        rows,
        total: count ?? rows.length,
        isDemo: false,
        counts,
        providers,
        categories,
      };
    } catch {
      // Supabase hatası → demo veriye düş
    }
  }

  const filtered = DEMO.filter((g) => {
    if (q.provider && q.provider !== "all" && g.provider !== q.provider) return false;
    if (q.category && q.category !== "all" && g.category !== q.category) return false;
    if (q.status && q.status !== "all" && g.status !== q.status) return false;
    if (!inRange(g.updated_at, q.from, q.to)) return false;
    if (!contains([g.name, g.provider, g.category], q.search)) return false;
    return true;
  });

  return {
    ...paginate(filtered, q.page, q.pageSize),
    isDemo: true,
    counts: {
      all: DEMO.length,
      active: DEMO.filter((g) => g.status === "Aktif").length,
      passive: DEMO.filter((g) => g.status === "Pasif").length,
      maintenance: DEMO.filter((g) => g.status === "Bakım").length,
    },
    providers: PROVIDERS,
    categories: [...CATEGORIES],
  };
}
