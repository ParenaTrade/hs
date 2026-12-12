import { createServiceClient } from "@/lib/supabase";
import { iso, int, amount, paginate, contains, inRange, type PageSlice } from "./demo";

/**
 * Pragmatic Play (/pragmatic-games) veri katmanı.
 * Supabase: games + game_providers (pragmatic) — yapılandırılmamışsa demo.
 */

export interface PragmaticGame {
  id: string;
  name: string;
  category: string;
  rtp: number;
  volatility: "Düşük" | "Orta" | "Yüksek";
  max_win: number;
  status: "Aktif" | "Pasif" | "Bakım";
  rounds: number;
  turnover: number;
  payouts: number;
  ggr: number;
  last_round_at: string;
}

export interface PragmaticQuery {
  category?: string;
  status?: string;
  from?: string;
  to?: string;
  search?: string;
  page: number;
  pageSize: number;
}

export interface PragmaticResult extends PageSlice<PragmaticGame> {
  isDemo: boolean;
  counts: { all: number; active: number; passive: number; maintenance: number };
  totals: { rounds: number; turnover: number; ggr: number };
}

const CATEGORIES = ["Slot", "Canlı Casino", "Masa Oyunları", "Jackpot", "Drop & Win"];
const NAMES = [
  "Sweet Bonanza", "Gates of Olympus", "Sugar Rush", "Big Bass Bonanza",
  "The Dog House Megaways", "Starlight Princess", "Buffalo King", "Wolf Gold",
  "Fire Joker", "Book of the Fallen", "Madame Destiny Megaways", "Release the Kraken",
  "Fruit Party", "Wild West Gold", "John Hunter and the Book of Tut", "Curse of the Werewolf",
  "Pirate Gold", "Great Rhino Megaways", "Chilli Heat", "Mustang Gold",
];

const VOLATILITY: PragmaticGame["volatility"][] = ["Düşük", "Orta", "Yüksek"];

/** Demo Pragmatic oyunları — modül başında üretilir. */
const DEMO: PragmaticGame[] = NAMES.map((name, i) => {
  const rounds = int(4000, 980000);
  const turnover = amount(50000, 4200000);
  const payouts = turnover * (0.86 + Math.random() * 0.09);
  return {
    id: `pg-${i}`,
    name,
    category: CATEGORIES[i % CATEGORIES.length] as string,
    rtp: Math.round((94 + Math.random() * 3.5) * 100) / 100,
    volatility: VOLATILITY[i % 3] as PragmaticGame["volatility"],
    max_win: [5000, 10000, 21175, 50000, 100000][i % 5] as number,
    status: i % 9 === 0 ? "Bakım" : i % 13 === 0 ? "Pasif" : "Aktif",
    rounds,
    turnover,
    payouts,
    ggr: turnover - payouts,
    last_round_at: iso(int(0, 3), int(0, 23), int(0, 59)),
  };
});

export async function getPragmatic(q: PragmaticQuery): Promise<PragmaticResult> {
  const db = createServiceClient();

  if (db) {
    try {
      const provRes = await db.from("game_providers").select("id, slug, name");
      if (provRes.error) throw provRes.error;
      const providerIds = (provRes.data ?? [])
        .filter((p: { slug: string; name: string }) =>
          `${p.slug} ${p.name}`.toLocaleLowerCase("tr-TR").includes("pragmatic"),
        )
        .map((p: { id: string }) => String(p.id));

      const emptyCounts = { all: 0, active: 0, passive: 0, maintenance: 0 };
      const emptyTotals = { rounds: 0, turnover: 0, ggr: 0 };
      if (providerIds.length === 0) {
        // Pragmatic sağlayıcısı tanımlı değil → gerçek veriyle boş liste
        return { rows: [], total: 0, isDemo: false, counts: emptyCounts, totals: emptyTotals };
      }

      const [allRes, activeRes] = await Promise.all([
        db.from("games").select("id", { count: "exact", head: true }).in("provider_id", providerIds),
        db
          .from("games")
          .select("id", { count: "exact", head: true })
          .in("provider_id", providerIds)
          .eq("active", true),
      ]);
      const all = allRes.count ?? 0;
      const active = activeRes.count ?? 0;
      const counts = { all, active, passive: all - active, maintenance: 0 };

      // Şemada "bakım" durumu yok → boş sonuç
      if (q.status === "Bakım") {
        return { rows: [], total: 0, isDemo: false, counts, totals: emptyTotals };
      }

      let query = db
        .from("games")
        .select("*", { count: "exact" })
        .in("provider_id", providerIds);
      if (q.category && q.category !== "all") query = query.eq("category", q.category);
      if (q.status === "Aktif") query = query.eq("active", true);
      if (q.status === "Pasif") query = query.eq("active", false);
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

      const visible = ((data ?? []) as Record<string, unknown>[]).filter((g) => {
        if (q.status && q.status !== "all" && (g.active ? "Aktif" : "Pasif") !== q.status) return false;
        return true;
      });

      const rows: PragmaticGame[] = visible.map((g) => ({
        id: String(g.id),
        name: String(g.name ?? ""),
        category: String(g.category ?? ""),
        // RTP / volatilite / maksimum kazanç / tur istatistikleri şemada yok
        rtp: 0,
        volatility: "Orta",
        max_win: 0,
        status: g.active ? "Aktif" : "Pasif",
        rounds: 0,
        turnover: 0,
        payouts: 0,
        ggr: 0,
        last_round_at: String(g.last_sync_at ?? g.added_at ?? ""),
      }));

      return { rows, total: count ?? rows.length, isDemo: false, counts, totals: emptyTotals };
    } catch {
      // Supabase hatası → demo veriye düş
    }
  }

  const filtered = DEMO.filter((g) => {
    if (q.category && q.category !== "all" && g.category !== q.category) return false;
    if (q.status && q.status !== "all" && g.status !== q.status) return false;
    if (!inRange(g.last_round_at, q.from, q.to)) return false;
    if (!contains([g.name, g.category], q.search)) return false;
    return true;
  });

  const sum = (f: (g: PragmaticGame) => number) => DEMO.reduce((s, g) => s + f(g), 0);

  return {
    ...paginate(filtered, q.page, q.pageSize),
    isDemo: true,
    counts: {
      all: DEMO.length,
      active: DEMO.filter((g) => g.status === "Aktif").length,
      passive: DEMO.filter((g) => g.status === "Pasif").length,
      maintenance: DEMO.filter((g) => g.status === "Bakım").length,
    },
    totals: { rounds: sum((g) => g.rounds), turnover: sum((g) => g.turnover), ggr: sum((g) => g.ggr) },
  };
}
