import { createServiceClient } from "@/lib/supabase";
import { iso, int, amount, paginate, contains, inRange, username, type PageSlice } from "./demo";

/**
 * Spor Bahisleri (/sports-bets) veri katmanı.
 * Supabase: bets (kind=sports) + members (0001_init.sql) — yapılandırılmamışsa demo.
 */

/** bet_status (enum) → sayfadaki Türkçe etiket. */
const STATUS_LABELS: Record<string, string> = {
  pending: "Beklemede",
  won: "Kazandı",
  lost: "Kaybetti",
  cashout: "Kazandı",
  cancelled: "İptal",
};

/** Sayfadaki Türkçe etiket → bet_status (enum). */
const STATUS_VALUES: Record<string, string> = {
  Beklemede: "pending",
  Kazandı: "won",
  Kaybetti: "lost",
  İptal: "cancelled",
};

export interface SportBet {
  id: string;
  created_at: string;
  username: string;
  match: string;
  league: string;
  market: string;
  selection: string;
  odds: number;
  stake: number;
  potential: number;
  status: "Beklemede" | "Kazandı" | "Kaybetti" | "İptal";
  settle_at: string | null;
}

export interface SportBetQuery {
  status?: string;
  league?: string;
  from?: string;
  to?: string;
  search?: string;
  page: number;
  pageSize: number;
}

export interface SportBetResult extends PageSlice<SportBet> {
  isDemo: boolean;
  counts: { all: number; pending: number; won: number; lost: number };
  totals: { stake: number; payout: number };
}

const LEAGUES = [
  "Süper Lig", "Premier Lig", "La Liga", "Serie A", "Bundesliga",
  "Ligue 1", "Şampiyonlar Ligi", "EuroLeague", "NBA", "ATP Tour",
];

const MARKETS = ["Maç Sonucu", "Alt/Üst", "Handikap", "Çifte Şans", "Korner", "İlk Yari", "Oyuncu Bahsi"];

const SELECTIONS = ["Ev Sahibi", "Deplasman", "Beraberlik", "2.5 Üst", "2.5 Alt", "Ev Sahibi +1", "Deplasman -1"];

const TEAMS: Array<[string, string]> = [
  ["Galatasaray", "Fenerbahçe"], ["Beşiktaş", "Trabzonspor"], ["Manchester City", "Arsenal"],
  ["Real Madrid", "Barcelona"], ["Bayern Münih", "Dortmund"], ["Inter", "Milan"],
  ["Liverpool", "Chelsea"], ["Paris SG", "Marsilya"], ["Juventus", "Napoli"],
  ["Anadolu Efes", "Fenerbahçe Beko"], ["Boston Celtics", "LA Lakers"],
];

const STATUS: SportBet["status"][] = ["Beklemede", "Kazandı", "Kaybetti", "İptal"];

/** Demo spor bahisleri — modül başında üretilir. */
const DEMO: SportBet[] = (() => {
  const rows: SportBet[] = Array.from({ length: 180 }, (_, i) => {
    const t = TEAMS[i % TEAMS.length] as [string, string];
    const status = i % 9 === 0 ? "İptal" : i % 4 === 0 ? "Beklemede" : STATUS[1 + (i % 2)] as SportBet["status"];
    const stake = amount(20, 15000);
    const odds = Math.round((1.25 + Math.random() * 6.5) * 100) / 100;
    return {
      id: `sbet-${2000 + i}`,
      created_at: iso(int(0, 30), int(0, 23), int(0, 59)),
      username: username(int(0, 19)),
      match: `${t[0]} - ${t[1]}`,
      league: LEAGUES[i % LEAGUES.length] as string,
      market: MARKETS[i % MARKETS.length] as string,
      selection: SELECTIONS[i % SELECTIONS.length] as string,
      odds,
      stake,
      potential: Math.round(stake * odds * 100) / 100,
      status,
      settle_at: status === "Beklemede" ? iso(-int(1, 3), int(0, 23), int(0, 59)) : null,
    };
  });
  return rows.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
})();

