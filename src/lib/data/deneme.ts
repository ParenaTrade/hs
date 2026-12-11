import { createServiceClient } from "@/lib/supabase";
import { iso, int, paginate, contains, inRange, username, fullName, type PageSlice } from "./demo";

/**
 * Deneme Bonusu Paneli (/deneme-bonusu-panel) veri katmanı.
 * Supabase: bonus_grants (source=trial) + members (0001_init.sql) — yapılandırılmamışsa demo.
 */

/** bonus_grants.status → sayfadaki Türkçe etiket. */
const STATUS_LABELS: Record<string, string> = {
  active: "Verildi",
  completed: "Çevrim Tamamlandı",
  forfeited: "İptal",
};

/** Sayfadaki Türkçe etiket → bonus_grants.status. */
const STATUS_VALUES: Record<string, string> = Object.fromEntries(
  Object.entries(STATUS_LABELS).map(([value, label]) => [label, value]),
);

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
  const db = createServiceClient();

  if (db) {
    try {
      // Tüm deneme bonusu grant'ları (istatistikler + sayfalar için)
      const statsRes = await db
        .from("bonus_grants")
        .select("status, granted_amount")
        .eq("source", "trial");
      if (statsRes.error) throw statsRes.error;
      const allRows = (statsRes.data ?? []) as { status: string; granted_amount: number }[];

      const counts: Record<string, number> = { all: allRows.length };
      for (const s of STATUSES) {
        counts[s] = allRows.filter((r) => (STATUS_LABELS[r.status] ?? r.status) === s).length;
      }
      const sumStatus = (label: string) =>
        allRows
          .filter((r) => (STATUS_LABELS[r.status] ?? r.status) === label)
          .reduce((acc, r) => acc + Number(r.granted_amount ?? 0), 0);
      const totals = {
        granted: sumStatus("Verildi"),
        converted: sumStatus("Çevrim Tamamlandı"),
        cancelled: sumStatus("İptal") + sumStatus("Reddedildi"),
      };

      // Şemada "Reddedildi" durumu yok
      if (q.status === "Reddedildi") {
        return { rows: [], total: 0, isDemo: false, counts, totals };
      }

      let query = db
        .from("bonus_grants")
        .select("*, members(username, first_name, last_name)", { count: "exact" })
        .eq("source", "trial");
      if (q.status && q.status !== "all") {
        query = query.eq("status", STATUS_VALUES[q.status] ?? q.status);
      }
      if (q.from) query = query.gte("granted_at", q.from);
      if (q.to) {
        const to = new Date(q.to);
        to.setHours(23, 59, 59, 999);
        query = query.lte("granted_at", to.toISOString());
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
        .order("granted_at", { ascending: false })
        .range(from, from + pageSize - 1);
      if (error) throw error;

      const list = (data ?? []) as Array<
        Record<string, unknown> & {
          members?: { username?: string; first_name?: string | null; last_name?: string | null } | null;
        }
      >;

      const rows: DenemeGrant[] = list.map((r) => {
        const granted = Number(r.granted_amount ?? 0);
        const nameText =
          `${r.members?.first_name ?? ""} ${r.members?.last_name ?? ""}`.trim() ||
          String(r.members?.username ?? "—");
        const statusKey = String(r.status ?? "");
        return {
          id: String(r.id),
          created_at: String(r.granted_at ?? ""),
          username: String(r.members?.username ?? "—"),
          full_name: nameText,
          amount: granted,
          status: (STATUS_LABELS[statusKey] ?? statusKey) as DenemeGrant["status"],
          wagered: Number(r.turns_used ?? 0),
          // Çevrim tutarı şemada yok; asgari 1 ile bölme hatası önlenir
          required: Math.max(1, granted),
          expires_at: String(r.updated_at ?? r.granted_at ?? ""),
          ip: "—", // bonus_grants tablosunda IP kolonu yok
        };
      });

      return { rows, total: count ?? rows.length, isDemo: false, counts, totals };
    } catch {
      // Supabase hatası → demo veriye düş
    }
  }

  const filtered = DEMO.filter((r) => {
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
