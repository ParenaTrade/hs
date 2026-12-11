import { iso, int, paginate, contains, inRange, username, fullName, type PageSlice } from "./demo";

/**
 * Deneme Bonusu Paneli (/deneme-bonusu-panel) veri katmanı.
 * Supabase: bonus_grants (promo=deneme) — demo sürümü.
 */

export interface DenemeGrant {
  id: string;
  created_at: string;
  username: string;
  full_name: string;
  amount: number;
  status: "Verildi" | "Çevrim Tamamlandı" | "İptal" | "Reddedildi";
  wagered: number;
  required: number;
  expires_at: string;
  ip: string;
}

export interface DenemeQuery {
  status?: string;
  from?: string;
  to?: string;
  search?: string;
  page: number;
  pageSize: number;
}

export interface DenemeResult extends PageSlice<DenemeGrant> {
  isDemo: boolean;
  counts: Record<string, number>;
  totals: { granted: number; converted: number; cancelled: number };
}

const STATUSES: DenemeGrant["status"][] = ["Verildi", "Çevrim Tamamlandı", "İptal", "Reddedildi"];

/** Demo deneme bonusu kayıtları — modül başında üretilir. */
const DEMO: DenemeGrant[] = (() => {
  const rows: DenemeGrant[] = Array.from({ length: 210 }, (_, i) => {
    const bonus = pickBonus();
    const required = bonus * 10;
    return {
      id: `dnm-${1200 + i}`,
      created_at: iso(int(0, 45), int(0, 23), int(0, 59)),
      username: username(int(0, 19)),
      full_name: fullName(int(0, 19)),
      amount: bonus,
      status: i % 6 === 0 ? "Çevrim Tamamlandı" : i % 11 === 0 ? "İptal" : i % 17 === 0 ? "Reddedildi" : "Verildi",
      wagered: int(0, 100) * required * 0.01,
      required,
      expires_at: iso(int(0, 45), int(0, 23), int(0, 59)),
      ip: `${int(1, 223)}.${int(0, 255)}.${int(0, 255)}.${int(1, 254)}`,
    };
  });
  return rows.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
})();

function pickBonus(): number {
  const options = [50, 100, 150, 200, 300];
  return options[Math.floor(Math.random() * options.length)] as number;
}

export async function getDeneme(q: DenemeQuery): Promise<DenemeResult> {
  const filtered = DEMO.filter((r) => {
    if (q.status && q.status !== "all" && r.status !== q.status) return false;
    if (!inRange(r.created_at, q.from, q.to)) return false;
    if (!contains([r.username, r.full_name, r.ip], q.search)) return false;
    return true;
  });

  const counts: Record<string, number> = { all: DEMO.length };
  for (const s of STATUSES) counts[s] = DEMO.filter((r) => r.status === s).length;

  const sum = (s: DenemeGrant["status"]) =>
    DEMO.filter((r) => r.status === s).reduce((acc, r) => acc + r.amount, 0);

  return {
    ...paginate(filtered, q.page, q.pageSize),
    isDemo: true,
    counts,
    totals: { granted: sum("Verildi"), converted: sum("Çevrim Tamamlandı"), cancelled: sum("İptal") + sum("Reddedildi") },
  };
}
