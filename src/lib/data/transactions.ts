import { createServiceClient } from "@/lib/supabase";
import type { Transaction } from "@/lib/types";

/**
 * Finans listeleri (Yatırımlar / Çekimler).
 * Supabase yapılandırılmışsa gerçek sorgu, değilse demo veri.
 */

export interface TxnQuery {
  status?: string; // pending | approved | rejected | all
  search?: string;
  from?: string;
  to?: string;
  min?: string;
  max?: string;
  page?: number;
  pageSize?: number;
}

export interface TxnResult {
  rows: (Transaction & { username: string })[];
  total: number;
  isDemo: boolean;
}

const USERS = [
  "keremkral", "herakles_test01", "miho27", "karanlik1975", "veys300",
  "xnisa", "saho42", "sevo0227", "buse8507", "ebabil", "0101kara",
  "marie34", "canpar0", "deniz45", "ayse_k", "hakan1907",
];

const ASSETS = ["TRY", "USDT", "BTC", "ETH"];
const PROVIDERS = ["LacosPay", "LacosCrypto", "bank", "manual"];

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

function makeDemo(type: "deposit" | "withdrawal"): (Transaction & { username: string })[] {
  const rnd = seeded(type === "deposit" ? 42 : 77);
  const statuses: Transaction["status"][] = ["approved", "approved", "approved", "pending", "rejected", "approved", "pending", "approved", "rejected", "approved", "approved", "pending", "approved", "rejected", "approved", "approved", "pending", "approved"];
  return statuses.map((status, i) => {
    const r = rnd();
    const isTry = type === "deposit" ? r > 0.4 : r > 0.6;
    const amount = type === "deposit"
      ? Math.round((50 + r * 48000) * 100) / 100
      : Math.round((250 + r * 300000) * 100) / 100;
    const daysAgo = Math.floor(r * 10);
    const created = new Date(Date.now() - daysAgo * 86400000 - i * 3600000);
    return {
      id: `${type}-${i + 1}`,
      member_id: `m-${i % USERS.length}`,
      username: USERS[i % USERS.length],
      type,
      status,
      asset: isTry ? "TRY" : ASSETS[Math.floor(r * (ASSETS.length - 1)) + 1],
      amount,
      try_amount: isTry ? amount : Math.round(amount * 34.2 * 100) / 100,
      provider: isTry ? "bank" : PROVIDERS[Math.floor(r * 3)],
      provider_ref: isTry ? null : `TX-${Math.floor(r * 1e9).toString(36).toUpperCase()}`,
      meta: {},
      decided_by: null,
      decided_at: status === "pending" ? null : created.toISOString(),
      created_at: created.toISOString(),
    };
  });
}

const DEMO_DEPOSITS = makeDemo("deposit");
const DEMO_WITHDRAWALS = makeDemo("withdrawal");

function applyQuery(
  rows: (Transaction & { username: string })[],
  q: TxnQuery,
): TxnResult {
  let out = rows;

  if (q.status && q.status !== "all") {
    out = out.filter((r) => r.status === q.status);
  }
  if (q.search) {
    const s = q.search.toLowerCase();
    out = out.filter(
      (r) =>
        r.username.toLowerCase().includes(s) ||
        (r.provider_ref ?? "").toLowerCase().includes(s),
    );
  }
  if (q.from) {
    const from = new Date(q.from).getTime();
    out = out.filter((r) => new Date(r.created_at).getTime() >= from);
  }
  if (q.to) {
    const to = new Date(q.to).setHours(23, 59, 59, 999);
    out = out.filter((r) => new Date(r.created_at).getTime() <= to);
  }
  if (q.min) {
    const min = Number(q.min);
    if (!Number.isNaN(min)) out = out.filter((r) => (r.try_amount ?? r.amount) >= min);
  }
  if (q.max) {
    const max = Number(q.max);
    if (!Number.isNaN(max)) out = out.filter((r) => (r.try_amount ?? r.amount) <= max);
  }

  const total = out.length;
  const page = Math.max(1, q.page ?? 1);
  const pageSize = q.pageSize ?? 20;
  const start = (page - 1) * pageSize;

  return { rows: out.slice(start, start + pageSize), total, isDemo: true };
}

export async function getTransactions(
  type: "deposit" | "withdrawal",
  q: TxnQuery,
): Promise<TxnResult> {
  const db = createServiceClient();

  if (db) {
    try {
      let query = db
        .from("transactions")
        .select("*, members(username)", { count: "exact" })
        .eq("type", type);

      if (q.status && q.status !== "all") query = query.eq("status", q.status);
      if (q.from) query = query.gte("created_at", q.from);
      if (q.to) {
        const to = new Date(q.to);
        to.setHours(23, 59, 59, 999);
        query = query.lte("created_at", to.toISOString());
      }
      if (q.min) query = query.gte("try_amount", Number(q.min));
      if (q.max) query = query.lte("try_amount", Number(q.max));

      const page = Math.max(1, q.page ?? 1);
      const pageSize = q.pageSize ?? 20;
      const from = (page - 1) * pageSize;

      const { data, count, error } = await query
        .order("created_at", { ascending: false })
        .range(from, from + pageSize - 1);

      if (error) throw error;

      const rows = (data ?? []).map((r: Record<string, unknown>) => {
        const member = r.members as { username?: string } | null;
        const { members: _drop, ...rest } = r as Record<string, unknown> & {
          members?: unknown;
        };
        return { ...(rest as unknown as Transaction), username: member?.username ?? "—" };
      });

      return { rows, total: count ?? rows.length, isDemo: false };
    } catch {
      // Supabase hatası → demo veriye düş
    }
  }

  return applyQuery(type === "deposit" ? DEMO_DEPOSITS : DEMO_WITHDRAWALS, q);
}
