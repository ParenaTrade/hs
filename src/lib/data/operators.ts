import { createServiceClient } from "@/lib/supabase";
import { NOW, iso, int, paginate, contains, inRange, type PageSlice } from "./demo";

/**
 * Operatörler (/operators) veri katmanı.
 * Supabase: operators + activity_logs (0001_init.sql) — yapılandırılmamışsa demo.
 */

/** operator_role (enum) → sayfadaki Türkçe etiket. */
const ROLE_LABELS: Record<string, string> = {
  admin: "Süper Admin",
  finance: "Finans",
  support: "Canlı Destek",
  marketing: "Pazarlama",
  viewer: "Görüntüleyici",
};

/** Sayfadaki Türkçe etiket → operator_role (enum). */
const ROLE_VALUES: Record<string, string> = Object.fromEntries(
  Object.entries(ROLE_LABELS).map(([value, label]) => [label, value]),
);

const ROLE_LIST = Object.values(ROLE_LABELS);

export interface OperatorRow {
  id: string;
  username: string;
  full_name: string;
  email: string;
  role: string;
  status: "Aktif" | "Pasif" | "Askıya Alındı";
  last_login_at: string | null;
  last_ip: string | null;
  created_at: string;
  two_factor: boolean;
  action_count_7d: number;
}

export interface OperatorQuery {
  status?: string;
  role?: string;
  from?: string;
  to?: string;
  search?: string;
  page: number;
  pageSize: number;
}

export interface OperatorResult extends PageSlice<OperatorRow> {
  isDemo: boolean;
  counts: { all: number; active: number; passive: number; suspended: number };
  roles: string[];
}

const ROLES = ["Süper Admin", "Finans", "Operasyon", "Canlı Destek", "Görüntüleyici", "Risk Uzmanı"];

const SEED: Array<[string, string]> = [
  ["adminriven", "Riven Admin"],
  ["finans.ayse", "Ayşe Kaya"],
  ["oper.mert", "Mert Demir"],
  ["admin.can", "Can Şahin"],
  ["destek.can", "Elif Doğan"],
  ["risk.efe", "Efe Yılmaz"],
  ["finans.zeynep", "Zeynep Çelik"],
  ["oper.burak", "Burak Aydın"],
  ["izleyici.selin", "Selin Arslan"],
  ["pazarlama.can", "Can Öztürk"],
  ["oper.kerem", "Kerem Kılıç"],
  ["destek.sude", "Sude Şahin"],
];

/** Demo operatörler — modül başında üretilir. */
const DEMO: OperatorRow[] = SEED.map(([username, full_name], i) => {
  const status: OperatorRow["status"] =
    i === 8 ? "Pasif" : i === 11 ? "Askıya Alındı" : "Aktif";
  return {
    id: `opr-${i}`,
    username,
    full_name,
    email: `${username}@heraklesbet.com`,
    role: ROLES[i % ROLES.length] as string,
    status,
    last_login_at: status === "Pasif" ? null : iso(int(0, 5), int(0, 23), int(0, 59)),
    last_ip: status === "Pasif" ? null : `${int(1, 223)}.${int(0, 255)}.${int(0, 255)}.${int(1, 254)}`,
    created_at: iso(int(60, 1200), int(0, 23), int(0, 59)),
    two_factor: i % 3 !== 0,
    action_count_7d: int(0, 900),
  };
});

export async function getOperators(q: OperatorQuery): Promise<OperatorResult> {
  const db = createServiceClient();

  if (db) {
    try {
      // Son 7 günün işlem sayıları (activity_logs.operator = operators.username)
      const weekAgo = new Date(NOW - 7 * 86400000).toISOString();
      const [logsRes, allRes, activeRes, passiveRes] = await Promise.all([
        db.from("activity_logs").select("operator, created_at").gte("created_at", weekAgo),
        db.from("operators").select("id", { count: "exact", head: true }),
        db.from("operators").select("id", { count: "exact", head: true }).eq("active", true),
        db.from("operators").select("id", { count: "exact", head: true }).eq("active", false),
      ]);
      if (logsRes.error) throw logsRes.error;

      const actionCount = new Map<string, number>();
      for (const l of logsRes.data ?? []) {
        const key = String((l as { operator?: string }).operator ?? "");
        actionCount.set(key, (actionCount.get(key) ?? 0) + 1);
      }

      const all = allRes.count ?? 0;
      const active = activeRes.count ?? 0;
      const passive = passiveRes.count ?? 0;
      const counts = { all, active, passive, suspended: 0 };

      // Şemada "askıya alındı" durumu yok (yalnızca active bayrağı) → boş sonuç
      if (q.status === "Askıya Alındı") {
        return { rows: [], total: 0, isDemo: false, counts, roles: ROLE_LIST };
      }

      let query = db.from("operators").select("*", { count: "exact" });
      if (q.status === "Pasif") query = query.eq("active", false);
      if (q.status === "Aktif") query = query.eq("active", true);
      if (q.role && q.role !== "all") query = query.eq("role", ROLE_VALUES[q.role] ?? q.role);
      if (q.from) query = query.gte("created_at", q.from);
      if (q.to) {
        const to = new Date(q.to);
        to.setHours(23, 59, 59, 999);
        query = query.lte("created_at", to.toISOString());
      }
      if (q.search) {
        query = query.or(
          `username.ilike.%${q.search}%,full_name.ilike.%${q.search}%,email.ilike.%${q.search}%`,
        );
      }

      const page = Math.max(1, q.page ?? 1);
      const pageSize = q.pageSize ?? 20;
      const from = (page - 1) * pageSize;

      const { data, count, error } = await query
        .order("created_at", { ascending: false })
        .range(from, from + pageSize - 1);
      if (error) throw error;

      const rows: OperatorRow[] = ((data ?? []) as Record<string, unknown>[]).map((r) => {
        const username = String(r.username ?? "");
        const roleKey = String(r.role ?? "");
        return {
          id: String(r.id),
          username,
          full_name: String(r.full_name ?? ""),
          email: String(r.email ?? ""),
          role: ROLE_LABELS[roleKey] ?? roleKey,
          status: r.active ? "Aktif" : "Pasif",
          last_login_at: r.last_login_at ? String(r.last_login_at) : null,
          last_ip: null, // operators tablosunda IP kolonu yok
          created_at: String(r.created_at ?? ""),
          two_factor: Boolean(r.totp_enabled),
          action_count_7d: actionCount.get(username) ?? 0,
        };
      });

      return {
        rows,
        total: count ?? rows.length,
        isDemo: false,
        counts,
        roles: ROLE_LIST,
      };
    } catch {
      // Supabase hatası → demo veriye düş
    }
  }

  const filtered = DEMO.filter((o) => {
    if (q.status && q.status !== "all" && o.status !== q.status) return false;
    if (q.role && q.role !== "all" && o.role !== q.role) return false;
    if (!inRange(o.created_at, q.from, q.to)) return false;
    if (!contains([o.username, o.full_name, o.email, o.role], q.search)) return false;
    return true;
  });

  return {
    ...paginate(filtered, q.page, q.pageSize),
    isDemo: true,
    counts: {
      all: DEMO.length,
      active: DEMO.filter((o) => o.status === "Aktif").length,
      passive: DEMO.filter((o) => o.status === "Pasif").length,
      suspended: DEMO.filter((o) => o.status === "Askıya Alındı").length,
    },
    roles: ROLES,
  };
}
