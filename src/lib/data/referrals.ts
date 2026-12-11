import { createServiceClient } from "@/lib/supabase";
import { iso, int, amount, paginate, contains, inRange, username, type PageSlice } from "./demo";

/**
 * Referans Talepleri (/referral-claims) veri katmanı.
 * Supabase: referral_claims + members (0001_init.sql) — yapılandırılmamışsa demo.
 */

/** referral_status (enum) → sayfadaki Türkçe etiket. */
const STATUS_LABELS: Record<string, string> = {
  requested: "Beklemede",
  paid: "Onaylandı",
  reset: "Reddedildi",
};

/** Sayfadaki Türkçe etiket → referral_status (enum). */
const STATUS_VALUES: Record<string, string> = Object.fromEntries(
  Object.entries(STATUS_LABELS).map(([value, label]) => [label, value]),
);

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
  const db = createServiceClient();

  if (db) {
    try {
      const statsRes = await db.from("referral_claims").select("status, amount");
      if (statsRes.error) throw statsRes.error;
      const allRows = (statsRes.data ?? []) as { status: string; amount: number }[];

      const counts = {
        all: allRows.length,
        pending: allRows.filter((r) => r.status === "requested").length,
        approved: allRows.filter((r) => r.status === "paid").length,
        rejected: allRows.filter((r) => r.status === "reset").length,
      };
      const sumStatus = (s: string) =>
        allRows.filter((r) => r.status === s).reduce((acc, r) => acc + Number(r.amount ?? 0), 0);
      const totals = { approved_amount: sumStatus("paid"), pending_amount: sumStatus("requested") };

      let query = db
        .from("referral_claims")
        .select("*, members(username, referral_of)", { count: "exact" });

      if (q.status && q.status !== "all") {
        query = query.eq("status", STATUS_VALUES[q.status] ?? q.status);
      }
      if (q.from) query = query.gte("requested_at", q.from);
      if (q.to) {
        const to = new Date(q.to);
        to.setHours(23, 59, 59, 999);
        query = query.lte("requested_at", to.toISOString());
      }
      if (q.search) {
        const hits = await db.from("members").select("id").ilike("username", `%${q.search}%`);
        if (hits.error) throw hits.error;
        const ids = (hits.data ?? []).map((m: { id: string }) => m.id);
        if (ids.length === 0) return { rows: [], total: 0, isDemo: false, counts, totals };
        query = query.in("member_id", ids);
      }

      const page = Math.max(1, q.page ?? 1);
      const pageSize = q.pageSize ?? 20;
      const from = (page - 1) * pageSize;

      const { data, count, error } = await query
        .order("requested_at", { ascending: false })
        .range(from, from + pageSize - 1);
      if (error) throw error;

      const list = (data ?? []) as Array<{
        id: string;
        requested_at: string;
        amount: number;
        status: string;
        period: string;
        members: { username?: string; referral_of?: string | null } | null;
      }>;

      // Davet eden (referral_of → members.id) kullanıcı adları
      const refIds = [
        ...new Set(
          list
            .map((r) => r.members?.referral_of as string | null | undefined)
            .filter((v): v is string => Boolean(v)),
        ),
      ];
      const refNames = new Map<string, string>();
      if (refIds.length > 0) {
        const refs = await db.from("members").select("id, username").in("id", refIds);
        if (refs.error) throw refs.error;
        for (const m of refs.data ?? []) refNames.set(String(m.id), String(m.username ?? ""));
      }

      const rows: ReferralClaim[] = list.map((r) => ({
        id: String(r.id),
        created_at: String(r.requested_at ?? ""),
        username: String(r.members?.username ?? "—"),
        referrer: refNames.get(String(r.members?.referral_of ?? "")) ?? "—",
        reward: Number(r.amount ?? 0),
        status: (STATUS_LABELS[r.status] ?? String(r.status)) as ReferralClaim["status"],
        wagering_required: 0,
        note: String(r.period ?? ""),
      }));

      return { rows, total: count ?? rows.length, isDemo: false, counts, totals };
    } catch {
      // Supabase hatası → demo veriye düş
    }
  }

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