export async function getSportBets(q: SportBetQuery): Promise<SportBetResult> {
  const db = createServiceClient();

  if (db) {
    try {
      // İstatistikler + toplamlar (hafif sorgu)
      const statsQuery = () => {
        let s = db.from("bets").select("status, stake, payout").eq("kind", "sports");
        if (q.from) s = s.gte("created_at", q.from);
        if (q.to) {
          const to = new Date(q.to);
          to.setHours(23, 59, 59, 999);
          s = s.lte("created_at", to.toISOString());
        }
        return s;
      };
      const statsRes = await statsQuery();
      if (statsRes.error) throw statsRes.error;
      const allRows = (statsRes.data ?? []) as {
        status: string;
        stake: number;
        payout: number;
      }[];

      const labelOf = (s: string) => STATUS_LABELS[s] ?? s;
      const counts = {
        all: allRows.length,
        pending: allRows.filter((r) => r.status === "pending").length,
        won: allRows.filter((r) => r.status === "won" || r.status === "cashout").length,
        lost: allRows.filter((r) => r.status === "lost").length,
      };
      const totals = {
        stake: allRows.reduce((s, r) => s + Number(r.stake ?? 0), 0),
        payout: allRows
          .filter((r) => r.status === "won" || r.status === "cashout")
          .reduce((s, r) => s + Number(r.payout ?? 0), 0),
      };

      let query = db
        .from("bets")
        .select("*, members(username)", { count: "exact" })
        .eq("kind", "sports");
      if (q.status && q.status !== "all") {
        query = query.eq("status", STATUS_VALUES[q.status] ?? q.status);
      }
      if (q.league && q.league !== "all") query = query.eq("provider", q.league);
      if (q.from) query = query.gte("created_at", q.from);
      if (q.to) {
        const to = new Date(q.to);
        to.setHours(23, 59, 59, 999);
        query = query.lte("created_at", to.toISOString());
      }
      if (q.search) {
        const hits = await db.from("members").select("id").ilike("username", `%${q.search}%`);
        if (hits.error) throw hits.error;
        const ids = (hits.data ?? []).map((m: { id: string }) => m.id);
        if (ids.length > 0) {
          query = query.in("member_id", ids);
        } else {
          query = query.or(
            `market.ilike.%${q.search}%,selection.ilike.%${q.search}%,provider.ilike.%${q.search}%`,
          );
        }
      }

      const page = Math.max(1, q.page ?? 1);
      const pageSize = q.pageSize ?? 20;
      const from = (page - 1) * pageSize;

      const { data, count, error } = await query
        .order("created_at", { ascending: false })
        .range(from, from + pageSize - 1);
      if (error) throw error;

      const list = (data ?? []) as Array<
        Record<string, unknown> & { members?: { username?: string } | null }
      >;

      const rows: SportBet[] = list.map((r) => {
        const stake = Number(r.stake ?? 0);
        const odds = r.odds == null ? null : Number(r.odds);
        const statusKey = String(r.status ?? "");
        return {
          id: String(r.id),
          created_at: String(r.created_at ?? ""),
          username: String(r.members?.username ?? "—"),
          // Maç/lig kolonları şemada yok; market ve sağlayıcı gösterilir
          match: String(r.market ?? r.game_name ?? "—"),
          league: String(r.provider ?? "—"),
          market: String(r.market ?? "—"),
          selection: String(r.selection ?? "—"),
          odds: odds ?? 0,
          stake,
          potential: Number(r.payout ?? 0),
          status: (labelOf(statusKey) ?? statusKey) as SportBet["status"],
          settle_at: null, // çözülme zamanı şemada yok
        };
      });

      return { rows, total: count ?? rows.length, isDemo: false, counts, totals };
    } catch {
      // Supabase hatası → demo veriye düş
    }
  }

  const filtered = DEMO.filter((b) => {
    if (q.status && q.status !== "all" && b.status !== q.status) return false;
    if (q.league && q.league !== "all" && b.league !== q.league) return false;
    if (!inRange(b.created_at, q.from, q.to)) return false;
    if (!contains([b.username, b.match, b.league, b.market, b.selection], q.search)) return false;
    return true;
  });

  const won = DEMO.filter((b) => b.status === "Kazandı");
  return {
    ...paginate(filtered, q.page, q.pageSize),
    isDemo: true,
    counts: {
      all: DEMO.length,
      pending: DEMO.filter((b) => b.status === "Beklemede").length,
      won: won.length,
      lost: DEMO.filter((b) => b.status === "Kaybetti").length,
    },
    totals: {
      stake: DEMO.reduce((s, b) => s + b.stake, 0),
      payout: won.reduce((s, b) => s + b.potential, 0),
    },
  };
}
