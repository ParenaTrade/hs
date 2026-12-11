import { createServiceClient } from "@/lib/supabase";
import type { Member } from "@/lib/types";

export interface MemberQuery {
  search?: string;
  status?: string; // active | suspended | deleted | all
  verification?: string; // verified | unverified | all
  from?: string;
  to?: string;
  minBalance?: string;
  maxBalance?: string;
  sort?: "balance" | "created";
  page?: number;
  pageSize?: number;
}

export interface MemberResult {
  rows: Member[];
  total: number;
  stats: { total: number; active: number; suspended: number; unverified: number; new7d: number; balance: number };
  isDemo: boolean;
}

const NAMES: [string, string][] = [
  ["kerem", "kral"], ["herakles", "test01"], ["mehmet", "yiğit"], ["ali", "karanlık"],
  ["veli", "yıldız"], ["ayşe", "demir"], ["fatma", "kaya"], ["emre", "çelik"],
  ["can", "öztürk"], ["deniz", "arslan"], ["burak", "şahin"], ["onur", "doğan"],
  ["selin", "yılmaz"], ["ece", "aksoy"], ["mert", "kılıç"], ["kaan", "özer"],
  ["zeynep", "polat"], ["irem", "koç"], ["efe", "bozkurt", ], ["nil", "turan"],
];

const TAGSETS = [["Yeni Üye"], ["Yüksek Risk"], ["Düşük Risk"], ["Bonus Kısıtlı"], []];

function makeDemoMembers(): Member[] {
  return NAMES.map(([first, last], i) => {
    const username = `${first}${i % 3 === 0 ? "_" : ""}${last}${i > 14 ? i : ""}`.toLowerCase().replace(/\s/g, "");
    const r = ((i * 37) % 100) / 100;
    const daysAgo = (i * 3) % 120;
    return {
      id: `6b15${(i + 1).toString().padStart(2, "0")}84729864fd4a3142e4${(i + 10).toString(16)}`,
      username,
      email: `${username}@mail.com`,
      phone: `05${(300000000 + i * 1234567).toString().slice(0, 9)}`,
      tckn: i % 4 === 0 ? null : `${10000000000 + i * 987654321}`.slice(0, 11),
      first_name: first,
      last_name: last,
      status: i % 11 === 0 ? "suspended" : "active",
      verification: i % 3 === 0 ? "verified" : i % 5 === 0 ? "pending" : "unverified",
      balance: Math.round(r * 15000 * 100) / 100,
      vip_code: ["BRONZ", "GUMUS", "ALTIN", "ELMAS"][i % 4],
      tags: TAGSETS[i % TAGSETS.length],
      restrictions: {},
      is_online: i % 7 === 0,
      last_login_at: new Date(Date.now() - (i % 5) * 86400000).toISOString(),
      created_at: new Date(Date.now() - daysAgo * 86400000).toISOString(),
      updated_at: new Date().toISOString(),
    };
  });
}

const DEMO = makeDemoMembers();

/** Demo istatistikleri için sabit an: render sırasında Date.now() çağırmamak adına
 * (Cache Components prerender doğrulaması değişken değerleri bayraklar). */
const DEMO_NOW = Date.now();

export async function getMembers(q: MemberQuery): Promise<MemberResult> {
  const db = createServiceClient();

  if (db) {
    try {
      let query = db.from("members").select("*", { count: "exact" });
      if (q.status && q.status !== "all") query = query.eq("status", q.status);
      if (q.verification && q.verification !== "all") query = query.eq("verification", q.verification);
      if (q.from) query = query.gte("created_at", q.from);
      if (q.to) {
        const to = new Date(q.to);
        to.setHours(23, 59, 59, 999);
        query = query.lte("created_at", to.toISOString());
      }
      if (q.minBalance) query = query.gte("balance", Number(q.minBalance));
      if (q.maxBalance) query = query.lte("balance", Number(q.maxBalance));
      if (q.search) query = query.or(`username.ilike.%${q.search}%,email.ilike.%${q.search}%`);

      const page = Math.max(1, q.page ?? 1);
      const pageSize = q.pageSize ?? 20;
      const from = (page - 1) * pageSize;
      const order = q.sort === "balance" ? "balance" : "created_at";

      const { data, count, error } = await query
        .order(order, { ascending: false })
        .range(from, from + pageSize - 1);

      if (error) throw error;
      return {
        rows: (data ?? []) as Member[],
        total: count ?? 0,
        stats: { total: count ?? 0, active: 0, suspended: 0, unverified: 0, new7d: 0, balance: 0 },
        isDemo: false,
      };
    } catch {
      // demo'ya düş
    }
  }

  // ---- Demo ----
  let out = DEMO;
  if (q.status && q.status !== "all") out = out.filter((m) => m.status === q.status);
  if (q.verification && q.verification !== "all") {
    out = out.filter((m) =>
      q.verification === "verified"
        ? m.verification === "verified"
        : m.verification !== "verified",
    );
  }
  if (q.search) {
    const s = q.search.toLowerCase();
    out = out.filter(
      (m) =>
        m.username.toLowerCase().includes(s) ||
        (m.email ?? "").toLowerCase().includes(s) ||
        (m.tckn ?? "").includes(s) ||
        (m.phone ?? "").includes(s),
    );
  }
  if (q.from) {
    const from = new Date(q.from).getTime();
    out = out.filter((m) => new Date(m.created_at).getTime() >= from);
  }
  if (q.to) {
    const to = new Date(q.to).setHours(23, 59, 59, 999);
    out = out.filter((m) => new Date(m.created_at).getTime() <= to);
  }
  if (q.minBalance) out = out.filter((m) => m.balance >= Number(q.minBalance));
  if (q.maxBalance) out = out.filter((m) => m.balance <= Number(q.maxBalance));
  if (q.sort === "balance") out = [...out].sort((a, b) => b.balance - a.balance);

  const stats = {
    total: DEMO.length,
    active: DEMO.filter((m) => m.status === "active").length,
    suspended: DEMO.filter((m) => m.status === "suspended").length,
    unverified: DEMO.filter((m) => m.verification !== "verified").length,
    new7d: DEMO.filter((m) => DEMO_NOW - new Date(m.created_at).getTime() < 7 * 86400000).length,
    balance: DEMO.reduce((s, m) => s + m.balance, 0),
  };

  const page = Math.max(1, q.page ?? 1);
  const pageSize = q.pageSize ?? 20;
  const start = (page - 1) * pageSize;

  return { rows: out.slice(start, start + pageSize), total: out.length, stats, isDemo: true };
}
