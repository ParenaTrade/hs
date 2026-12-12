import { createServiceClient } from "@/lib/supabase";
import { NOW, iso, int, paginate, contains, inRange, type PageSlice } from "./demo";

/**
 * Onay Kodları (/verification-codes) veri katmanı.
 * Supabase: verification_codes tablosu (0001_init.sql) — yapılandırılmamışsa demo.
 */

/** verification_codes.purpose → sayfadaki Türkçe amaç. */
const PURPOSE_LABELS: Record<string, string> = {
  signup: "Kayıt",
  password_reset: "Şifre sıfırlama",
  email_verify: "E-posta doğrulama",
  phone_verify: "Telefon doğrulama",
};

/** Sayfadaki Türkçe amaç → verification_codes.purpose. */
const PURPOSE_VALUES: Record<string, string> = Object.fromEntries(
  Object.entries(PURPOSE_LABELS).map(([value, label]) => [label, value]),
);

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
  const db = createServiceClient();

  if (db) {
    try {
      const statsRes = await db.from("verification_codes").select("purpose, used, expires_at");
      if (statsRes.error) throw statsRes.error;
      const nowIso = new Date(NOW).toISOString();

      const counts: Record<string, number> = { all: (statsRes.data ?? []).length };
      for (const p of CODE_PURPOSES) {
        const value = PURPOSE_VALUES[p] ?? p;
        counts[p] = (statsRes.data ?? []).filter(
          (r) => String((r as { purpose?: string }).purpose ?? "") === value,
        ).length;
      }

      let query = db.from("verification_codes").select("*", { count: "exact" });
      if (q.purpose && q.purpose !== "all") {
        query = query.eq("purpose", PURPOSE_VALUES[q.purpose] ?? q.purpose);
      }
      if (q.from) query = query.gte("created_at", q.from);
      if (q.to) {
        const to = new Date(q.to);
        to.setHours(23, 59, 59, 999);
        query = query.lte("created_at", to.toISOString());
      }
      if (q.search) query = query.ilike("contact", `%${q.search}%`);

      const page = Math.max(1, q.page ?? 1);
      const pageSize = q.pageSize ?? 20;
      const from = (page - 1) * pageSize;

      const { data, count, error } = await query
        .order("created_at", { ascending: false })
        .range(from, from + pageSize - 1);
      if (error) throw error;

      const rows: CodeRow[] = ((data ?? []) as Record<string, unknown>[]).map((r) => {
        const used = Boolean(r.used);
        const expired = String(r.expires_at ?? "") < nowIso;
        const purposeKey = String(r.purpose ?? "");
        return {
          id: String(r.id),
          contact: String(r.contact ?? ""),
          code: String(r.code ?? ""),
          purpose: PURPOSE_LABELS[purposeKey] ?? purposeKey,
          ip: String(r.ip ?? "—"),
          status: used ? "Kullanıldı" : expired ? "Süresi doldu" : "Beklemede",
          created_at: String(r.created_at ?? ""),
        };
      });

      return { rows, total: count ?? rows.length, isDemo: false, counts };
    } catch {
      // Supabase hatası → demo veriye düş
    }
  }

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
