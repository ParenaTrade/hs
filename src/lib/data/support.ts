import {
  iso,
  pick,
  int,
  rnd,
  paginate,
  contains,
  inRange,
  username,
  type PageSlice,
} from "./demo";
import { createServiceClient } from "@/lib/supabase";
import { io } from "next/cache";

/**
 * Destek Talepleri (/support) veri katmanı.
 * Supabase: support_tickets + support_messages + members (0005_admin_modules.sql).
 * DB yoksa/hata olursa demo veriye düşer (isDemo:true).
 */

export interface SupportTicket {
  id: string;
  ticket_no?: number;
  member_id?: string | null;
  username: string;
  subject: string;
  category: string;
  last_message: string;
  status: "Açık" | "Yanıt Bekliyor" | "Kapalı";
  created_at: string;
  unread: boolean;
}

export interface SupportQuery {
  status?: string;
  category?: string;
  from?: string;
  to?: string;
  search?: string;
  page: number;
  pageSize: number;
}

export interface SupportResult extends PageSlice<SupportTicket> {
  isDemo: boolean;
  counts: { all: number; open: number; waiting: number; closed: number };
}

export const SUPPORT_CATEGORIES = [
  "Para Yatırımı",
  "Para Çekimi",
  "Bonus",
  "Hesap İşlemleri",
  "Teknik Sorun",
  "Diğer",
];

const SUBJECTS = [
  "Yatırım hesabıma geçmedi",
  "Çekim talebi onaylanmıyor",
  "Bonus tanımlanmadı",
  "Şifre sıfırlama e-postası gelmiyor",
  "Oyun açılmıyor",
  "Kupon iptal edildi",
  "Telefon numarası değişikliği",
  "Belge yükleyemiyorum",
];

const MESSAGES = [
  "Merhaba, işlemim 2 saattir bekliyor, yardımcı olur musunuz?",
  "İlgili dekontu yükledim, kontrol edebilir misiniz?",
  "Bonusum hesaba yansımadı, destek rica ederim.",
  "Uygulama hata veriyor, giriş yapamıyorum.",
  "Talebim neden reddedildi, sebebini öğrenebilir miyim?",
];

const STATUSES: SupportTicket["status"][] = ["Açık", "Yanıt Bekliyor", "Kapalı"];

/** DB durumu → Türkçe etiket */
const STATUS_TR: Record<string, SupportTicket["status"]> = {
  open: "Açık",
  waiting: "Yanıt Bekliyor",
  closed: "Kapalı",
};

/** Türkçe etiket → DB durumu */
const STATUS_DB: Record<string, string> = {
  open: "open",
  waiting: "waiting",
  closed: "closed",
};

/** Demo destek talepleri — DB yoksa üretilir. */
const DEMO: SupportTicket[] = (() => {
  const rows: SupportTicket[] = Array.from({ length: 64 }, (_, i) => ({
    id: `sup-${1000 + i}`,
    username: username(int(0, 19)),
    subject: pick(SUBJECTS),
    category: pick(SUPPORT_CATEGORIES),
    last_message: pick(MESSAGES),
    status: i % 7 === 0 ? "Kapalı" : pick(STATUSES),
    created_at: iso(int(0, 25), int(8, 23), int(0, 59)),
    unread: rnd() > 0.7,
  }));
  return rows.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
})();

interface TicketRow {
  id: string;
  ticket_no: number;
  subject: string;
  category: string;
  status: string;
  created_at: string;
  member_id: string | null;
  members: { username: string } | { username: string }[] | null;
}

const userName = (m: TicketRow["members"]): string =>
  m ? (Array.isArray(m) ? (m[0]?.username ?? "—") : m.username) : "—";

