import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { createServiceClient } from "@/lib/supabase";

/**
 * OYUNCU (üye) oturumu — operatör oturumundan tamamen ayrıdır.
 * Cookie adı farklıdır; proxy.ts yalnızca operatör çerezini kontrol eder.
 */

export const MEMBER_COOKIE = "hb-member-session";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 gün

function secret(): string {
  return process.env.AUTH_SECRET || "dev-only-secret-degistirin";
}

export interface MemberSession {
  sub: string; // members.id
  username: string;
  exp: number;
  iat?: number; // token üretim zamanı (session_revoked_at kontrolü için)
}

/** members.password_hash: scrypt$salt$hash (operators ile aynı şema) */
export function verifyMemberPassword(password: string, stored: string): boolean {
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

export function hashMemberPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function encodeMemberSession(payload: MemberSession): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function decodeMemberSession(token: string | undefined): MemberSession | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = sign(body);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString()) as MemberSession;
    if (payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function getMemberSession(): Promise<MemberSession | null> {
  const store = await cookies();
  const session = decodeMemberSession(store.get(MEMBER_COOKIE)?.value);
  if (!session) return null;

  // Oturum iptali: operatör "tüm oturumları kapattıysa" token geçersiz sayılır.
  try {
    const db = createServiceClient();
    if (db) {
      const { data } = await db
        .from("members")
        .select("session_revoked_at")
        .eq("id", session.sub)
        .maybeSingle();
      const revoked = data?.session_revoked_at;
      if (revoked && (session.iat ?? 0) < new Date(revoked).getTime()) return null;
    }
  } catch {
    /* iptal kontrolü başarısızsa oturuma devam et */
  }
  return session;
}

export async function setMemberSession(payload: MemberSession): Promise<void> {
  const store = await cookies();
  store.set(
    MEMBER_COOKIE,
    encodeMemberSession({ ...payload, iat: payload.iat ?? Date.now() }),
    {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function clearMemberSession(): Promise<void> {
  const store = await cookies();
  store.delete(MEMBER_COOKIE);
}

/** Türkiye telefon numarasını 05xx xxx xx xx biçimine normalize eder. */
export function normalizePhone(raw: string): string {
  let digits = (raw || "").replace(/\D/g, "");
  if (digits.startsWith("90") && digits.length === 12) digits = "0" + digits.slice(2);
  if (digits.startsWith("5") && digits.length === 10) digits = "0" + digits;
  return digits;
}

/** 11 haneli, 05 ile başlayan TR cep telefonu mu? */
export function isValidTrPhone(raw: string): boolean {
  return /^05\d{9}$/.test(normalizePhone(raw));
}

/** 11 haneli T.C. kimlik no algoritmik doğrulaması. */
export function isValidTckn(tckn: string): boolean {
  const d = (tckn || "").replace(/\D/g, "");
  if (d.length !== 11 || d[0] === "0") return false;
  const nums = d.split("").map(Number);
  const odd = nums[0] + nums[2] + nums[4] + nums[6] + nums[8];
  const even = nums[1] + nums[3] + nums[5] + nums[7];
  const digit10 = ((odd * 7) - even) % 10;
  if (digit10 !== nums[9]) return false;
  const sum = nums.slice(0, 10).reduce((a, b) => a + b, 0);
  return sum % 10 === nums[10];
}

/** 6 haneli SMS doğrulama kodu üretir. */
export function generateSmsCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

/** Oyuncu oturumundan güncel üye kaydını çeker (yoksa null). */
export async function getCurrentMember() {
  const session = await getMemberSession();
  if (!session) return null;
  const db = createServiceClient();
  if (!db) return null;
  const { data } = await db
    .from("members")
    .select("*")
    .eq("id", session.sub)
    .maybeSingle();
  return data ?? null;
}
