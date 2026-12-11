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

/**
 * Destek Talepleri (/support) veri katmanı.
 * Supabase'de support_tickets tablosu henüz migration'da yok → demo.
 */

export interface SupportTicket {
  id: string;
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

const CATEGORIES = [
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

/** Demo destek talepleri — modül başında üretilir. */
const DEMO: SupportTicket[] = (() => {
  const rows: SupportTicket[] = Array.from({ length: 64 }, (_, i) => ({
    id: `sup-${1000 + i}`,
    username: username(int(0, 19)),
    subject: pick(SUBJECTS),
    category: pick(CATEGORIES),
    last_message: pick(MESSAGES),
    status: i % 7 === 0 ? "Kapalı" : pick(STATUSES),
    created_at: iso(int(0, 25), int(8, 23), int(0, 59)),
    unread: rnd() > 0.7,
  }));
  return rows.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
})();

export async function getSupport(q: SupportQuery): Promise<SupportResult> {
  const filtered = DEMO.filter((t) => {
    if (q.status && q.status !== "all") {
      const map: Record<string, string> = {
        open: "Açık",
        waiting: "Yanıt Bekliyor",
        closed: "Kapalı",
      };
      if (t.status !== map[q.status]) return false;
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

export { CATEGORIES as SUPPORT_CATEGORIES };
