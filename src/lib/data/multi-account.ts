import { iso, int, paginate, contains, inRange, username, fullName, type PageSlice } from "./demo";

/**
 * Çoklu Hesap Tespiti (/multi-account) veri katmanı.
 * Supabase: members + member_devices kesişimi — demo sürümü.
 */

export interface MultiAccountGroup {
  id: string;
  created_at: string;
  reason: string;
  confidence: number;
  member_count: number;
  members: Array<{ username: string; full_name: string; balance: number; total_deposit: number }>;
  shared: string;
  status: "Açık" | "Doğrulandı" | "Reddedildi";
}

export interface MultiQuery {
  status?: string;
  reason?: string;
  from?: string;
  to?: string;
  search?: string;
  page: number;
  pageSize: number;
}

export interface MultiResult extends PageSlice<MultiAccountGroup> {
  isDemo: boolean;
  counts: { all: number; open: number; confirmed: number; rejected: number };
  totalAccounts: number;
}

const REASONS = ["Aynı IP", "Aynı cihaz parmak izi", "Aynı ödeme yöntemi", "Aynı telefon", "Aynı adres"];

/** Demo gruplar — modül başında üretilir. */
const DEMO: MultiAccountGroup[] = (() => {
  const rows: MultiAccountGroup[] = Array.from({ length: 38 }, (_, i) => {
    const count = int(2, 6);
    const base = i * 3;
    return {
      id: `mac-${200 + i}`,
      created_at: iso(int(0, 60), int(0, 23), int(0, 59)),
      reason: REASONS[i % REASONS.length] as string,
      confidence: int(40, 98),
      member_count: count,
      members: Array.from({ length: count }, (_, j) => ({
        username: username(base + j),
        full_name: fullName(base + j),
        balance: int(0, 40) * 100,
        total_deposit: int(0, 30) * 500,
      })),
      shared: i % 3 === 0 ? `88.245.${int(1, 254)}.${int(1, 254)}` : `TR-DEV-${int(1000, 9999)}`,
      status: i % 6 === 0 ? "Doğrulandı" : i % 9 === 0 ? "Reddedildi" : "Açık",
    };
  });
  return rows.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
})();

export async function getMultiAccounts(q: MultiQuery): Promise<MultiResult> {
  const filtered = DEMO.filter((g) => {
    if (q.status && q.status !== "all" && g.status !== q.status) return false;
    if (q.reason && q.reason !== "all" && g.reason !== q.reason) return false;
    if (!inRange(g.created_at, q.from, q.to)) return false;
    if (
      !contains(
        [g.shared, g.reason, ...g.members.flatMap((m) => [m.username, m.full_name])],
        q.search,
      )
    )
      return false;
    return true;
  });

  return {
    ...paginate(filtered, q.page, q.pageSize),
    isDemo: true,
    counts: {
      all: DEMO.length,
      open: DEMO.filter((g) => g.status === "Açık").length,
      confirmed: DEMO.filter((g) => g.status === "Doğrulandı").length,
      rejected: DEMO.filter((g) => g.status === "Reddedildi").length,
    },
    totalAccounts: DEMO.reduce((s, g) => s + g.member_count, 0),
  };
}
