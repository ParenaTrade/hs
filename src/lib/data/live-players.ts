import { NOW, int, amount, paginate, contains, username, fullName, type PageSlice } from "./demo";

/**
 * Oyundakiler (/live-players) veri katmanı — anlık oyun oynayan üyeler.
 * Zaman aralığı: 15 dk / 30 dk / 1 saat / 24 saat.
 */

export interface LivePlayer {
  id: string;
  status: "Oyunda" | "Bahis bekliyor";
  username: string;
  full_name: string;
  last_game: string;
  provider: string;
  stake: number;
  total_stake: number;
  total_win: number;
  balance: number;
  last_activity: string; // ISO
}

export interface LiveQuery {
  range?: string;
  search?: string;
  page: number;
  pageSize: number;
}

export interface LiveResult extends PageSlice<LivePlayer> {
  isDemo: boolean;
  onlineCount: number;
}

const GAMES = [
  ["Sweet Bonanza", "PRAGMATIC"],
  ["Gates of Olympus", "PRAGMATIC"],
  ["Blackjack VIP", "EVOLUTION"],
  ["Roulette Live", "EVOLUTION"],
  ["Book of Dead", "PLAYNGO"],
  ["Rulet", "EZUGI"],
  ["Big Bass Bonanza", "PRAGMATIC"],
  ["Fire Joker", "PLAYNGO"],
] as const;

const RANGE_MINUTES: Record<string, number> = {
  "15m": 15,
  "30m": 30,
  "1h": 60,
  "24h": 1440,
};

/** Demo canlı oyuncular — modül başında üretilir. */
const DEMO: LivePlayer[] = (() => {
  const rows: LivePlayer[] = Array.from({ length: 46 }, (_, i) => {
    const g = GAMES[i % GAMES.length] as readonly [string, string];
    const minutesAgo = int(0, 1500);
    return {
      id: `lv-${i}`,
      status: i % 5 === 0 ? "Bahis bekliyor" : "Oyunda",
      username: username(i),
      full_name: fullName(i),
      last_game: g[0],
      provider: g[1],
      stake: amount(5, 1200),
      total_stake: amount(200, 45000),
      total_win: amount(0, 52000),
      balance: amount(0, 40000),
      last_activity: new Date(NOW - minutesAgo * 60000).toISOString(),
    };
  });
  return rows.sort((a, b) => (a.last_activity < b.last_activity ? 1 : -1));
})();

export async function getLivePlayers(q: LiveQuery): Promise<LiveResult> {
  const minutes = RANGE_MINUTES[q.range ?? "1h"] ?? 60;
  const cutoff = NOW - minutes * 60000;

  const filtered = DEMO.filter((r) => {
    if (new Date(r.last_activity).getTime() < cutoff) return false;
    if (!contains([r.username, r.full_name, r.last_game, r.provider], q.search)) return false;
    return true;
  });

  return { ...paginate(filtered, q.page, q.pageSize), isDemo: true, onlineCount: filtered.length };
}
