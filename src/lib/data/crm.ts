import { createServiceClient } from "@/lib/supabase";
import {
  NOW,
  iso,
  int,
  amount,
  paginate,
  contains,
  inRange,
  username,
  fullName,
  type PageSlice,
} from "./demo";

/**
 * CRM (/crm) veri katmanı — segment bazlı üye kırılımı.
 * Supabase: members + transactions (0001_init.sql) — yapılandırılmamışsa demo.
 */

export interface CrmRow {
  id: string;
  username: string;
  full_name: string;
  email: string;
  phone: string;
  balance: number;
  total_deposit: number;
  last_deposit: string | null;
  created_at: string;
  last_login_at: string | null;
  birth_date: string | null;
  risk: "Yüksek" | "Düşük" | "—";
}

export interface CrmQuery {
  segment?: string;
  from?: string;
  to?: string;
  search?: string;
  page: number;
  pageSize: number;
}

export interface CrmResult extends PageSlice<CrmRow> {
  isDemo: boolean;
  counts: Record<string, number>;
}

export const CRM_SEGMENTS = [
  { value: "investors", label: "Yatırım Yapanlar" },
  { value: "no-deposit", label: "Hiç Yatırım Yapmayanlar" },
  { value: "birthday", label: "Doğum Günü" },
  { value: "passive", label: "Pasif Kullanıcılar" },
  { value: "new", label: "Yeni Üyeler" },
  { value: "high-balance", label: "Yüksek Bakiye" },
  { value: "loss-risk", label: "Kayıp Riski" },
];

/** Demo CRM kayıtları — modül başında üretilir. */
const DEMO: CrmRow[] = (() => {
  const rows: CrmRow[] = Array.from({ length: 160 }, (_, i) => {
    const totalDeposit = i % 4 === 0 ? 0 : amount(250, 85000);
    const daysAgo = int(0, 720);
    const age = int(18, 62);
    const birthYear = new Date(NOW).getFullYear() - age;
    return {
      id: `crm-${i}`,
      username: username(i),
      full_name: fullName(i),
      email: `${username(i)}@example.com`,
      phone: `5${int(100, 999)} ${int(100, 999)} ${int(10, 99)} ${int(10, 99)}`,
      balance: amount(0, 65000),
      total_deposit: totalDeposit,
      last_deposit: totalDeposit > 0 ? iso(int(1, 180), int(0, 23), int(0, 59)) : null,
      created_at: iso(daysAgo, int(0, 23), int(0, 59)),
      last_login_at: int(0, 30) === 0 ? null : iso(int(0, 30), int(0, 23), int(0, 59)),
      birth_date: `${birthYear}-${String(int(1, 12)).padStart(2, "0")}-${String(int(1, 28)).padStart(2, "0")}`,
      risk: totalDeposit > 30000 ? "Yüksek" : totalDeposit > 0 ? "Düşük" : "—",
    };
  });
  return rows.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
})();

const TODAY_MONTH_DAY = () => {
  const d = new Date(NOW);
  return `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

function matchSegment(row: CrmRow, segment: string): boolean {
  const md = TODAY_MONTH_DAY();
  switch (segment) {
    case "investors":
      return row.total_deposit > 0;
    case "no-deposit":
      return row.total_deposit === 0;
    case "birthday":
      return row.birth_date?.slice(5) === md;
    case "passive":
      return row.last_login_at === null;
    case "new": {
      const created = new Date(row.created_at).getTime();
      return NOW - created < 30 * 86400000;
    }
    case "high-balance":
      return row.balance >= 10000;
    case "loss-risk":
      return row.balance < 50 && row.total_deposit > 5000;
    default:
      return true;
  }
}

export async function getCrm(q: CrmQuery): Promise<CrmResult> {
  const db = createServiceClient();

  if (db) {
    try {
      const [membersRes, depRes] = await Promise.all([
        db
          .from("members")
          .select("id, username, first_name, last_name, email, phone, balance, created_at, last_login_at, tags"),
        db
          .from("transactions")
          .select("member_id, try_amount, amount, created_at")
          .eq("type", "deposit")
          .eq("status", "approved"),
      ]);
      if (membersRes.error) throw membersRes.error;
      if (depRes.error) throw depRes.error;

      const depositTotal = new Map<string, number>();
      const lastDeposit = new Map<string, string>();
      for (const d of depRes.data ?? []) {
        const key = String((d as { member_id?: string }).member_id ?? "");
        if (!key) continue;
        const amt =
          Number((d as { try_amount?: number | null }).try_amount ?? 0) ||
          Number((d as { amount?: number }).amount ?? 0);
        depositTotal.set(key, (depositTotal.get(key) ?? 0) + amt);
        const at = String((d as { created_at?: string }).created_at ?? "");
        if (at > (lastDeposit.get(key) ?? "")) lastDeposit.set(key, at);
      }

      const rows: CrmRow[] = ((membersRes.data ?? []) as Record<string, unknown>[]).map((m) => {
        const id = String(m.id);
        const totalDeposit = depositTotal.get(id) ?? 0;
        const tags = Array.isArray(m.tags) ? (m.tags as string[]) : [];
        const risk: CrmRow["risk"] = tags.includes("Yüksek Risk")
          ? "Yüksek"
          : tags.includes("Düşük Risk")
            ? "Düşük"
            : totalDeposit > 30000
              ? "Yüksek"
              : totalDeposit > 0
                ? "Düşük"
                : "—";
        return {
          id,
          username: String(m.username ?? ""),
          full_name: `${m.first_name ?? ""} ${m.last_name ?? ""}`.trim() || String(m.username ?? ""),
          email: String(m.email ?? ""),
          phone: String(m.phone ?? ""),
          balance: Number(m.balance ?? 0),
          total_deposit: totalDeposit,
          last_deposit: lastDeposit.get(id) ?? null,
          created_at: String(m.created_at ?? ""),
          last_login_at: m.last_login_at ? String(m.last_login_at) : null,
          birth_date: null, // members tablosunda doğum tarihi kolonu yok
          risk,
        };
      });

      const segment = q.segment && q.segment !== "all" ? q.segment : "all";

      const filtered = rows.filter((r) => {
        if (!matchSegment(r, segment)) return false;
        if (!inRange(r.created_at, q.from, q.to)) return false;
        if (!contains([r.username, r.full_name, r.email, r.phone], q.search)) return false;
        return true;
      });

      const counts: Record<string, number> = { all: rows.length };
      for (const s of CRM_SEGMENTS) counts[s.value] = rows.filter((r) => matchSegment(r, s.value)).length;

      return { ...paginate(filtered, q.page, q.pageSize), isDemo: false, counts };
    } catch {
      // Supabase hatası → demo veriye düş
    }
  }

  const segment = q.segment && q.segment !== "all" ? q.segment : "all";

  const filtered = DEMO.filter((r) => {
    if (!matchSegment(r, segment)) return false;
    if (!inRange(r.created_at, q.from, q.to)) return false;
    if (!contains([r.username, r.full_name, r.email, r.phone], q.search)) return false;
    return true;
  });

  const counts: Record<string, number> = { all: DEMO.length };
  for (const s of CRM_SEGMENTS) counts[s.value] = DEMO.filter((r) => matchSegment(r, s.value)).length;

  return { ...paginate(filtered, q.page, q.pageSize), isDemo: true, counts };
}
