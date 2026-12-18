import { createServiceClient } from "@/lib/supabase";
import { paginate, contains, inRange, type PageSlice } from "./demo";

/**
 * Risk & Dolandırıcılık (/risk-fraud) veri katmanı.
 * Supabase: risk_alerts tablosu YOK — uyarılar mevcut tablolardan TÜRETİLİR:
 *   member_devices  → aynı parmak izi / aynı IP paylaşımı
 *   member_logins   → art arda başarısız giriş denemeleri
 *   transactions    → yatırım sonrası hızlı çekim
 *   members         → KYC'si reddedilmiş hesaplar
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

const isoDaysAgo = (days: number) => new Date(Date.now() - days * 86400_000).toISOString();

/** Demo risk uyarıları — db yoksa/hata olursa modül başında üretilir. */
const DEMO: RiskAlert[] = Array.from({ length: 18 }, (_, i) => {
  const severity: RiskAlert["severity"] = i % 5 === 0 ? "Yüksek" : i % 2 === 0 ? "Orta" : "Düşük";
  return {
    id: `risk-${900 + i}`,
    created_at: isoDaysAgo(i % 30),
    username: `oyuncu${(i % 19) + 1}`,
    full_name: `Örnek Üye ${(i % 19) + 1}`,
    type: ["Cihaz parmak izi eşleşmesi", "Aynı IP bloğu", "Başarısız giriş denemesi", "Yatırım sonrası hızlı çekim"][i % 4] as string,
    severity,
    score: severity === "Yüksek" ? 92 : severity === "Orta" ? 64 : 32,
    detail: "Demo kayıt — Supabase bağlantısı yok.",
    status: i % 7 === 0 ? "Kapatıldı" : i % 3 === 0 ? "İnceleniyor" : "Açık",
    ip: `88.245.${(i % 200) + 1}.${(i % 250) + 1}`,
  };
});

function countsOf(rows: RiskAlert[]) {
  return {
    all: rows.length,
    high: rows.filter((r) => r.severity === "Yüksek").length,
    open: rows.filter((r) => r.status === "Açık").length,
    reviewing: rows.filter((r) => r.status === "İnceleniyor").length,
  };
}

