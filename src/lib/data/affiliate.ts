import { createServiceClient } from "@/lib/supabase";
import { paginate, contains, inRange, type PageSlice } from "./demo";

/**
 * Ortaklar (/affiliate) veri katmanı.
 * Supabase: members (referral_of) + referral_claims + transactions.
 * Ortak = en az bir üyeyi davet etmiş üye. Komisyon referral_claims'ten,
 * yatırım davet edilen üyelerin onaylı yatırımlarından toplanır.
 */

export interface AffiliateRow {
  id: string;
  username: string;
  full_name: string;
  level: string;
  referral_count: number;
  active_players: number;
  total_deposit: number;
  commission_rate: number;
  commission_earned: number;
  commission_paid: number;
  status: "Aktif" | "Pasif" | "İnceleniyor";
  created_at: string;
}

export interface AffiliateQuery {
  status?: string;
  level?: string;
  from?: string;
  to?: string;
  search?: string;
  page: number;
  pageSize: number;
}

export interface AffiliateResult extends PageSlice<AffiliateRow> {
  isDemo: boolean;
  counts: { all: number; active: number; passive: number; reviewing: number };
  totals: { commission: number; paid: number; deposit: number };
}

const LEVELS = ["Standart", "Bronz", "Gümüş", "Altın", "Platin"];
const RATE_BY_LEVEL: Record<string, number> = {
  Standart: 15,
  Bronz: 20,
  Gümüş: 25,
  Altın: 30,
  Platin: 35,
};

/** Davet sayısına göre seviye (vip_levels ile eşleşmeyen, saf türetme). */
function levelOf(referralCount: number): string {
  if (referralCount >= 150) return "Platin";
  if (referralCount >= 50) return "Altın";
  if (referralCount >= 20) return "Gümüş";
  if (referralCount >= 5) return "Bronz";
  return "Standart";
}

const isoDaysAgo = (days: number) => new Date(Date.now() - days * 86400_000).toISOString();

/** Demo ortaklar — db yoksa/hata olursa modül başında üretilir. */
const DEMO: AffiliateRow[] = Array.from({ length: 24 }, (_, i) => {
  const refs = 3 + i * 7;
  const level = levelOf(refs);
  const deposit = 25000 + i * 137500;
  const rate = RATE_BY_LEVEL[level] as number;
  const earned = Math.round(deposit * (rate / 100) * 0.12 * 100) / 100;
  return {
    id: `aff-${i}`,
    username: `ortak${i + 1}`,
    full_name: `Ortak Üye ${i + 1}`,
    level,
    referral_count: refs,
    active_players: Math.max(1, Math.round(refs * 0.4)),
    total_deposit: deposit,
    commission_rate: rate,
    commission_earned: earned,
    commission_paid: i % 4 === 0 ? 0 : Math.round(earned * 0.6 * 100) / 100,
    status: i % 9 === 0 ? "İnceleniyor" : i % 13 === 0 ? "Pasif" : "Aktif",
    created_at: isoDaysAgo(30 + i * 11),
  };
});

function countsOf(rows: AffiliateRow[]) {
  return {
    all: rows.length,
    active: rows.filter((r) => r.status === "Aktif").length,
    passive: rows.filter((r) => r.status === "Pasif").length,
    reviewing: rows.filter((r) => r.status === "İnceleniyor").length,
  };
}

function totalsOf(rows: AffiliateRow[]) {
  return {
    commission: rows.reduce((s, r) => s + r.commission_earned, 0),
    paid: rows.reduce((s, r) => s + r.commission_paid, 0),
    deposit: rows.reduce((s, r) => s + r.total_deposit, 0),
  };
}

