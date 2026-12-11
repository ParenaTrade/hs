import { iso, int, paginate, contains, inRange, username, fullName, type PageSlice } from "./demo";

/**
 * Risk & Dolandırıcılık (/risk-fraud) veri katmanı.
 * Supabase: risk_alerts tablosu (migration sonrası) — demo sürümü.
 */

export interface RiskAlert {
  id: string;
  created_at: string;
  username: string;
  full_name: string;
  type: string;
  severity: "Yüksek" | "Orta" | "Düşük";
  score: number;
  detail: string;
  status: "Açık" | "İnceleniyor" | "Kapatıldı";
  ip: string;
}

export interface RiskQuery {
  severity?: string;
  status?: string;
  from?: string;
  to?: string;
  search?: string;
  page: number;
  pageSize: number;
}

export interface RiskResult extends PageSlice<RiskAlert> {
  isDemo: boolean;
  counts: { all: number; high: number; open: number; reviewing: number };
}

const TYPES = [
  "Cihaz parmak izi eşleşmesi",
  "Şüpheli IP aralığı",
  "Hızlı para çekme",
  "Bonus kötüye kullanımı",
  "VPN / proxy kullanımı",
  "Aynı IBAN ile çoklu hesap",
  "Kendi bahis eşleştirmesi",
  "Kimlik belgesi uyuşmazlığı",
];

const DETAILS = [
  "Son 24 saatte 3 farklı cihazdan giriş yapıldı.",
  "Aynı IP bloğundan 6 üye açıldı.",
  "Yatırım sonrası 10 dakika içinde çekim talebi.",
  "Bonus çevrim şartı minimum bahis kuralı ihlali.",
  "Veri merkezi IP aralığı üzerinden erişim.",
  "Belgedeki isim ile profil bilgisi eşleşmiyor.",
];

const SEVERITIES: RiskAlert["severity"][] = ["Yüksek", "Orta", "Düşük"];
const STATUSES: RiskAlert["status"][] = ["Açık", "İnceleniyor", "Kapatıldı"];

/** Demo risk uyarıları — modül başında üretilir. */
const DEMO: RiskAlert[] = (() => {
  const rows: RiskAlert[] = Array.from({ length: 72 }, (_, i) => {
    const severity = i % 5 === 0 ? "Yüksek" : SEVERITIES[i % 3] as RiskAlert["severity"];
    return {
      id: `risk-${900 + i}`,
      created_at: iso(int(0, 30), int(0, 23), int(0, 59)),
      username: username(int(0, 19)),
      full_name: fullName(int(0, 19)),
      type: TYPES[i % TYPES.length] as string,
      severity,
      score: severity === "Yüksek" ? int(75, 99) : severity === "Orta" ? int(45, 74) : int(10, 44),
      detail: DETAILS[i % DETAILS.length] as string,
      status: STATUSES[i % 3 === 0 ? 1 : i % 7 === 0 ? 2 : 0] as RiskAlert["status"],
      ip: `${int(1, 223)}.${int(0, 255)}.${int(0, 255)}.${int(1, 254)}`,
    };
  });
  return rows.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
})();

export async function getRisk(q: RiskQuery): Promise<RiskResult> {
  const filtered = DEMO.filter((r) => {
    if (q.severity && q.severity !== "all" && r.severity !== q.severity) return false;
    if (q.status && q.status !== "all" && r.status !== q.status) return false;
    if (!inRange(r.created_at, q.from, q.to)) return false;
    if (!contains([r.username, r.full_name, r.type, r.detail, r.ip], q.search)) return false;
    return true;
  });

  return {
    ...paginate(filtered, q.page, q.pageSize),
    isDemo: true,
    counts: {
      all: DEMO.length,
      high: DEMO.filter((r) => r.severity === "Yüksek").length,
      open: DEMO.filter((r) => r.status === "Açık").length,
      reviewing: DEMO.filter((r) => r.status === "İnceleniyor").length,
    },
  };
}
