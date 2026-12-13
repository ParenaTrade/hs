import { createServiceClient } from "@/lib/supabase";

/**
 * Kazı Kazan (/kazi-kazan) veri katmanı.
 * Supabase: scratch_config + scratch_prizes + scratch_tickets (0001_init.sql).
 * Tablolar boşsa (migration çalıştırılmadıysa) yerleşik varsayılanlar döner.
 */

export interface ScratchPrize {
  id: string;
  key: string;
  label: string;
  amount: number;
  weight: number;
  color: string;
  grand: boolean;
  active: boolean;
  order: number;
  win_pct: number;
}

export interface ScratchTicket {
  id: string;
  code: string;
  member: string;
  prize: string;
  amount: number;
  status: "Kazandı" | "Kaybetti" | "Bekliyor" | "Süresi Doldu";
  created: string;
}

export interface ScratchData {
  active: boolean;
  ticketPrice: number;
  dailyLimit: number;
  winChance: number;
  prizes: ScratchPrize[];
  tickets: ScratchTicket[];
  isDemo: boolean;
}

/** Yerleşik ödül tablosu — DB boşken kullanılır. */
const DEFAULT_PRIZES: Array<Omit<ScratchPrize, "id" | "win_pct">> = [
  { key: "JACKPOT", label: "Grand Ödül", amount: 500000, weight: 1, color: "#fbc823", grand: true, active: true, order: 10 },
  { key: "BIG", label: "Büyük Ödül", amount: 25000, weight: 5, color: "#1fe1ff", grand: false, active: true, order: 20 },
  { key: "MID", label: "Orta Ödül", amount: 5000, weight: 20, color: "#6adca5", grand: false, active: true, order: 30 },
  { key: "SMALL", label: "Küçük Ödül", amount: 500, weight: 40, color: "#a78bfa", grand: false, active: true, order: 40 },
  { key: "TRY", label: "Tekrar Dene", amount: 0, weight: 34, color: "#959595", grand: false, active: true, order: 50 },
];

const toPrize = (p: Omit<ScratchPrize, "id" | "win_pct">, id: string, total: number): ScratchPrize => ({
  ...p,
  id,
  win_pct: total > 0 ? Math.round((p.weight / total) * 10000) / 100 : 0,
});

function defaultPrizes(): ScratchPrize[] {
  const total = DEFAULT_PRIZES.reduce((s, p) => s + p.weight, 0);
  return DEFAULT_PRIZES.map((p, i) => toPrize(p, `default-${i}`, total));
}

const DEFAULT_TICKETS: ScratchTicket[] = [];

export async function getScratchData(): Promise<ScratchData> {
  const db = createServiceClient();

  if (db) {
    try {
      /*── Genel ayarlar ───────────────────────────────────────── */
      const cfgRes = await db
        .from("scratch_config")
        .select("active, min_deposit, win_chance")
        .limit(1)
        .maybeSingle();
      if (cfgRes.error) throw cfgRes.error;
      const cfg = cfgRes.data;

      // ticket_price / daily_limit yalnızca0005 migration'ından sonra var — yoksa hata yok sayılır.
      let ticketPrice = Number(cfg?.min_deposit ?? 100);
      let dailyLimit = 10;
      try {
        const extra = await db
          .from("scratch_config")
          .select("ticket_price, daily_limit")
          .limit(1)
          .maybeSingle();
        if (!extra.error && extra.data) {
          ticketPrice = Number(extra.data.ticket_price ?? ticketPrice);
          dailyLimit = Number(extra.data.daily_limit ?? dailyLimit);
        }
      } catch {
        /* kolonlar henüz eklenmedi */
      }

      /*── Ödüller ────────────────────────────────────────────── */
      const pRes = await db
        .from("scratch_prizes")
        .select("id, prize_key, label, amount, win_weight, color, is_grand, active, sort_order")
        .order("sort_order", { ascending: true })
        .limit(500);
      if (pRes.error) throw pRes.error;

      const raw = (pRes.data ?? []) as Array<{
        id: string;
        prize_key: string;
        label: string;
        amount: number;
        win_weight: number;
        color: string | null;
        is_grand: boolean;
        active: boolean;
        sort_order: number;
      }>;
      const totalWeight = raw.reduce((s, p) => s + Number(p.win_weight ?? 0), 0);
      const prizes: ScratchPrize[] = raw.map((p) =>
        toPrize(
          {
            key: String(p.prize_key),
            label: String(p.label),
            amount: Number(p.amount ?? 0),
            weight: Number(p.win_weight ?? 0),
            color: String(p.color ?? "#008951"),
            grand: Boolean(p.is_grand),
            active: Boolean(p.active),
            order: Number(p.sort_order ?? 0),
          },
          String(p.id),
          totalWeight,
        ),
      );

      /*── Son biletler ───────────────────────────────────────── */
      const tRes = await db
        .from("scratch_tickets")
        .select(
          "id, serial, status, created_at, scratched_at, members(username), scratch_prizes(label, amount)",
        )
        .order("created_at", { ascending: false })
        .limit(25);
      if (tRes.error) throw tRes.error;

      const tickets: ScratchTicket[] = ((tRes.data ?? []) as Array<{
        id: string;
        serial: string;
        status: string;
        created_at: string;
        members?: { username?: string } | null;
        scratch_prizes?: { label?: string; amount?: number } | null;
      }>).map((t) => {
        const amount = Number(t.scratch_prizes?.amount ?? 0);
        const status: ScratchTicket["status"] =
          t.status === "pending"
            ? "Bekliyor"
            : t.status === "expired"
              ? "Süresi Doldu"
              : amount > 0
                ? "Kazandı"
                : "Kaybetti";
        return {
          id: String(t.id),
          code: String(t.serial),
          member: `@${t.members?.username ?? "—"}`,
          prize: String(t.scratch_prizes?.label ?? "—"),
          amount,
          status,
          created: String(t.created_at),
        };
      });

      return {
        active: Boolean(cfg?.active ?? false),
        ticketPrice,
        dailyLimit,
        winChance: Number(cfg?.win_chance ?? 0),
        prizes: prizes.length > 0 ? prizes : defaultPrizes(),
        tickets,
        isDemo: prizes.length === 0, // ödül tablosu henüz tohumlanmadı
      };
    } catch {
      // Supabase hatası → yerleşik varsayılanlara düş
    }
  }

  return {
    active: true,
    ticketPrice: 100,
    dailyLimit: 10,
    winChance: 12.5,
    prizes: defaultPrizes(),
    tickets: DEFAULT_TICKETS,
    isDemo: true,
  };
}
