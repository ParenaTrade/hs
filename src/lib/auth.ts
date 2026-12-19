import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { io } from "next/cache";
import { createServiceClient } from "@/lib/supabase";

const COOKIE = "backoffice-session";
const MAX_AGE = 60 * 60 * 12; // 12 saat

function secret(): string {
  const s = process.env.AUTH_SECRET;
  if (s) return s;
  // Güvenlik: üretimde varsayılan anahtarla oturum imzalanamaz —
  // aksi halde herkes sahte admin cookie'si üretebilir. (Canlıda
  // AUTH_SECRET tanımlı; tanımsızsa giriş bilinçli olarak reddedilir.)
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET tanımlı değil — oturum imzalanamıyor.");
  }
  return "dev-only-secret-degistirin";
}

export interface SessionPayload {
  sub: string; // operator id
  username: string;
  role: string;
  team: string;
  twoFactor: boolean;
  exp: number;
  /** operator_sessions.id — oturum kapatma (Güvenlik sayfası) gerçekten iptal etsin */
  sid?: string;
}

/** scrypt ile şifre doğrula (operators.password_hash: scrypt$salt$hash) */
export function verifyPassword(password: string, stored: string): boolean {
  try {
    const [scheme, salt, hash] = stored.split("$");
    if (scheme !== "scrypt" || !salt || !hash) return false;
    const candidate = scryptSync(password, salt, 64);
    const expected = Buffer.from(hash, "hex");
    return candidate.length === expected.length && timingSafeEqual(candidate, expected);
  } catch {
    return false;
  }
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function encodeSession(payload: SessionPayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function decodeSession(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = sign(body);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString()) as SessionPayload;
    if (payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function getSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  // cookies() sonrası decodeSession içindeki Date.now() (exp kontrolü)
  // prerender/prefetch sırasında "unstable value" hatası verir — io() ile
  // istek anına ertelenir (Next Cache Components kuralı).
  await io();
  const payload = decodeSession(store.get(COOKIE)?.value);
  if (!payload) return null;
  // sid taşıyan oturumlarda Gerçekten kapatılmış mı? (Güvenlik sayfasındaki
  // "oturumu kapat" işlemi cookie'yi anında geçersiz kılar.)
  if (payload.sid) {
    const db = createServiceClient();
    if (db) {
      try {
        const { data } = await db
          .from("operator_sessions")
          .select("revoked_at")
          .eq("id", payload.sid)
          .maybeSingle();
        if (!data || data.revoked_at) return null;
      } catch {
        // Supabase hatası: imza+exp doğrulaması zaten geçti, oturuma devam.
      }
    }
  }
  return payload;
}

export async function setSession(payload: SessionPayload): Promise<void> {
  const store = await cookies();
  store.set(COOKIE, encodeSession(payload), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function clearSession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE);
}

/* ── 2FA: girişin ikinci adımı için kısa ömürlü "bekleyen" oturum ── */

const PENDING_COOKIE = "backoffice-2fa";
const PENDING_MAX_AGE = 300; // 5 dakika

/** Başarıyla tüketilmiş bekleyen token'lar (yeniden kullanım engeli). */
function usedPendingTokens(): Map<string, number> {
  const g = globalThis as Record<string, unknown>;
  if (!(g.__hb_used_pending instanceof Map)) {
    g.__hb_used_pending = new Map<string, number>();
  }
  return g.__hb_used_pending as Map<string, number>;
}

function pruneUsed(now: number): void {
  const m = usedPendingTokens();
  for (const [k, exp] of m) if (exp < now) m.delete(k);
}

/** Şifre doğru, TOTP kodu bekleniyor — 5 dakikalık imzalı geçiş cookie'si. */
export async function setPending2FA(sub: string): Promise<void> {
  const body = Buffer.from(
    JSON.stringify({ sub, exp: Date.now() + PENDING_MAX_AGE * 1000 }),
  ).toString("base64url");
  const store = await cookies();
  store.set(PENDING_COOKIE, `${body}.${sign(body)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: PENDING_MAX_AGE,
  });
}

/** Bekleyen 2FA isteğinin ham token'ı + operator id'si; geçersizse null. */
export async function getPending2FA(): Promise<{ token: string; sub: string } | null> {
  const store = await cookies();
  const token = store.get(PENDING_COOKIE)?.value;
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = sign(body);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString()) as {
      sub?: string;
      exp?: number;
    };
    if (typeof payload.sub !== "string" || !payload.exp || payload.exp < Date.now()) {
      return null;
    }
    if (usedPendingTokens().has(token)) return null; // zaten kullanıldı
    return { token, sub: payload.sub };
  } catch {
    return null;
  }
}

/**
 * Token'ı tek kullanımlık işaretler. KOD DOĞRULANDIKTAN SONRA çağrılır;
 * hatalı kodda işaretlenmez (kullanıcı yeniden deneyebilir).
 * @returns false = bu token daha önce kullanılmış (yeniden oynatma girişimi)
 */
export function consumePending2FA(token: string): boolean {
  const now = Date.now();
  const m = usedPendingTokens();
  pruneUsed(now);
  if (m.has(token)) return false;
  m.set(token, now + PENDING_MAX_AGE * 1000);
  return true;
}

export async function clearPending2FA(): Promise<void> {
  const store = await cookies();
  store.delete(PENDING_COOKIE);
}

/* ── Yardımcılar (login + 2fa rotaları paylaşır) ─────────────────── */

/** user_agent → kısa cihaz etiketi (operator_sessions.device). */
export function deviceLabel(ua: string | null): string {
  const s = ua ?? "";
  const browser =
    /Edg\//.test(s) ? "Edge" :
    /OPR\//.test(s) ? "Opera" :
    /Firefox\//.test(s) ? "Firefox" :
    /Chrome\//.test(s) ? "Chrome" :
    /Safari\//.test(s) ? "Safari" : "Bilinmeyen";
  const os =
    /iPhone|iPad|iPod/.test(s) ? "iOS" :
    /Android/.test(s) ? "Android" :
    /Mac OS X|Macintosh/.test(s) ? "macOS" :
    /Windows/.test(s) ? "Windows" :
    /Linux/.test(s) ? "Linux" : "Bilinmeyen";
  return `${browser} · ${os}`;
}

/** İstemcinin IP'si (proxy başlıkları). */
export function clientIp(req: Request): string {
  return (
    (req.headers.get("x-forwarded-for") ?? "").split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "—"
  );
}

/** Rol kapısı: oturumdaki rol izin listesinde mi? */
export function hasRole(session: SessionPayload | null, roles: string[]): boolean {
  if (!session) return false;
  return roles.includes(session.role);
}

/**
 * Kullanıcı adı/e-posta + şifre doğrulama.
 * - SUPABASE_SERVICE_ROLE_KEY varsa operators tablosunda gerçek doğrulama.
 * - Yoksa demo mod: akin / demo1234 (ilk kurulum için).
 */
export async function authenticate(
  username: string,
  password: string,
): Promise<Omit<SessionPayload, "exp"> | null> {
  const normalized = username.trim().toLowerCase();

  const db = createServiceClient();
  if (db) {
    const { data } = await db
      .from("operators")
      .select("id, username, email, password_hash, role, team, totp_enabled, active")
      .or(`username.eq.${normalized},email.eq.${normalized}`)
      .eq("active", true)
      .maybeSingle();

    if (data && verifyPassword(password, data.password_hash)) {
      void db.from("operators").update({ last_login_at: new Date().toISOString() }).eq("id", data.id);
      return {
        sub: data.id,
        username: data.username,
        role: data.role,
        team: data.team,
        twoFactor: data.totp_enabled,
      };
    }
  }

  // Demo mod — yalnızca geliştirmede (üretimde sahte giriş kapalı).
  // Yerel test hesabı: akin / demo1234 (canlıda DB doğrulaması geçerli).
  if (
    process.env.NODE_ENV !== "production" &&
    normalized === "akin" &&
    password === "demo1234"
  ) {
    return { sub: "demo", username: "akin", role: "admin", team: "Admin", twoFactor: false };
  }
  return null;
}
