import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { createServiceClient } from "@/lib/supabase";

const COOKIE = "backoffice-session";
const MAX_AGE = 60 * 60 * 12; // 12 saat

function secret(): string {
  return process.env.AUTH_SECRET || "dev-only-secret-degistirin";
}

export interface SessionPayload {
  sub: string; // operator id
  username: string;
  role: string;
  team: string;
  twoFactor: boolean;
  exp: number;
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
  return decodeSession(store.get(COOKIE)?.value);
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
    return null;
  }

  // Demo mod
  if (normalized === "akin" && password === "demo1234") {
    return { sub: "demo", username: "akin", role: "admin", team: "Admin", twoFactor: false };
  }
  return null;
}
