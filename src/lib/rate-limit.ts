// Basit bellek-içi hız sınırı (login brute-force koruması).
// Vercel serverless'te örnek-instance bazlı çalışır; yine de deneme
// sayısını ciddi şekilde sınırlar. globalThis ile HMR/test arasında
// sayaç korunur.

type Bucket = number[];

const STORE_KEY = "__herakles_rate_limits";

function store(): Map<string, Bucket> {
  const g = globalThis as Record<string, unknown>;
  if (!(g[STORE_KEY] instanceof Map)) g[STORE_KEY] = new Map<string, Bucket>();
  return g[STORE_KEY] as Map<string, Bucket>;
}

/**
 * Denemeyi kaydeder ve izin verilip verilmediğini döndürür.
 * @returns true = izin verilir, false = limit aşıldı (429)
 */
export function rateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const s = store();
  // Zamanı geçmiş kayıtları periyodik temizle
  if (s.size > 500) {
    for (const [k, hits] of s) {
      const last = hits[hits.length - 1] ?? 0;
      if (now - last > windowMs) s.delete(k);
    }
  }
  const hits = (s.get(key) ?? []).filter((t) => now - t < windowMs);
  hits.push(now);
  s.set(key, hits);
  return hits.length <= max;
}

/** Sadece kontrol (kayıt yapmaz) — mevcut deneme sayısına bakar. */
export function rateLimitCheck(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const hits = (store().get(key) ?? []).filter((t) => now - t < windowMs);
  return hits.length < max;
}
