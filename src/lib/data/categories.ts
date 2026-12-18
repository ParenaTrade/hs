import { createServiceClient } from "@/lib/supabase";
import { iso, int, amount, paginate, contains, type PageSlice } from "./demo";

/**
 * Oyun Kategorileri (/game-categories) veri katmanı.
 * Supabase: games.category kırılımı (0001_init.sql) — yapılandırılmamışsa demo.
 */

const CASINO_CATEGORIES = [
  "Slot",
  "Canlı Casino",
  "Masa Oyunları",
  "Jackpot",
  "Crash",
  "Kazı Kazan",
  "Poker",
  "Bingo",
  "Drop & Win",
];

const SPORT_HINTS = ["spor", "bahis", "espor", "sanal"];

const ICONS: Record<string, string> = {
  Slot: "🎰",
  "Canlı Casino": "🎲",
  "Masa Oyunları": "♠",
  Jackpot: "💰",
  Crash: "🚀",
  "Kazı Kazan": "🎟",
  Poker: "♦",
  Bingo: "🎱",
};

function categoryKind(name: string): "Casino" | "Spor" | "Diğer" {
  const lower = name.toLocaleLowerCase("tr-TR");
  if (SPORT_HINTS.some((h) => lower.includes(h))) return "Spor";
  if (CASINO_CATEGORIES.includes(name)) return "Casino";
  return "Diğer";
}

function slugify(name: string): string {
  const map: Record<string, string> = { ı: "i", İ: "i", ş: "s", ğ: "g", ç: "c", ö: "o", ü: "u" };
  return name
    .split("")
    .map((ch) => map[ch] ?? ch)
    .join("")
    .toLocaleLowerCase("tr-TR")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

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
  const db = createServiceClient();

  if (db) {
    try {
      // 1) Gerçek kategori tanımları (game_categories — 0009_migration)
      // Tablo henüz yoksa hata yutulur → oyunlardan türetilen listeye düşülür
      let defs: Array<Record<string, unknown>> | null = null;
      try {
        const dRes = await db
          .from("game_categories")
          .select("*")
          .order("sort_order", { ascending: true });
        if (!dRes.error) defs = dRes.data as Array<Record<string, unknown>>;
      } catch {
        defs = null;
      }

      const { data: games, error: gErr } = await db.from("games").select("category, added_at");
      if (gErr) throw gErr;

      const stats = new Map<string, { count: number; last: string }>();
      for (const g of games ?? []) {
        const name = String((g as { category?: string }).category ?? "").trim() || "Diğer";
        const added = String((g as { added_at?: string }).added_at ?? "");
        const cur = stats.get(name) ?? { count: 0, last: "" };
        cur.count += 1;
        if (added > cur.last) cur.last = added;
        stats.set(name, cur);
      }

      let rows: CategoryRow[];

      if ((defs ?? []).length > 0) {
        rows = (defs ?? []).map((d: Record<string, unknown>) => {
          const name = String(d.name ?? "");
          const s = stats.get(name);
          return {
            id: String(d.id),
            name,
            slug: String(d.slug ?? slugify(name)),
            kind: (String(d.kind ?? "Casino") as CategoryRow["kind"]),
            game_count: s?.count ?? 0,
            sort_order: Number(d.sort_order ?? 0),
            visible: d.visible !== false,
            icon: String(d.icon ?? ICONS[name] ?? "🎲"),
            turnover_30d: 0,
            updated_at: s?.last ?? String(d.updated_at ?? d.created_at ?? ""),
          };
        });
        // Tanımda olmayan ama oyunlarda görünen kategoriler de listelensin
        const known = new Set(rows.map((r) => r.name));
        for (const [name, s] of stats) {
          if (known.has(name)) continue;
          rows.push({
            id: `cat-${slugify(name)}`,
            name,
            slug: slugify(name),
            kind: categoryKind(name),
            game_count: s.count,
            sort_order: 900,
            visible: true,
            icon: ICONS[name] ?? "🎲",
            turnover_30d: 0,
            updated_at: s.last,
          });
        }
      } else {
        // Tablo boşsa (migration henüz uygulanmadı) oyunlardan türet
        rows = [...stats.entries()]
          .sort((a, b) => a[0].localeCompare(b[0], "tr"))
          .map(([name, s], i) => ({
            id: `cat-${slugify(name)}`,
            name,
            slug: slugify(name),
            kind: categoryKind(name),
            game_count: s.count,
            sort_order: (i + 1) * 10,
            visible: true,
            icon: ICONS[name] ?? "🎲",
            turnover_30d: 0,
            updated_at: s.last,
          }));
      }

      const filtered = rows.filter((c) => {
        if (q.kind && q.kind !== "all" && c.kind !== q.kind) return false;
        if (q.visible === "visible" && !c.visible) return false;
        if (q.visible === "hidden" && c.visible) return false;
        if (!contains([c.name, c.slug], q.search)) return false;
        return true;
      });

      return {
        ...paginate(filtered, q.page, q.pageSize),
        isDemo: false,
        counts: {
          all: rows.length,
          visible: rows.filter((r) => r.visible).length,
          hidden: rows.filter((r) => !r.visible).length,
        },
      };
    } catch {
      // Supabase hatası → demo veriye düş
    }
  }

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
