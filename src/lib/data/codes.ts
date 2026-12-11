import { iso, int, paginate, contains, inRange, type PageSlice } from "./demo";

/**
 * Onay Kodları (/verification-codes) veri katmanı.
 * Supabase: verification_codes tablosu — demo sürümü.
 */

export interface CodeRow {
  id: string;
  contact: string;
  code: string;
  purpose: string;
  ip: string;
  status: "Kullanıldı" | "Beklemede" | "Süresi doldu";
  created_at: string;
}

export interface CodeQuery {
  purpose?: string;
  from?: string;
  to?: string;
  search?: string;
  page: number;
  pageSize: number;
}

export interface CodeResult extends PageSlice<CodeRow> {
  isDemo: boolean;
  counts: Record<string, number>;
}

export const CODE_PURPOSES = [
  "Kayıt",
  "Şifre sıfırlama",
  "E-posta doğrulama",
  "Telefon doğrulama",
];

const STATUSES: CodeRow["status"][] = ["Kullanıldı", "Beklemede", "Süresi doldu"];

/** Demo onay kodları — modül başında üretilir. */
const DEMO: CodeRow[] = (() => {
  const rows: CodeRow[] = Array.from({ length: 96 }, (_, i) => {
    const isEmail = i % 2 === 0;
    return {
      id: `vc-${700 + i}`,
      contact: isEmail ? `oyuncu${int(10, 999)}@example.com` : `+90 5${int(100, 999)} ${int(100, 999)} ${int(10, 99)} ${int(10, 99)}`,
      code: String(int(100000, 999999)),
      purpose: CODE_PURPOSES[i % CODE_PURPOSES.length] as string,
      ip: `${int(1, 223)}.${int(0, 255)}.${int(0, 255)}.${int(1, 254)}`,
      status: STATUSES[i % 3 === 0 ? 1 : i % 7 === 0 ? 2 : 0] as CodeRow["status"],
      created_at: iso(int(0, 30), int(0, 23), int(0, 59)),
    };
  });
  return rows.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
})();

export async function getCodes(q: CodeQuery): Promise<CodeResult> {
  const filtered = DEMO.filter((r) => {
    if (q.purpose && q.purpose !== "all" && r.purpose !== q.purpose) return false;
    if (!inRange(r.created_at, q.from, q.to)) return false;
    if (!contains([r.contact, r.code, r.ip], q.search)) return false;
    return true;
  });

  const counts: Record<string, number> = { all: DEMO.length };
  for (const p of CODE_PURPOSES) counts[p] = DEMO.filter((r) => r.purpose === p).length;

  return { ...paginate(filtered, q.page, q.pageSize), isDemo: true, counts };
}
