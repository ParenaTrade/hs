import { iso, int, paginate, contains, inRange, type PageSlice } from "./demo";

/**
 * Operatörler (/operators) veri katmanı.
 * Supabase: operators tablosu (0001_init.sql) — demo sürümü.
 */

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
