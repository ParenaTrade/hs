import { createServiceClient } from "@/lib/supabase";
import { iso, int, paginate, contains, inRange, username, fullName, type PageSlice } from "./demo";

/**
 * Çoklu Hesap Tespiti (/multi-account) veri katmanı.
 * Supabase: member_devices + members kesişimi (0001_init.sql) — yapılandırılmamışsa demo.
 * Gruplar IP ve cihaz parmak izi üzerinden sunucudan gelen kayıtlardan türetilir.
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
  const db = createServiceClient();

  if (db) {
    try {
      const devRes = await db
        .from("member_devices")
        .select(
          "ip, fingerprint, last_seen_at, member_id, members(username, first_name, last_name, balance)",
        )
        .order("last_seen_at", { ascending: false })
        .limit(5000);
      if (devRes.error) throw devRes.error;

      type DevRow = {
        ip?: string | null;
        fingerprint?: string | null;
        last_seen_at: string;
        member_id: string;
        members?: {
          username?: string;
          first_name?: string | null;
          last_name?: string | null;
          balance?: number;
        } | null;
      };

      const devices = (devRes.data ?? []) as DevRow[];

      const buildGroups = (key: "ip" | "fingerprint", reason: string, confidence: number) => {
        const buckets = new Map<string, { seen: string; members: Map<string, MultiAccountGroup["members"][number]> }>();
        for (const d of devices) {
          const value = d[key];
          if (!value) continue;
          const bucketKey = String(value);
          const bucket = buckets.get(bucketKey) ?? { seen: "", members: new Map() };
          if (d.last_seen_at > bucket.seen) bucket.seen = d.last_seen_at;
          const m = d.members;
          bucket.members.set(d.member_id, {
            username: String(m?.username ?? "—"),
            full_name:
              `${m?.first_name ?? ""} ${m?.last_name ?? ""}`.trim() ||
              String(m?.username ?? "—"),
            balance: Number(m?.balance ?? 0),
            total_deposit: 0, // yatırım toplamı bu görünümde hesaplanmıyor
          });
          buckets.set(bucketKey, bucket);
        }

        const groups: MultiAccountGroup[] = [];
        for (const [value, bucket] of buckets) {
          if (bucket.members.size < 2) continue;
          groups.push({
            id: `${key}-${value}`,
            created_at: bucket.seen,
            reason,
            confidence,
            member_count: bucket.members.size,
            members: [...bucket.members.values()],
            shared: value,
            status: "Açık", // inceleme durumu şemada tutulmuyor
          });
        }
        return groups;
      };

      const allGroups = [
        ...buildGroups("fingerprint", "Aynı cihaz parmak izi", 92),
        ...buildGroups("ip", "Aynı IP", 68),
      ].sort((a, b) => (a.created_at < b.created_at ? 1 : -1));

      const filtered = allGroups.filter((g) => {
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
        isDemo: false,
        counts: {
          all: allGroups.length,
          open: allGroups.filter((g) => g.status === "Açık").length,
          confirmed: allGroups.filter((g) => g.status === "Doğrulandı").length,
          rejected: allGroups.filter((g) => g.status === "Reddedildi").length,
        },
        totalAccounts: allGroups.reduce((s, g) => s + g.member_count, 0),
      };
    } catch {
      // Supabase hatası → demo veriye düş
    }
  }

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
