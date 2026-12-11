import { createServiceClient } from "@/lib/supabase";
import { NOW, int, amount, paginate, contains, username, fullName, type PageSlice } from "./demo";

/**
 * Oyundakiler (/live-players) veri katmanı — anlık oyun oynayan üyeler.
 * Zaman aralığı: 15 dk / 30 dk / 1 saat / 24 saat.
 * Supabase: bets (kind=casino) + members — yapılandırılmamışsa demo.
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
  const db = createServiceClient();

  if (db) {
    try {
      const minutes = RANGE_MINUTES[q.range ?? "1h"] ?? 60;
      const cutoff = new Date(NOW - minutes * 60000).toISOString();

      const { data, error } = await db
        .from("bets")
        .select("member_id, game_name, provider, stake, payout, status, created_at, members(username, first_name, last_name, balance)")
        .eq("kind", "casino")
        .gte("created_at", cutoff)
        .order("created_at", { ascending: false })
        .limit(5000);
      if (error) throw error;

      type Row = Record<string, unknown> & {
        member_id: string;
        members?: {
          username?: string;
          first_name?: string | null;
          last_name?: string | null;
          balance?: number;
        } | null;
      };

      // Üye başına son etkinlik ve toplamlar
      const byMember = new Map<
        string,
        {
          id: string;
          username: string;
          full_name: string;
          balance: number;
          last_game: string;
          provider: string;
          stake: number;
          total_stake: number;
          total_win: number;
          status: LivePlayer["status"];
          last_activity: string;
        }
      >();

      for (const r of (data ?? []) as Row[]) {
        const key = String(r.member_id);
        const member = r.members;
        const nameText =
          `${member?.first_name ?? ""} ${member?.last_name ?? ""}`.trim() ||
          String(member?.username ?? "—");
        const cur = byMember.get(key);
        const stake = Number(r.stake ?? 0);
        const win = Number(r.payout ?? 0);
        if (!cur) {
          byMember.set(key, {
            id: key,
            username: String(member?.username ?? "—"),
            full_name: nameText,
            balance: Number(member?.balance ?? 0),
            last_game: String(r.game_name ?? "—"),
            provider: String(r.provider ?? "—"),
            stake,
            total_stake: stake,
            total_win: win,
            status: r.status === "pending" ? "Bahis bekliyor" : "Oyunda",
            last_activity: String(r.created_at ?? ""),
          });
        } else {
          cur.total_stake += stake;
          cur.total_win += win;
          // data created_at'e göre azalan sıralı → ilk kayıt en yeni
        }
      }

      const all = [...byMember.values()];
      const filtered = all.filter((r) =>
        contains([r.username, r.full_name, r.last_game, r.provider], q.search),
      );

      return {
        ...paginate(filtered, q.page, q.pageSize),
        isDemo: false,
        onlineCount: filtered.length,
      };
    } catch {
      // Supabase hatası → demo veriye düş
    }
  }

  const minutes = RANGE_MINUTES[q.range ?? "1h"] ?? 60;
  const cutoff = NOW - minutes * 60000;

  const filtered = DEMO.filter((r) => {
    if (new Date(r.last_activity).getTime() < cutoff) return false;
    if (!contains([r.username, r.full_name, r.last_game, r.provider], q.search)) return false;
    return true;
  });

  return { ...paginate(filtered, q.page, q.pageSize), isDemo: true, onlineCount: filtered.length };
}
