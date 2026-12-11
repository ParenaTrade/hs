import { createServiceClient } from "@/lib/supabase";
import { NOW, iso, int, amount, paginate, username, fullName, type PageSlice } from "./demo";

/**
 * Çevrimiçi Üyeler (/online-members) veri katmanı.
 * Oyuncu ve operatör sekmeleri; canlı sayaçlar realtime katmanına bağlıdır.
 * Supabase: members.is_online + member_devices + operator_sessions — yapılandırılmamışsa demo.
 */

/** operator_role (enum) → sayfadaki Türkçe etiket. */
const ROLE_LABELS: Record<string, string> = {
  admin: "Süper Admin",
  finance: "Finans",
  support: "Canlı Destek",
  marketing: "Pazarlama",
  viewer: "Görüntüleyici",
};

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
  const db = createServiceClient();

  if (db) {
    try {
      const [playersRes, sessionsRes, logsRes] = await Promise.all([
        db
          .from("members")
          .select("id, username, first_name, last_name, balance, last_login_at, created_at")
          .eq("is_online", true)
          .order("last_login_at", { ascending: false }),
        db
          .from("operator_sessions")
          .select("*, operators(username, full_name, role)")
          .is("revoked_at", null)
          .order("last_seen_at", { ascending: false }),
        db.from("activity_logs").select("operator, action, created_at").limit(500),
      ]);
      if (playersRes.error) throw playersRes.error;
      if (sessionsRes.error) throw sessionsRes.error;
      if (logsRes.error) throw logsRes.error;

      const onlineMembers = (playersRes.data ?? []) as Array<
        Record<string, unknown> & {
          id: string;
          username: string;
          first_name?: string | null;
          last_name?: string | null;
          balance: number;
          last_login_at?: string | null;
          created_at: string;
        }
      >;

      // Cihaz bilgileri (üye başına en son görülen)
      const deviceRes = await db
        .from("member_devices")
        .select("member_id, ip, user_agent, last_seen_at")
        .in(
          "member_id",
          onlineMembers.map((m) => m.id),
        )
        .order("last_seen_at", { ascending: false });
      if (deviceRes.error) throw deviceRes.error;

      const deviceByMember = new Map<
        string,
        { ip: string; device: string; last_seen: string }
      >();
      for (const d of deviceRes.data ?? []) {
        const key = String((d as { member_id?: string }).member_id ?? "");
        if (!key || deviceByMember.has(key)) continue;
        deviceByMember.set(key, {
          ip: String((d as { ip?: string | null }).ip ?? "—"),
          device: String((d as { user_agent?: string | null }).user_agent ?? "—"),
          last_seen: String((d as { last_seen_at?: string }).last_seen_at ?? ""),
        });
      }

      const players: OnlinePlayer[] = onlineMembers.map((m) => {
        const dev = deviceByMember.get(m.id);
        return {
          id: String(m.id),
          username: m.username,
          full_name:
            `${m.first_name ?? ""} ${m.last_name ?? ""}`.trim() || m.username,
          ip: dev?.ip ?? "—",
          device: dev?.device ?? "—",
          balance: Number(m.balance ?? 0),
          session_started: String(m.last_login_at ?? m.created_at ?? ""),
          last_seen: dev?.last_seen || String(m.last_login_at ?? m.created_at ?? ""),
        };
      });

      // Operatörün son işlemi (activity_logs)
      const lastAction = new Map<string, string>();
      for (const l of logsRes.data ?? []) {
        const key = String((l as { operator?: string }).operator ?? "");
        if (!key || lastAction.has(key)) continue; // en yeni önce sıralı
        lastAction.set(key, String((l as { action?: string }).action ?? ""));
      }

      const operators: OnlineOperator[] = ((sessionsRes.data ?? []) as Array<
        Record<string, unknown> & {
          id: string;
          ip?: string | null;
          last_seen_at: string;
          operators?: { username?: string; full_name?: string; role?: string } | null;
        }
      >).map((s) => {
        const usernameValue = String(s.operators?.username ?? "—");
        const roleKey = String(s.operators?.role ?? "");
        return {
          id: String(s.id),
          username: usernameValue,
          full_name: String(s.operators?.full_name ?? "—"),
          role: ROLE_LABELS[roleKey] ?? roleKey,
          last_action: lastAction.get(usernameValue) ?? "—",
          ip: String(s.ip ?? "—"),
          last_seen: String(s.last_seen_at ?? ""),
        };
      });

      return {
        players: paginate(players, q.page, q.pageSize),
        operators: paginate(operators, q.page, q.pageSize),
        isDemo: false,
      };
    } catch {
      // Supabase hatası → demo veriye düş
    }
  }

  return {
    players: paginate(PLAYERS, q.page, q.pageSize),
    operators: paginate(OPERATORS, q.page, q.pageSize),
    isDemo: true,
  };
}
