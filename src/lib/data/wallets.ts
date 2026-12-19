import {
  iso,
  int,
  amount,
  pick,
  paginate,
  contains,
  username,
  fullName,
  type PageSlice,
} from "./demo";
import { createServiceClient } from "@/lib/supabase";
import { io } from "next/cache";

/**
 * Cüzdanlar (/wallets) veri katmanı — TRON cüzdan listesi.
 * Supabase: members.tron_wallet / wallet_network / wallet_checked_at (0005).
 * DB yoksa/hata olursa demo veriye düşer (isDemo:true).
 */

export interface WalletRow {
  id: string;
  username: string;
  full_name: string;
  address: string;
  network: string;
  balance: number;
  last_checked_at: string | null;
  created_at: string;
}

export interface WalletQuery {
  search?: string;
  page: number;
  pageSize: number;
}

export interface WalletResult extends PageSlice<WalletRow> {
  isDemo: boolean;
}

const BASE58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const NETWORKS = ["TRON (TRC20)", "TRON (TRC10)"];

function randomAddress(): string {
  let out = "";
  for (let i = 0; i < 33; i++) {
    out += BASE58[Math.floor(Math.random() * BASE58.length)];
  }
  return `T${out}`;
}

/** Demo cüzdanlar — DB yoksa üretilir. */
const DEMO: WalletRow[] = (() => {
  const rows: WalletRow[] = Array.from({ length: 2525 }, (_, i) => ({
    id: `wal-${i}`,
    username: username(i),
    full_name: fullName(i),
    address: randomAddress(),
    network: pick(NETWORKS),
    balance: amount(0, 95000),
    last_checked_at: i % 13 === 0 ? null : iso(int(0, 6), int(0, 23), int(0, 59)),
    created_at: iso(int(30, 700), int(0, 23), int(0, 59)),
  }));
  return rows;
})();

interface MemberWalletRow {
  id: string;
  username: string;
  first_name: string | null;
  last_name: string | null;
  tron_wallet: string;
  wallet_network: string | null;
  wallet_checked_at: string | null;
  balance: number | null;
  created_at: string;
}

export async function getWallets(q: WalletQuery): Promise<WalletResult> {
  // Prerender'da fetch prerender bitiminde reddedilir — io() ile istek
  // anına ertelenir (Cache Components kuralı); demo veriye düşüş kalkar.
  await io();
  const db = createServiceClient();

  if (db) {
    try {
      let query = db
        .from("members")
        .select(
          "id, username, first_name, last_name, tron_wallet, wallet_network, wallet_checked_at, balance, created_at",
          { count: "exact" },
        )
        .not("tron_wallet", "is", null)
        .order("created_at", { ascending: false });

      if (q.search) {
        const s = `%${q.search}%`;
        query = query.or(`username.ilike.${s},first_name.ilike.${s},last_name.ilike.${s},tron_wallet.ilike.${s}`);
      }

      const from = (q.page - 1) * q.pageSize;
      query = query.range(from, from + q.pageSize - 1);

      const { data, error, count } = await query;
      if (error) throw error;

      const rows: WalletRow[] = ((data ?? []) as unknown as MemberWalletRow[]).map((m) => ({
        id: m.id,
        username: m.username,
        full_name:
          [m.first_name, m.last_name].filter(Boolean).join(" ").trim() || "—",
        address: m.tron_wallet,
        network: m.wallet_network || "TRON (TRC20)",
        balance: Number(m.balance ?? 0),
        last_checked_at: m.wallet_checked_at,
        created_at: m.created_at,
      }));

      return { rows, total: count ?? rows.length, isDemo: false };
    } catch (e) {
      console.error("[wallets] DB sorgusu başarısız, demo veriye düşülüyor:", e);
    }
  }

  const filtered = DEMO.filter((w) =>
    contains([w.username, w.full_name, w.address, w.network], q.search),
  );
  return { ...paginate(filtered, q.page, q.pageSize), isDemo: true };
}
