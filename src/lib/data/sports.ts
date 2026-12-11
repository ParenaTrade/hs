import { iso, int, amount, paginate, contains, inRange, username, type PageSlice } from "./demo";

/**
 * Spor Bahisleri (/sports-bets) veri katmanı.
 * Supabase: bets (category=sport) — demo sürümü.
 */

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
