import { iso, int, amount, paginate, contains, inRange, type PageSlice } from "./demo";

/**
 * Casino Oyunları (/casino-games) veri katmanı.
 * Supabase: games tablosu (0001_init.sql) — demo sürümü.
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
  };
}
