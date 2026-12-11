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

/**
 * Cüzdanlar (/wallets) veri katmanı — TRON cüzdan listesi.
 * Supabase: members.tron_wallet kolonundan üretilir; şimdilik demo.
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

/** Demo cüzdanlar — modül başında üretilir (2.525 kayıt, ~127 sayfa). */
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

export async function getWallets(q: WalletQuery): Promise<WalletResult> {
  const filtered = DEMO.filter((w) =>
    contains([w.username, w.full_name, w.address, w.network], q.search),
  );
  return { ...paginate(filtered, q.page, q.pageSize), isDemo: true };
}
