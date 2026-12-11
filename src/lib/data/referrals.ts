import { iso, int, amount, paginate, contains, inRange, username, type PageSlice } from "./demo";

/**
 * Referans Talepleri (/referral-claims) veri katmanı.
 * Supabase: referral_claims tablosu (0001_init.sql) — demo sürümü.
 */

export interface ReferralClaim {
  id: string;
  created_at: string;
  username: string;
  referrer: string;
  reward: number;
  status: "Beklemede" | "Onaylandı" | "Reddedildi";
  wagering_required: number;
  note: string;
}

export interface ReferralQuery {
  status?: string;
  from?: string;
  to?: string;
  search?: string;
  page: number;
  pageSize: number;
}

export interface ReferralResult extends PageSlice<ReferralClaim> {
  isDemo: boolean;
  counts: { all: number; pending: number; approved: number; rejected: number };
  totals: { approved_amount: number; pending_amount: number };
}

const NOTES = [
  "İlk yatırımını tamamladı",
  "Doğrulama bekleniyor",
  "Aynı IP tespit edildi",
  "Otomatik onay",
  "Çevrim şartı sağlanmadı",
];

/** Demo referans talepleri — modül başında üretilir. */
const DEMO: ReferralClaim[] = (() => {
  const rows: ReferralClaim[] = Array.from({ length: 128 }, (_, i) => {
    const reward = amount(100, 5000);
    const status: ReferralClaim["status"] =
      i % 7 === 0 ? "Reddedildi" : i % 3 === 0 ? "Beklemede" : "Onaylandı";
    return {
      id: `rfc-${600 + i}`,
      created_at: iso(int(0, 60), int(0, 23), int(0, 59)),
      username: username(int(0, 19)),
      referrer: username(int(0, 19)),
      reward,
      status,
      wagering_required: reward * 5,
      note: NOTES[i % NOTES.length] as string,
    };
  });
  return rows.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
})();

export async function getReferralClaims(q: ReferralQuery): Promise<ReferralResult> {
  const filtered = DEMO.filter((r) => {
    if (q.status && q.status !== "all" && r.status !== q.status) return false;
    if (!inRange(r.created_at, q.from, q.to)) return false;
    if (!contains([r.username, r.referrer, r.note], q.search)) return false;
    return true;
  });

  const sum = (s: ReferralClaim["status"]) =>
    DEMO.filter((r) => r.status === s).reduce((acc, r) => acc + r.reward, 0);

  return {
    ...paginate(filtered, q.page, q.pageSize),
    isDemo: true,
    counts: {
      all: DEMO.length,
      pending: DEMO.filter((r) => r.status === "Beklemede").length,
      approved: DEMO.filter((r) => r.status === "Onaylandı").length,
      rejected: DEMO.filter((r) => r.status === "Reddedildi").length,
    },
    totals: { approved_amount: sum("Onaylandı"), pending_amount: sum("Beklemede") },
  };
}