export async function getRisk(q: RiskQuery): Promise<RiskResult> {
  const db = createServiceClient();

  if (db) {
    try {
      const alerts: RiskAlert[] = [];

      /*── Üyeler (başlık bilgisi) ─────────────────────────────── */
      const mRes = await db
        .from("members")
        .select("id, username, first_name, last_name, verification")
        .limit(20000);
      if (mRes.error) throw mRes.error;
      const members = (mRes.data ?? []) as Array<{
        id: string;
        username: string;
        first_name: string | null;
        last_name: string | null;
        verification: string;
      }>;
      const byId = new Map(members.map((m) => [m.id, m]));
      const nameOf = (id: string) => {
        const m = byId.get(id);
        if (!m) return "—";
        const full = `${m.first_name ?? ""} ${m.last_name ?? ""}`.trim();
        return full || m.username;
      };

      /*── 1) Aynı cihaz parmak izi / aynı IP ──────────────────── */
      const dRes = await db
        .from("member_devices")
        .select("ip, fingerprint, last_seen_at, member_id")
        .order("last_seen_at", { ascending: false })
        .limit(5000);
      if (dRes.error) throw dRes.error;
      const devices = (dRes.data ?? []) as Array<{
        ip: string | null;
        fingerprint: string | null;
        last_seen_at: string;
        member_id: string;
      }>;

      const groupBy = (key: "ip" | "fingerprint") => {
        const map = new Map<string, { members: Set<string>; seen: string; ip: string }>();
        for (const d of devices) {
          const value = d[key];
          if (!value) continue;
          const g = map.get(String(value)) ?? { members: new Set<string>(), seen: "", ip: d.ip ?? "" };
          g.members.add(d.member_id);
          if (d.last_seen_at > g.seen) g.seen = d.last_seen_at;
          if (!g.ip && d.ip) g.ip = d.ip;
          map.set(String(value), g);
        }
        return map;
      };

      for (const [fp, g] of groupBy("fingerprint")) {
        if (g.members.size < 2) continue;
        const ids = [...g.members];
        alerts.push({
          id: `fp-${fp}`,
          created_at: g.seen,
          username: byId.get(ids[0] as string)?.username ?? "—",
          full_name: nameOf(ids[0] as string),
          type: "Cihaz parmak izi eşleşmesi",
          severity: "Yüksek",
          score: Math.min(99, 70 + g.members.size * 6),
          detail: `Aynı cihaz parmak izi ile ${g.members.size} farklı üye giriş yapmış.`,
          status: "Açık",
          ip: g.ip || "—",
        });
      }

      for (const [ip, g] of groupBy("ip")) {
        if (g.members.size < 3) continue;
        const ids = [...g.members];
        alerts.push({
          id: `ip-${ip}`,
          created_at: g.seen,
          username: byId.get(ids[0] as string)?.username ?? "—",
          full_name: nameOf(ids[0] as string),
          type: "Aynı IP bloğu",
          severity: "Orta",
          score: Math.min(88, 45 + g.members.size * 5),
          detail: `Aynı IP adresinden ${g.members.size} farklı üye açılmış.`,
          status: "Açık",
          ip,
        });
      }

      /*── 2) Son24 saatte3+ başarısız giriş ───────────────────── */
      const since = new Date(Date.now() - 86400_000).toISOString();
      const lRes = await db
        .from("member_logins")
        .select("member_id, ip, created_at, success")
        .eq("success", false)
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(2000);
      if (lRes.error) throw lRes.error;
      const fails = (lRes.data ?? []) as Array<{
        member_id: string;
        ip: string | null;
        created_at: string;
      }>;
      const failGroups = new Map<string, { count: number; last: string; ip: string }>();
      for (const f of fails) {
        const g = failGroups.get(f.member_id) ?? { count: 0, last: "", ip: f.ip ?? "" };
        g.count += 1;
        if (f.created_at > g.last) g.last = f.created_at;
        if (!g.ip && f.ip) g.ip = f.ip;
        failGroups.set(f.member_id, g);
      }
      for (const [memberId, g] of failGroups) {
        if (g.count < 3) continue;
        alerts.push({
          id: `login-${memberId}`,
          created_at: g.last,
          username: byId.get(memberId)?.username ?? "—",
          full_name: nameOf(memberId),
          type: "Başarısız giriş denemesi",
          severity: g.count >= 8 ? "Yüksek" : "Orta",
          score: Math.min(95, 40 + g.count * 5),
          detail: `Son24 saatte ${g.count} başarısız giriş denemesi yapıldı.`,
          status: "Açık",
          ip: g.ip || "—",
        });
      }

      /*── 3) Yatırım sonrası hızlı çekim ──────────────────────── */
      const depRes = await db
        .from("transactions")
        .select("member_id, created_at")
        .eq("type", "deposit")
        .eq("status", "approved")
        .order("created_at", { ascending: false })
        .limit(5000);
      if (depRes.error) throw depRes.error;
      const wdRes = await db
        .from("transactions")
        .select("id, member_id, created_at, amount, meta")
        .eq("type", "withdrawal")
        .order("created_at", { ascending: false })
        .limit(5000);
      if (wdRes.error) throw wdRes.error;

      const depositsByMember = new Map<string, string[]>();
      for (const d of depRes.data ?? []) {
        const arr = depositsByMember.get(String(d.member_id)) ?? [];
        arr.push(String(d.created_at));
        depositsByMember.set(String(d.member_id), arr);
      }

      for (const w of wdRes.data ?? []) {
        const memberId = String(w.member_id);
        const wAt = new Date(String(w.created_at)).getTime();
        const hit = (depositsByMember.get(memberId) ?? []).some((t) => {
          const dAt = new Date(t).getTime();
          return dAt <= wAt && wAt - dAt <= 60 * 60 * 1000; //1 saat içinde
        });
        if (!hit) continue;
        alerts.push({
          id: `wd-${String(w.id)}`,
          created_at: String(w.created_at),
          username: byId.get(memberId)?.username ?? "—",
          full_name: nameOf(memberId),
          type: "Yatırım sonrası hızlı çekim",
          severity: "Yüksek",
          score: 86,
          detail: `Yatırım onayından1 saat içinde ${Number(w.amount ?? 0).toLocaleString("tr-TR")} ₺ çekim talebi.`,
          status: "Açık",
          ip: "—",
        });
      }

      /*── 4) KYC reddedilmiş hesaplar ─────────────────────────── */
      for (const m of members) {
        if (m.verification !== "rejected") continue;
        alerts.push({
          id: `kyc-${m.id}`,
          created_at: isoDaysAgo(1),
          username: m.username,
          full_name: nameOf(m.id),
          type: "Kimlik belgesi uyuşmazlığı",
          severity: "Düşük",
          score: 34,
          detail: "Kimlik doğrulama belgesi yönetim tarafından reddedildi.",
          status: "İnceleniyor",
          ip: "—",
        });
      }

      /*── Kayıtlı kararlar (risk_alert_decisions — 0009) ─────── */
      try {
        const decRes = await db.from("risk_alert_decisions").select("alert_id, decision");
        if (decRes.error) throw decRes.error;
        const decisions = new Map<string, string>(
          (decRes.data ?? []).map((d: { alert_id: string; decision: string }) => [
            d.alert_id,
            d.decision,
          ]),
        );
        for (const a of alerts) {
          const d = decisions.get(a.id);
          if (d === "reviewing") a.status = "İnceleniyor";
          else if (d === "closed") a.status = "Kapatıldı";
        }
      } catch {
        // Tablo henüz yoksa (0009 migration'ı uygulanmadı) liste yine çalışır
      }

      /*── Filtre + sayfalama ──────────────────────────────────── */
      const filtered = alerts.filter((r) => {
        if (q.severity && q.severity !== "all" && r.severity !== q.severity) return false;
        if (q.status && q.status !== "all" && r.status !== q.status) return false;
        if (!inRange(r.created_at, q.from, q.to)) return false;
        if (!contains([r.username, r.full_name, r.type, r.detail, r.ip], q.search)) return false;
        return true;
      });

      return {
        ...paginate(filtered, q.page, q.pageSize),
        isDemo: false,
        counts: countsOf(alerts),
      };
    } catch {
      // Supabase hatası → demo veriye düş
    }
  }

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
    counts: countsOf(DEMO),
  };
}
