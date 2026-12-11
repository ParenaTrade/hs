import { iso, int, amount, paginate, contains, inRange, type PageSlice } from "./demo";

/**
 * Pragmatic Play (/pragmatic-games) veri katmanı.
 * Supabase: games + game_providers (provider=PRAGMATIC) — demo sürümü.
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