export async function getAffiliates(q: AffiliateQuery): Promise<AffiliateResult> {
  const db = createServiceClient();

  if (db) {
    try {
      /* 1) Davet eden → davet edilen eşlemesi */
      const invRes = await db
        .from("members")
        .select("id, referral_of")
        .not("referral_of", "is", null)
        .limit(20000);
      if (invRes.error) throw invRes.error;
      const invites = (invRes.data ?? []) as Array<{ id: string; referral_of: string }>;

      const referrerOf = new Map<string, string>(); // davet edilen üye → ortak
      const refCount = new Map<string, number>();
      for (const row of invites) {
        if (!row.referral_of) continue;
        referrerOf.set(row.id, row.referral_of);
        refCount.set(row.referral_of, (refCount.get(row.referral_of) ?? 0) + 1);
      }

      /* 2) Ortak üye kartları */
      const refIds = [...refCount.keys()];
      const membersById = new Map<
        string,
        { username: string; full_name: string; status: string; created_at: string; is_online: boolean }
      >();
      let activePlayers = new Map<string, number>();

      if (refIds.length > 0) {
        const mRes = await db
          .from("members")
          .select("id, username, first_name, last_name, status, created_at, is_online")
          .in("id", refIds)
          .limit(5000);
        if (mRes.error) throw mRes.error;
        for (const m of mRes.data ?? []) {
          membersById.set(String(m.id), {
            username: String(m.username ?? ""),
            full_name:
              `${m.first_name ?? ""} ${m.last_name ?? ""}`.trim() || String(m.username ?? ""),
            status: String(m.status ?? "active"),
            created_at: String(m.created_at ?? ""),
            is_online: Boolean(m.is_online),
          });
        }

        /* 3) Davet edilen üyelerin durumu (aktif oyuncu) */
        const referredIds = [...referrerOf.keys()];
        const chunkSize = 500;
        const counters = new Map<string, number>();
        for (let i = 0; i < referredIds.length; i += chunkSize) {
          const chunk = referredIds.slice(i, i + chunkSize);
          const rRes = await db
            .from("members")
            .select("id, referral_of, is_online, last_login_at")
            .in("id", chunk)
            .limit(chunkSize);
          if (rRes.error) throw rRes.error;
          for (const r of rRes.data ?? []) {
            const ref = String(r.referral_of ?? "");
            if (!ref) continue;
            const recent =
              Boolean(r.is_online) ||
              (r.last_login_at
                ? Date.now() - new Date(String(r.last_login_at)).getTime() < 30 * 86400_000
                : false);
            if (recent) counters.set(ref, (counters.get(ref) ?? 0) + 1);
          }
        }
        activePlayers = counters;
      }

      /* 4) Komisyon (referral_claims) */
      const earned = new Map<string, number>();
      const paid = new Map<string, number>();
      const pending = new Set<string>();
      const cRes = await db
        .from("referral_claims")
        .select("member_id, amount, status")
        .limit(20000);
      if (cRes.error) throw cRes.error;
      for (const c of cRes.data ?? []) {
        const ref = referrerOf.get(String(c.member_id));
        if (!ref) continue;
        const amount = Number(c.amount ?? 0);
        if (c.status === "reset") continue;
        earned.set(ref, (earned.get(ref) ?? 0) + amount);
        if (c.status === "paid") paid.set(ref, (paid.get(ref) ?? 0) + amount);
        if (c.status === "requested") pending.add(ref);
      }

      /* 5) Davet edilenlerin onaylı yatırımları */
      const deposits = new Map<string, number>();
      const dRes = await db
        .from("transactions")
        .select("member_id, amount")
        .eq("type", "deposit")
        .eq("status", "approved")
        .limit(20000);
      if (dRes.error) throw dRes.error;
      for (const t of dRes.data ?? []) {
        const ref = referrerOf.get(String(t.member_id));
        if (!ref) continue;
        deposits.set(ref, (deposits.get(ref) ?? 0) + Number(t.amount ?? 0));
      }

      /* 6) Satırları kur */
      const all: AffiliateRow[] = refIds.map((id) => {
        const m = membersById.get(id);
        const count = refCount.get(id) ?? 0;
        const level = levelOf(count);
        const suspended = m?.status === "suspended" || m?.status === "deleted";
        const status: AffiliateRow["status"] = suspended
          ? "Pasif"
          : pending.has(id)
            ? "İnceleniyor"
            : "Aktif";
        return {
          id,
          username: m?.username ?? "—",
          full_name: m?.full_name ?? "—",
          level,
          referral_count: count,
          active_players: activePlayers.get(id) ?? 0,
          total_deposit: deposits.get(id) ?? 0,
          commission_rate: RATE_BY_LEVEL[level] as number,
          commission_earned: earned.get(id) ?? 0,
          commission_paid: paid.get(id) ?? 0,
          status,
          created_at: m?.created_at ?? "",
        };
      });

      const filtered = all.filter((a) => {
        if (q.status && q.status !== "all" && a.status !== q.status) return false;
        if (q.level && q.level !== "all" && a.level !== q.level) return false;
        if (!inRange(a.created_at, q.from, q.to)) return false;
        if (!contains([a.username, a.full_name, a.level], q.search)) return false;
        return true;
      });

      return {
        ...paginate(filtered, q.page, q.pageSize),
        isDemo: false,
        counts: countsOf(all),
        totals: totalsOf(all),
      };
    } catch {
      // Supabase hatası → demo veriye düş
    }
  }

  const filtered = DEMO.filter((a) => {
    if (q.status && q.status !== "all" && a.status !== q.status) return false;
    if (q.level && q.level !== "all" && a.level !== q.level) return false;
    if (!inRange(a.created_at, q.from, q.to)) return false;
    if (!contains([a.username, a.full_name, a.level], q.search)) return false;
    return true;
  });

  return {
    ...paginate(filtered, q.page, q.pageSize),
    isDemo: true,
    counts: countsOf(DEMO),
    totals: totalsOf(DEMO),
  };
}