export async function getSupport(q: SupportQuery): Promise<SupportResult> {
  // Prerender'da fetch prerender bitiminde reddedilir — io() ile istek
  // anına ertelenir (Cache Components kuralı).
  await io();
  const db = createServiceClient();

  if (db) {
    try {
      /* ── Üye adı filtresi için önce member id'leri bul ────────── */
      let memberIds: string[] | null = null;
      if (q.search) {
        const { data: mem } = await db
          .from("members")
          .select("id")
          .ilike("username", `%${q.search}%`)
          .limit(200);
        memberIds = (mem ?? []).map((m) => m.id);
      }

      /* ── Talepler ─────────────────────────────────────────────── */
      let query = db
        .from("support_tickets")
        .select(
          "id, ticket_no, subject, category, status, created_at, member_id, members(username)",
          { count: "exact" },
        )
        .order("created_at", { ascending: false });

      const dbStatus = q.status && q.status !== "all" ? STATUS_DB[q.status] : undefined;
      if (dbStatus) query = query.eq("status", dbStatus);
      if (q.category && q.category !== "all") query = query.eq("category", q.category);
      if (q.from) query = query.gte("created_at", `${q.from}T00:00:00`);
      if (q.to) query = query.lte("created_at", `${q.to}T23:59:59`);
      if (q.search) {
        const orParts = [`subject.ilike.%${q.search}%`];
        if (memberIds && memberIds.length > 0) {
          orParts.push(`member_id.in.(${memberIds.join(",")})`);
        } else if (memberIds && memberIds.length === 0) {
          // Üye adı eşleşmediyse yalnızca konu üzerinden ara.
        }
        query = query.or(orParts.join(","));
      }

      const from = (q.page - 1) * q.pageSize;
      query = query.range(from, from + q.pageSize - 1);

      const { data, error, count } = await query;
      if (error) throw error;

      const rows0 = (data ?? []) as unknown as TicketRow[];
      const ids = rows0.map((r) => r.id);

      /* ── Son mesajlar + okunmamışlık ──────────────────────────── */
      const lastByTicket = new Map<string, { body: string; sender: string; read_at: string | null }>();
      if (ids.length > 0) {
        const { data: msgs } = await db
          .from("support_messages")
          .select("ticket_id, body, sender, read_at, created_at")
          .in("ticket_id", ids)
          .order("created_at", { ascending: false })
          .limit(500);
        for (const m of (msgs ?? []) as Array<{
          ticket_id: string;
          body: string;
          sender: string;
          read_at: string | null;
        }>) {
          if (!lastByTicket.has(m.ticket_id)) lastByTicket.set(m.ticket_id, m);
        }
      }

      const rows: SupportTicket[] = rows0.map((r) => {
        const last = lastByTicket.get(r.id);
        return {
          id: r.id,
          ticket_no: r.ticket_no,
          member_id: r.member_id,
          username: userName(r.members),
          subject: r.subject,
          category: r.category,
          last_message: last?.body ?? "(mesaj yok)",
          status: STATUS_TR[r.status] ?? "Açık",
          created_at: r.created_at,
          unread: Boolean(last && last.sender === "member" && !last.read_at),
        };
      });

      /* ── Sekme sayaçları ──────────────────────────────────────── */
      const countsOf = async (status?: string) => {
        let c = db.from("support_tickets").select("id", { count: "exact", head: true });
        if (status) c = c.eq("status", status);
        const { count: n } = await c;
        return n ?? 0;
      };
      const [all, open, waiting, closed] = await Promise.all([
        countsOf(),
        countsOf("open"),
        countsOf("waiting"),
        countsOf("closed"),
      ]);

      return {
        rows,
        total: count ?? rows.length,
        isDemo: false,
        counts: { all, open, waiting, closed },
      };
    } catch (e) {
      console.error("[support] DB sorgusu başarısız, demo veriye düşülüyor:", e);
    }
  }

  /* ── Demo fallback ─────────────────────────────────────────── */
  const filtered = DEMO.filter((t) => {
    if (q.status && q.status !== "all") {
      if (t.status !== (STATUS_TR[STATUS_DB[q.status] ?? ""] ?? q.status)) return false;
    }
    if (q.category && q.category !== "all" && t.category !== q.category) return false;
    if (!inRange(t.created_at, q.from, q.to)) return false;
    if (!contains([t.username, t.subject, t.last_message], q.search)) return false;
    return true;
  });

  const page = paginate(filtered, q.page, q.pageSize);

  return {
    ...page,
    isDemo: true,
    counts: {
      all: DEMO.length,
      open: DEMO.filter((t) => t.status === "Açık").length,
      waiting: DEMO.filter((t) => t.status === "Yanıt Bekliyor").length,
      closed: DEMO.filter((t) => t.status === "Kapalı").length,
    },
  };
}
