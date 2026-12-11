import { NOW, iso, int, amount, paginate, username, fullName, type PageSlice } from "./demo";

/**
 * Çevrimiçi Üyeler (/online-members) veri katmanı.
 * Oyuncu ve operatör sekmeleri; canlı sayaçlar realtime katmanına bağlıdır.
 */

export interface OnlinePlayer {
  id: string;
  username: string;
  full_name: string;
  ip: string;
  device: string;
  balance: number;
  session_started: string;
  last_seen: string;
}

export interface OnlineOperator {
  id: string;
  username: string;
  full_name: string;
  role: string;
  last_action: string;
  ip: string;
  last_seen: string;
}

export interface OnlineQuery {
  tab?: string;
  page: number;
  pageSize: number;
}

export interface OnlineResult {
  players: PageSlice<OnlinePlayer>;
  operators: PageSlice<OnlineOperator>;
  isDemo: boolean;
}

const DEVICES = ["Chrome · Windows", "Safari · iPhone", "Firefox · Android", "Edge · macOS", "Chrome · Android"];
const ACTIONS = ["withdrawal.approve", "kyc.review", "member.note", "deposit.approve", "login"];
const ROLES = ["Süper Admin", "Finans", "Canlı Destek", "Operasyon", "Görüntüleyici"];

function ip(): string {
  return `${int(1, 223)}.${int(0, 255)}.${int(0, 255)}.${int(1, 254)}`;
}

const PLAYERS: OnlinePlayer[] = (() => {
  const rows: OnlinePlayer[] = Array.from({ length: 34 }, (_, i) => {
    const started = NOW - int(1, 240) * 60000;
    return {
      id: `on-${i}`,
      username: username(i),
      full_name: fullName(i),
      ip: ip(),
      device: DEVICES[i % DEVICES.length] as string,
      balance: amount(0, 30000),
      session_started: new Date(started).toISOString(),
      last_seen: new Date(NOW - int(0, 90) * 1000).toISOString(),
    };
  });
  return rows.sort((a, b) => (a.last_seen < b.last_seen ? 1 : -1));
})();

const OPERATORS: OnlineOperator[] = [
  { id: "op-1", username: "adminriven", full_name: "Riven Admin", role: "Süper Admin", last_action: "withdrawal.approve", ip: "88.245.12.4", last_seen: iso(0, 14, 42) },
  { id: "op-2", username: "finans.ayse", full_name: "Ayşe Kaya", role: "Finans", last_action: "deposit.approve", ip: "185.44.7.90", last_seen: iso(0, 14, 38) },
  { id: "op-3", username: "oper.mert", full_name: "Mert Demir", role: "Canlı Destek", last_action: "member.note", ip: "78.180.44.12", last_seen: iso(0, 14, 31) },
  { id: "op-4", username: "destek.can", full_name: "Can Şahin", role: "Operasyon", last_action: "kyc.review", ip: "212.98.33.7", last_seen: iso(0, 13, 57) },
  { id: "op-5", username: "izleyici.efe", full_name: "Efe Yılmaz", role: "Görüntüleyici", last_action: "login", ip: "89.101.5.66", last_seen: iso(0, 12, 10) },
];

export async function getOnline(q: OnlineQuery): Promise<OnlineResult> {
  return {
    players: paginate(PLAYERS, q.page, q.pageSize),
    operators: paginate(OPERATORS, q.page, q.pageSize),
    isDemo: true,
  };
}
