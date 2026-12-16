// Sunucu tarafı bahis oranı doğrulama — /api/member/bet kullanır.
// Kural: asla istemciden gelen orana güvenilmez; her seçim sunucu
// kaynaklarında (demo ligler, canlı, özel oranlar, öne çıkan maçlar)
// eşleştirilir ve ödeme sunucu oranıyla hesaplanır.

import { DEMO_ESPORT, DEMO_LEAGUES, DEMO_LIVE, SPECIAL_ODDS } from "@/lib/front-sections";
import { getSiteContent } from "@/lib/data/site-content";

/** "1" | "X" | "2" → odds dizisi indeksi. */
const PICK_INDEX: Record<string, number> = { "1": 0, X: 1, "2": 2 };

const parseOdd = (raw: string): number | null => {
  const n = Number(String(raw).replace(",", ".").trim());
  return Number.isFinite(n) && n >= 1.01 ? n : null;
};

const matchKey = (home: string, away: string) => `${home} - ${away}`;

/** Sunucu kaynaklarını tek geçişte maç → piyasa → oranlar haritasına çevirir. */
async function loadOddMap(): Promise<Map<string, Record<string, number[]>>> {
  const map = new Map<string, Record<string, number[]>>();
  const add = (m: { home: string; away: string }, pick: string, raw: string) => {
    const idx = PICK_INDEX[pick];
    if (idx === undefined) return;
    const v = parseOdd(raw);
    if (v === null) return;
    const k = matchKey(m.home, m.away);
    let row = map.get(k);
    if (!row) {
      row = { "1": [], X: [], "2": [] };
      map.set(k, row);
    }
    if (!row[pick].includes(v)) row[pick].push(v);
  };

  for (const l of DEMO_LEAGUES) {
    for (const m of l.matches) m.odds.forEach((o, i) => add(m, ["1", "X", "2"][i]!, o));
  }
  for (const l of DEMO_ESPORT) {
    for (const m of l.matches) m.odds.forEach((o, i) => add(m, ["1", "X", "2"][i]!, o));
  }
  for (const m of DEMO_LIVE) m.odds.forEach((o, i) => add(m, ["1", "X", "2"][i]!, o));

  // Boosted özel oranlar — yalnız MS 1 piyasası.
  for (const s of SPECIAL_ODDS) add(s, "1", s.boosted);

  // Admin'in "Öne Çıkan Maçlar" içeriği (Site İçeriği) — canlı kaynak.
  try {
    const content = await getSiteContent();
    for (const m of content.featuredMatches ?? []) {
      if (m.o1?.trim()) add(m, "1", m.o1);
      if (m.ox?.trim()) add(m, "X", m.ox);
      if (m.o2?.trim()) add(m, "2", m.o2);
    }
  } catch {
    // İçerik okunamadı: yalnız statik kaynaklarla doğrula (fail-closed).
  }

  return map;
}

export type OddCheck =
  | { ok: true; serverOdd: number }
  | { ok: false; reason: "unknown" | "market" | "changed" };

/**
 * İstemci seçimini doğrular. Ödeme hesabında dönen serverOdd kullanılır.
 * - unknown: maç sunucu kaynaklarında yok → reddet
 * - market:  maç var ama bu piyasada oran yok (ör. basketbolda X) → reddet
 * - changed: istemci oranı sunucu kaynaklarıyla uyuşmuyor → kuponu yenile
 */
export function checkSelection(
  map: Map<string, Record<string, number[]>>,
  match: string,
  pick: string,
  clientOdd: number,
): OddCheck {
  const row = map.get(match);
  if (!row) return { ok: false, reason: "unknown" };
  const values = row[pick] ?? [];
  if (values.length === 0) return { ok: false, reason: "market" };
  const hit = values.find((v) => Math.abs(v - clientOdd) < 0.005);
  if (hit === undefined) return { ok: false, reason: "changed" };
  return { ok: true, serverOdd: hit };
}

export { loadOddMap };
