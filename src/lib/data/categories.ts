import { iso, int, amount, paginate, contains, type PageSlice } from "./demo";

/**
 * Oyun Kategorileri (/game-categories) veri katmanı.
 * Supabase: games.category kırılımı + kategori tanımları — demo.
 */

export interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  kind: "Casino" | "Spor" | "Diğer";
  game_count: number;
  sort_order: number;
  visible: boolean;
  icon: string;
  turnover_30d: number;
  updated_at: string;
}

export interface CategoryQuery {
  kind?: string;
  visible?: string;
  search?: string;
  page: number;
  pageSize: number;
}

export interface CategoryResult extends PageSlice<CategoryRow> {
  isDemo: boolean;
  counts: { all: number; visible: number; hidden: number };
}

const SEED: Array<[string, string, "Casino" | "Spor" | "Diğer", string]> = [
  ["Slot", "slot", "Casino", "🎰"],
  ["Canlı Casino", "canli-casino", "Casino", "🎲"],
  ["Masa Oyunları", "masa-oyunlari", "Casino", "♠"],
  ["Jackpot", "jackpot", "Casino", "💰"],
  ["Crash Oyunları", "crash", "Casino", "🚀"],
  ["Kazı Kazan", "kazi-kazan", "Casino", "🎟"],
  ["Spor Bahisleri", "spor", "Spor", "⚽"],
  ["Canlı Bahis", "canli-bahis", "Spor", "📺"],
  ["E-Spor", "espor", "Spor", "🎮"],
  ["Sanal Bahis", "sanal", "Spor", "🏇"],
  ["Poker", "poker", "Casino", "♦"],
  ["Bingo", "bingo", "Diğer", "🎱"],
];

/** Demo kategoriler — modül başında üretilir. */
const DEMO: CategoryRow[] = SEED.map(([name, slug, kind, icon], i) => ({
  id: `cat-${i}`,
  name,
  slug,
  kind,
  game_count: int(4, 380),
  sort_order: (i + 1) * 10,
  visible: i % 5 !== 4,
  icon,
  turnover_30d: amount(25000, 9800000),
  updated_at: iso(int(0, 60), int(0, 23), int(0, 59)),
}));

export async function getCategories(q: CategoryQuery): Promise<CategoryResult> {
  const filtered = DEMO.filter((c) => {
    if (q.kind && q.kind !== "all" && c.kind !== q.kind) return false;
    if (q.visible === "visible" && !c.visible) return false;
    if (q.visible === "hidden" && c.visible) return false;
    if (!contains([c.name, c.slug], q.search)) return false;
    return true;
  });

  return {
    ...paginate(filtered, q.page, q.pageSize),
    isDemo: true,
    counts: {
      all: DEMO.length,
      visible: DEMO.filter((c) => c.visible).length,
      hidden: DEMO.filter((c) => !c.visible).length,
    },
  };
}
