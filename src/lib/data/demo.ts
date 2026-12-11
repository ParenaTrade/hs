/**
 * Ortak demo veri yardımcıları — tüm liste sayfalarının veri katmanları paylaşır.
 *
 * KESİN KURAL: Date.now()/new Date() ve rnd() SADECE modül başında çalışır
 * (DEMO dizileri üretiminde). Fonksiyon gövdesinde (render/request sırasında)
 * çağırılmaz — aksi halde prerender hatası: "unstable value Date.now()".
 */

/** Deterministik sözde-rastgele üreteç (modül başında sabitlenen tohum). */
let SEED = 987654321;

export function rnd(): number {
  SEED = (SEED * 1103515245 + 12345) % 2147483648;
  return SEED / 2147483648;
}

export function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(rnd() * arr.length)] as T;
}

export function int(min: number, max: number): number {
  return Math.floor(rnd() * (max - min + 1)) + min;
}

/** ₺ tutarı — 2 haneli ondalık */
export function amount(min: number, max: number): number {
  return Math.round((rnd() * (max - min) + min) * 100) / 100;
}

/** Modül başında sabitlenen "şimdi" — Date.now() render'da çağrılmaz. */
export const NOW = Date.now();

const pad = (n: number) => String(n).padStart(2, "0");

/** 2026-12-07T14:03:00 — daysAgo gün öncesi */
export function iso(daysAgo: number, hour = 12, min = 0): string {
  const d = new Date(NOW - daysAgo * 86400000);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(hour)}:${pad(min)}:00`;
}

/** 07.12.2026 — sadece tarih (veri üretiminde) */
export function day(daysAgo: number): string {
  const d = new Date(NOW - daysAgo * 86400000);
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
}

/** BUGÜN / dün anahtarı (YYYY-MM-DD) */
export function dayKey(daysAgo: number): string {
  const d = new Date(NOW - daysAgo * 86400000);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// ── Üye havuzu ───────────────────────────────────────────────────────

export const FIRST_NAMES = [
  "Ahmet", "Mehmet", "Ayşe", "Fatma", "Mustafa", "Emre", "Burak", "Selin", "Ece", "Can",
  "Kerem", "Zeynep", "Mert", "İrem", "Onur", "Deniz", "Cem", "Elif", "Baran", "Sude",
];

export const LAST_NAMES = [
  "Yılmaz", "Kaya", "Demir", "Şahin", "Çelik", "Aydın", "Arslan", "Doğan", "Kılıç", "Öztürk",
];

export const USERNAMES = [
  "kral34", "aslan06", "prenses", "shooter55", "baba08", "guzel88", "yiğit41", "ace1907",
  "bomb56", "kaptan20", "parmak", "kanarya", "efes35", "rüzgar", "ayYıldız", "nova11",
  "beyoglu", "tekirdag", "mavi", "kartal7",
];

export function username(i: number): string {
  return USERNAMES[i % USERNAMES.length] as string;
}

export function fullName(i: number): string {
  return `${FIRST_NAMES[i % FIRST_NAMES.length]} ${LAST_NAMES[(i * 7) % LAST_NAMES.length]}`;
}

// ── Filtre + sayfalama (deterministik — render'da güvenli) ───────────

export interface PageSlice<T> {
  rows: T[];
  total: number;
}

export function paginate<T>(rows: T[], page = 1, pageSize = 20): PageSlice<T> {
  const start = (Math.max(1, page) - 1) * pageSize;
  return { rows: rows.slice(start, start + pageSize), total: rows.length };
}

/** Arama: verilen alanlarda büyük/küçük harf duyarsız alt metin eşleşmesi. */
export function contains(
  haystacks: Array<string | number | null | undefined>,
  q?: string,
): boolean {
  if (!q) return true;
  const needle = q.toLocaleLowerCase("tr-TR");
  return haystacks.some((h) =>
    h === null || h === undefined ? false : String(h).toLocaleLowerCase("tr-TR").includes(needle),
  );
}

/** Tarih aralığı filtresi (ISO string alanlar için). */
export function inRange(isoValue: string, from?: string, to?: string): boolean {
  const d = isoValue.slice(0, 10);
  if (from && d < from) return false;
  if (to && d > to) return false;
  return true;
}
