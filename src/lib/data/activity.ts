import { iso, int, paginate, contains, inRange, type PageSlice } from "./demo";

/**
 * Aktivite Kayıtları (/activity-logs) veri katmanı.
 * Supabase: activity_logs tablosu (0001_init.sql) — demo sürümü.
 */

export interface ActivityRow {
  id: string;
  created_at: string;
  operator: string;
  role: string;
  action: string;
  entity: string;
  entity_id: string;
  ip: string;
  detail: string;
}

export interface ActivityQuery {
  action?: string;
  operator?: string;
  from?: string;
  to?: string;
  search?: string;
  page: number;
  pageSize: number;
}

export interface ActivityResult extends PageSlice<ActivityRow> {
  isDemo: boolean;
  actions: string[];
  operators: string[];
}

const ACTIONS = [
  "login", "logout", "member.create", "member.update", "member.ban", "member.unban",
  "deposit.approve", "deposit.reject", "withdrawal.approve", "withdrawal.reject",
  "balance.correct", "bonus.grant", "bonus.revoke", "kyc.approve", "kyc.reject",
  "settings.update", "operator.create", "operator.update", "permission.update",
  "support.reply", "risk.close", "export.csv",
];

const OPERATORS = ["adminriven", "finans.ayse", "oper.mert", "admin.can", "destek.can", "izleyici.efe"];
const ROLES: Record<string, string> = {
  adminriven: "Süper Admin",
  "finans.ayse": "Finans",
  "oper.mert": "Operasyon",
  "admin.can": "Operasyon",
  "destek.can": "Canlı Destek",
  "izleyici.efe": "Görüntüleyici",
};

const DETAILS: Record<string, string> = {
  login: "Panele giriş yapıldı",
  "member.ban": "Üye hesabına kısıtlama uygulandı",
  "deposit.approve": "Yatırım talebi onaylandı",
  "withdrawal.reject": "Çekim talebi reddedildi — belge eksik",
  "balance.correct": "Bakiye düzeltmesi uygulandı",
  "bonus.grant": "Elle bonus tanımlandı",
  "kyc.approve": "KYC belgesi onaylandı",
  "settings.update": "Sistem ayarı güncellendi",
  "export.csv": "Rapor CSV olarak indirildi",
};

function ip(): string {
  return `${int(1, 223)}.${int(0, 255)}.${int(0, 255)}.${int(1, 254)}`;
}

/** Demo aktivite kayıtları — modül başında üretilir. */
const DEMO: ActivityRow[] = (() => {
  const rows: ActivityRow[] = Array.from({ length: 420 }, (_, i) => {
    const op = OPERATORS[i % OPERATORS.length] as string;
    const action = ACTIONS[i % ACTIONS.length] as string;
    return {
      id: `act-${9000 + i}`,
      created_at: iso(int(0, 30), int(0, 23), int(0, 59)),
      operator: op,
      role: ROLES[op] ?? "Operatör",
      action,
      entity: action.split(".")[0] ?? "system",
      entity_id: `${action.split(".")[0] ?? "sys"}-${int(1000, 9999)}`,
      ip: ip(),
      detail: DETAILS[action] ?? `${action} işlemi gerçekleştirildi`,
    };
  });
  return rows.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
})();

export async function getActivity(q: ActivityQuery): Promise<ActivityResult> {
  const filtered = DEMO.filter((a) => {
    if (q.action && q.action !== "all" && a.action !== q.action) return false;
    if (q.operator && q.operator !== "all" && a.operator !== q.operator) return false;
    if (!inRange(a.created_at, q.from, q.to)) return false;
    if (!contains([a.operator, a.action, a.entity_id, a.detail, a.ip], q.search)) return false;
    return true;
  });

  return {
    ...paginate(filtered, q.page, q.pageSize),
    isDemo: true,
    actions: ACTIONS,
    operators: OPERATORS,
  };
}
